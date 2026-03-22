"""
AgentBuilder/workflow_builder.py
=================================
A self-contained utility for building AutoGen Studio workflows programmatically,
directly coupled to the backend without going through HTTP.

Capabilities
------------
1. Parse / validate a ComponentModel-shaped dict (team JSON)
2. Instantiate the LIVE team object via BaseGroupChat.load_component()
3. Persist the team to the AutoGen Studio database via DatabaseManager
4. Compose a team payload from scratch (builder API)
5. Add / replace agents and tools inside an existing payload dict
6. Pretty-print the resulting component tree

Typical Usage
-------------
    builder = WorkflowBuilder()
    builder.set_team_type("RoundRobinGroupChat", label="My Excel Workflow")

    agent = builder.make_assistant_agent(
        name="excel_reader",
        system_message="Read the Excel file and dump all rows. Say TERMINATE when done.",
        tools=[builder.make_function_tool(
            name="read_excel",
            description="Read rows from an Excel file",
            source_code=EXCEL_READER_SOURCE,
            global_imports=["openpyxl"],
        )],
    )
    builder.add_agent(agent)

    payload = builder.build()
    result  = builder.instantiate(payload)           # live BaseGroupChat object
    saved   = await builder.persist(payload, db, uid) # saved to DB
"""

from __future__ import annotations

import asyncio
import copy
import json
import os
import textwrap
from pathlib import Path
from typing import Any, Dict, List, Optional, Union

# ── autogen core ────────────────────────────────────────────────────────────
from autogen_agentchat.teams import BaseGroupChat
from autogen_core import ComponentModel

# ── autogen studio backend ───────────────────────────────────────────────────
# These imports reach directly into the installed package; no HTTP required.
from autogenstudio.database import DatabaseManager
from autogenstudio.datamodel.db import Session, Team
from autogenstudio.datamodel.types import Response


# ─────────────────────────────────────────────────────────────────────────────
# Low-level helpers: build individual ComponentModel dicts
# ─────────────────────────────────────────────────────────────────────────────

class ComponentFactory:
    """
    Static factory methods that return raw ComponentModel-shaped dicts.
    Every helper returns a plain dict – no pydantic yet – so it is easy to
    merge, modify, or inspect before wiring into a team.
    """

    @staticmethod
    def model_client(
        model: str = "gpt-4o-mini",
        provider: str = "autogen_ext.models.openai.OpenAIChatCompletionClient",
        extra_config: Optional[Dict[str, Any]] = None,
    ) -> Dict:
        """Build an OpenAI-compatible model client block."""
        cfg: Dict[str, Any] = {"model": model}
        if extra_config:
            cfg.update(extra_config)
        return {
            "provider": provider,
            "component_type": "model",
            "version": 1,
            "component_version": 1,
            "label": f"Model:{model}",
            "description": f"Chat completion client for {model}.",
            "config": cfg,
        }

    @staticmethod
    def function_tool(
        name: str,
        description: str,
        source_code: str,
        global_imports: Optional[List[str]] = None,
        has_cancellation_support: bool = False,
    ) -> Dict:
        """
        Build a FunctionTool block.
        source_code must be the full Python function definition as a string.
        """
        return {
            "provider": "autogen_core.tools.FunctionTool",
            "component_type": "tool",
            "version": 1,
            "component_version": 1,
            "label": name,
            "description": description,
            "config": {
                "source_code": source_code,
                "name": name,
                "description": description,
                "global_imports": global_imports or [],
                "has_cancellation_support": has_cancellation_support,
            },
        }

    @staticmethod
    def static_workbench(tools: List[Dict]) -> Dict:
        """Wrap a list of tool dicts into a StaticStreamWorkbench."""
        return {
            "provider": "autogen_core.tools.StaticStreamWorkbench",
            "component_type": "workbench",
            "version": 1,
            "component_version": 1,
            "label": "StaticStreamWorkbench",
            "description": "A workbench holding a static set of tools.",
            "config": {"tools": tools},
        }

    @staticmethod
    def mcp_stdio_workbench(
        command: str,
        args: List[str],
        label: str = "MCP Workbench",
        description: str = "An MCP workbench.",
        read_timeout_seconds: int = 60,
    ) -> Dict:
        """Build an MCP stdio workbench (e.g. mcp-server-fetch)."""
        return {
            "provider": "autogen_ext.tools.mcp.McpWorkbench",
            "component_type": "workbench",
            "version": 1,
            "component_version": 1,
            "label": label,
            "description": description,
            "config": {
                "server_params": {
                    "provider": "autogen_ext.tools.mcp.StdioServerParams",
                    "component_type": "server_params",
                    "version": 1,
                    "component_version": 1,
                    "config": {
                        "command": command,
                        "args": args,
                        "read_timeout_seconds": read_timeout_seconds,
                    },
                }
            },
        }

    @staticmethod
    def mcp_http_workbench(
        url: str,
        headers: Optional[Dict[str, str]] = None,
        label: str = "MCP HTTP Workbench",
        description: str = "An HTTP-based MCP workbench.",
        timeout: int = 30,
    ) -> Dict:
        """Build an MCP HTTP/SSE workbench."""
        return {
            "provider": "autogen_ext.tools.mcp.McpWorkbench",
            "component_type": "workbench",
            "version": 1,
            "component_version": 1,
            "label": label,
            "description": description,
            "config": {
                "server_params": {
                    "provider": "autogen_ext.tools.mcp.StreamableHttpServerParams",
                    "component_type": "server_params",
                    "version": 1,
                    "component_version": 1,
                    "config": {
                        "url": url,
                        "headers": headers or {},
                        "timeout": timeout,
                    },
                }
            },
        }

    @staticmethod
    def assistant_agent(
        name: str,
        system_message: str,
        description: str = "",
        model: str = "gpt-4o-mini",
        tools: Optional[List[Dict]] = None,
        workbenches: Optional[List[Dict]] = None,
        handoffs: Optional[List[str]] = None,
        reflect_on_tool_use: bool = False,
    ) -> Dict:
        """
        Build an AssistantAgent block.

        Pass raw tool dicts to `tools` — they will be wrapped in a
        StaticStreamWorkbench automatically.  If you already have workbench
        dicts, pass them under `workbenches` instead (or both).
        """
        all_workbenches: List[Dict] = list(workbenches or [])
        if tools:
            all_workbenches.insert(0, ComponentFactory.static_workbench(tools))

        return {
            "provider": "autogen_agentchat.agents.AssistantAgent",
            "component_type": "agent",
            "version": 2,
            "component_version": 2,
            "label": "AssistantAgent",
            "description": description or f"AssistantAgent: {name}",
            "config": {
                "name": name,
                "model_client": ComponentFactory.model_client(model),
                "workbench": all_workbenches,
                "handoffs": handoffs or [],
                "model_context": {
                    "provider": "autogen_core.model_context.UnboundedChatCompletionContext",
                    "component_type": "chat_completion_context",
                    "version": 1,
                    "component_version": 1,
                    "description": "Unbounded chat completion context.",
                    "label": "UnboundedChatCompletionContext",
                    "config": {},
                },
                "description": description or f"AssistantAgent: {name}",
                "system_message": system_message,
                "model_client_stream": False,
                "reflect_on_tool_use": reflect_on_tool_use,
                "tool_call_summary_format": "{result}",
                "max_tool_iterations": 1,
                "metadata": {},
            },
        }

    @staticmethod
    def user_proxy_agent(name: str = "user_proxy", description: str = "A human user proxy.") -> Dict:
        return {
            "provider": "autogen_agentchat.agents.UserProxyAgent",
            "component_type": "agent",
            "version": 1,
            "component_version": 1,
            "label": "UserProxyAgent",
            "description": description,
            "config": {"name": name, "description": description},
        }

    @staticmethod
    def termination_or(
        text_trigger: str = "TERMINATE", max_messages: int = 15
    ) -> Dict:
        """Default OR termination: TextMention OR MaxMessages."""
        return {
            "provider": "autogen_agentchat.base.OrTerminationCondition",
            "component_type": "termination",
            "version": 1,
            "component_version": 1,
            "label": "OrTerminationCondition",
            "config": {
                "conditions": [
                    {
                        "provider": "autogen_agentchat.conditions.TextMentionTermination",
                        "component_type": "termination",
                        "version": 1,
                        "component_version": 1,
                        "label": "TextMentionTermination",
                        "description": f"Terminate when '{text_trigger}' is mentioned.",
                        "config": {"text": text_trigger},
                    },
                    {
                        "provider": "autogen_agentchat.conditions.MaxMessageTermination",
                        "component_type": "termination",
                        "version": 1,
                        "component_version": 1,
                        "label": "MaxMessageTermination",
                        "description": f"Terminate after {max_messages} messages.",
                        "config": {"max_messages": max_messages, "include_agent_event": False},
                    },
                ]
            },
        }

    @staticmethod
    def round_robin_team(
        label: str,
        description: str,
        participants: List[Dict],
        termination: Optional[Dict] = None,
    ) -> Dict:
        return {
            "provider": "autogen_agentchat.teams.RoundRobinGroupChat",
            "component_type": "team",
            "version": 1,
            "component_version": 1,
            "label": label,
            "description": description,
            "config": {
                "participants": participants,
                "termination_condition": termination or ComponentFactory.termination_or(),
                "emit_team_events": False,
            },
        }

    @staticmethod
    def selector_team(
        label: str,
        description: str,
        participants: List[Dict],
        selector_prompt: str,
        model: str = "gpt-4o-mini",
        termination: Optional[Dict] = None,
        allow_repeated_speaker: bool = True,
    ) -> Dict:
        return {
            "provider": "autogen_agentchat.teams.SelectorGroupChat",
            "component_type": "team",
            "version": 1,
            "component_version": 1,
            "label": label,
            "description": description,
            "config": {
                "participants": participants,
                "termination_condition": termination or ComponentFactory.termination_or(),
                "model_client": ComponentFactory.model_client(model),
                "selector_prompt": selector_prompt,
                "allow_repeated_speaker": allow_repeated_speaker,
            },
        }


# ─────────────────────────────────────────────────────────────────────────────
# WorkflowBuilder – higher-level builder with mutation helpers
# ─────────────────────────────────────────────────────────────────────────────

class WorkflowBuilder:
    """
    Fluent builder that:
    - Lets you compose a team payload step-by-step
    - Add / replace individual agents and tools on any existing payload
    - Instantiate the live Python team object (no HTTP)
    - Persist to the AutoGen Studio database (no HTTP)
    """

    # -- Factories re-exported for convenience --------------------------------
    make_function_tool    = staticmethod(ComponentFactory.function_tool)
    make_assistant_agent  = staticmethod(ComponentFactory.assistant_agent)
    make_user_proxy_agent = staticmethod(ComponentFactory.user_proxy_agent)
    make_model_client     = staticmethod(ComponentFactory.model_client)
    make_mcp_stdio        = staticmethod(ComponentFactory.mcp_stdio_workbench)
    make_mcp_http         = staticmethod(ComponentFactory.mcp_http_workbench)
    make_termination_or   = staticmethod(ComponentFactory.termination_or)

    def __init__(self):
        self._team_type: str = "RoundRobinGroupChat"
        self._label: str = "Generated Team"
        self._description: str = "Auto-generated team"
        self._participants: List[Dict] = []
        self._termination: Optional[Dict] = None
        self._model: str = "gpt-4o-mini"
        self._selector_prompt: Optional[str] = None

    # -- Fluent setters -------------------------------------------------------

    def set_team_type(
        self,
        team_type: str,
        label: str = "",
        description: str = "",
        selector_prompt: str = "",
        model: str = "gpt-4o-mini",
    ) -> "WorkflowBuilder":
        """
        team_type: 'RoundRobinGroupChat' | 'SelectorGroupChat' | 'Swarm'
        """
        self._team_type = team_type
        if label:
            self._label = label
        if description:
            self._description = description
        if selector_prompt:
            self._selector_prompt = selector_prompt
        self._model = model
        return self

    def add_agent(self, agent_dict: Dict) -> "WorkflowBuilder":
        """Append an agent block to the participants list."""
        self._participants.append(copy.deepcopy(agent_dict))
        return self

    def set_termination(self, termination_dict: Dict) -> "WorkflowBuilder":
        self._termination = copy.deepcopy(termination_dict)
        return self

    # -- Build ----------------------------------------------------------------

    def build(self) -> Dict:
        """Return the final ComponentModel-shaped dict for a team."""
        term = self._termination or ComponentFactory.termination_or()

        if self._team_type == "RoundRobinGroupChat":
            return ComponentFactory.round_robin_team(
                label=self._label,
                description=self._description,
                participants=self._participants,
                termination=term,
            )
        elif self._team_type == "SelectorGroupChat":
            return ComponentFactory.selector_team(
                label=self._label,
                description=self._description,
                participants=self._participants,
                selector_prompt=self._selector_prompt or "Select the next agent.",
                model=self._model,
                termination=term,
            )
        elif self._team_type == "Swarm":
            return {
                "provider": "autogen_agentchat.teams.Swarm",
                "component_type": "team",
                "version": 1,
                "component_version": 1,
                "label": self._label,
                "description": self._description,
                "config": {
                    "participants": self._participants,
                    "termination_condition": term,
                },
            }
        else:
            raise ValueError(f"Unknown team type: {self._team_type}")

    # ── Mutation helpers on existing payloads ─────────────────────────────────

    @staticmethod
    def add_agent_to_payload(payload: Dict, agent_dict: Dict) -> Dict:
        """
        Add an agent to an existing team payload dict.
        Returns a NEW dict (original is not mutated).
        """
        result = copy.deepcopy(payload)
        result["config"]["participants"].append(copy.deepcopy(agent_dict))
        return result

    @staticmethod
    def replace_agent_in_payload(payload: Dict, agent_name: str, new_agent: Dict) -> Dict:
        """
        Replace the agent whose config.name == agent_name.
        Raises KeyError if name is not found.
        """
        result = copy.deepcopy(payload)
        participants: List[Dict] = result["config"]["participants"]
        for i, agent in enumerate(participants):
            if agent.get("config", {}).get("name") == agent_name:
                participants[i] = copy.deepcopy(new_agent)
                return result
        raise KeyError(f"No agent with name '{agent_name}' found in payload.")

    @staticmethod
    def add_tool_to_agent(payload: Dict, agent_name: str, tool_dict: Dict) -> Dict:
        """
        Add a tool to the existing StaticStreamWorkbench of the named agent.
        If no StaticStreamWorkbench exists, a new one is created.
        Returns a NEW dict.
        """
        result = copy.deepcopy(payload)
        participants: List[Dict] = result["config"]["participants"]
        for agent in participants:
            if agent.get("config", {}).get("name") == agent_name:
                workbenches: List[Dict] = agent["config"].setdefault("workbench", [])
                # Find or create StaticStreamWorkbench
                static_wb = next(
                    (wb for wb in workbenches
                     if "StaticStream" in wb.get("provider", "") or "Static" in wb.get("label", "")),
                    None,
                )
                if static_wb:
                    static_wb["config"]["tools"].append(copy.deepcopy(tool_dict))
                else:
                    workbenches.insert(0, ComponentFactory.static_workbench([copy.deepcopy(tool_dict)]))
                return result
        raise KeyError(f"No agent with name '{agent_name}' found in payload.")

    @staticmethod
    def set_termination_on_payload(payload: Dict, termination_dict: Dict) -> Dict:
        """Replace the termination condition on an existing team payload."""
        result = copy.deepcopy(payload)
        result["config"]["termination_condition"] = copy.deepcopy(termination_dict)
        return result

    # ── Backend integration (no HTTP) ─────────────────────────────────────────

    @staticmethod
    def instantiate(payload: Dict) -> BaseGroupChat:
        """
        Instantiate the live Python team object from a ComponentModel dict.
        This calls BaseGroupChat.load_component() exactly as the backend does.

        Returns a BaseGroupChat instance ready to call .run() or .run_stream() on.
        No DB interaction; just in-memory construction.
        """
        component_model = ComponentModel(**payload)
        team: BaseGroupChat = BaseGroupChat.load_component(component_model.model_dump())
        return team

    @staticmethod
    async def persist(
        payload: Dict,
        db: DatabaseManager,
        user_id: str = "user1",
    ) -> Response:
        """
        Persist a team payload to the AutoGen Studio database.
        Equivalent to what POST /api/teams/ does on the backend, but direct.

        Returns a Response with data={'id': <team_id>, ...}
        """
        team_db = Team(user_id=user_id, component=payload)
        return db.upsert(team_db)

    @staticmethod
    async def persist_and_create_session(
        payload: Dict,
        db: DatabaseManager,
        user_id: str = "user1",
        session_name: str = "Generated Session",
    ) -> Dict[str, Any]:
        """
        Persist a team and immediately create a chat session for it.
        Returns {'team': Response, 'session': Response}
        """
        team_response = await WorkflowBuilder.persist(payload, db, user_id)
        if not team_response.status:
            return {"team": team_response, "session": None}

        team_id = team_response.data["id"]
        session = Session(user_id=user_id, team_id=team_id, name=session_name)
        session_response = db.upsert(session)

        return {"team": team_response, "session": session_response}

    # ── Utility ───────────────────────────────────────────────────────────────

    @staticmethod
    def pretty_print(payload: Dict) -> None:
        """Print a human-readable tree of the team payload."""
        def _shorten(s: str, n: int = 60) -> str:
            return s if len(s) <= n else s[:n] + "…"

        def _print_component(comp: Dict, indent: int = 0) -> None:
            pad = "  " * indent
            ctype = comp.get("component_type", "unknown")
            label = comp.get("label", comp.get("provider", "?"))
            provider = comp.get("provider", "")
            print(f"{pad}[{ctype.upper()}] {label}")
            print(f"{pad}  provider : {provider}")
            cfg = comp.get("config", {})
            # Print key scalars
            for key in ("name", "model", "text", "max_messages", "sources", "target"):
                if key in cfg:
                    print(f"{pad}  {key:<16}: {_shorten(str(cfg[key]))}")
            if "system_message" in cfg:
                print(f"{pad}  system_message  : {_shorten(cfg['system_message'])}")
            # Recurse
            for key in ("participants", "conditions", "workbench", "tools"):
                items = cfg.get(key)
                if items:
                    print(f"{pad}  {key}:")
                    for item in items:
                        _print_component(item, indent + 2)
            if "model_client" in cfg and isinstance(cfg["model_client"], dict):
                print(f"{pad}  model_client:")
                _print_component(cfg["model_client"], indent + 2)
            if "termination_condition" in cfg and isinstance(cfg["termination_condition"], dict):
                print(f"{pad}  termination_condition:")
                _print_component(cfg["termination_condition"], indent + 2)
            if "server_params" in cfg and isinstance(cfg["server_params"], dict):
                print(f"{pad}  server_params:")
                _print_component(cfg["server_params"], indent + 2)

        print("=" * 70)
        print("WORKFLOW PAYLOAD TREE")
        print("=" * 70)
        _print_component(payload)
        print("=" * 70)
        print(f"Full JSON size: {len(json.dumps(payload)):,} bytes")
        print()

    @staticmethod
    def from_json_string(json_str: str) -> Dict:
        """Parse an LLM-generated JSON string, validate it's a team, return dict."""
        payload = json.loads(json_str)
        if payload.get("component_type") != "team":
            raise ValueError(
                f"Expected component_type='team', got '{payload.get('component_type')}'. "
                "The LLM output must be a team-level ComponentModel."
            )
        return payload


# ─────────────────────────────────────────────────────────────────────────────
# Default demo payload (an Excel reader + analyst workflow)
# ─────────────────────────────────────────────────────────────────────────────

EXCEL_READER_SOURCE = textwrap.dedent("""\
    def read_excel(file_path: str, sheet_name: str = None) -> str:
        \"\"\"Read an Excel file and return all rows as a formatted string.\"\"\"
        try:
            import openpyxl
            wb = openpyxl.load_workbook(file_path, read_only=True, data_only=True)
            ws = wb[sheet_name] if sheet_name else wb.active
            rows = []
            for row in ws.iter_rows(values_only=True):
                rows.append("\\t".join([str(c) if c is not None else "" for c in row]))
            wb.close()
            return "\\n".join(rows) if rows else "No data found."
        except Exception as e:
            return f"Error reading file: {e}"
""")

SUMMARIZE_SOURCE = textwrap.dedent("""\
    def summarize_text(text: str, max_chars: int = 2000) -> str:
        \"\"\"Truncate text to a maximum length for cleaner display.\"\"\"
        if len(text) <= max_chars:
            return text
        return text[:max_chars] + f"\\n... (truncated, total {len(text)} chars)"
""")


def build_default_excel_workflow() -> Dict:
    """
    Demonstrates building the Excel-reader workflow entirely through
    the WorkflowBuilder API without any HTTP calls.
    """
    builder = WorkflowBuilder()
    builder.set_team_type(
        "RoundRobinGroupChat",
        label="Excel Data Reader Workflow",
        description=(
            "A two-agent pipeline: one agent reads an Excel file using openpyxl, "
            "the other analyses and summarises the data."
        ),
    )

    # --- Agent 1: Excel reader ------------------------------------------------
    excel_tool = ComponentFactory.function_tool(
        name="read_excel",
        description="Read all rows from an Excel (.xlsx) file and return them as a tab-separated string.",
        source_code=EXCEL_READER_SOURCE,
        global_imports=["openpyxl"],
    )
    summarize_tool = ComponentFactory.function_tool(
        name="summarize_text",
        description="Truncate a large text to a manageable length.",
        source_code=SUMMARIZE_SOURCE,
        global_imports=[],
    )

    excel_reader = ComponentFactory.assistant_agent(
        name="excel_reader",
        system_message=(
            "You are a data extraction agent. "
            "When given a file path, call the `read_excel` tool to extract all rows, "
            "then pass the raw data verbatim to the next agent. "
            "Do NOT analyse it yourself."
        ),
        description="Reads rows from an Excel file using the read_excel tool.",
        model="gpt-4o-mini",
        tools=[excel_tool, summarize_tool],
    )

    # --- Agent 2: Data analyst ------------------------------------------------
    analyst = ComponentFactory.assistant_agent(
        name="data_analyst",
        system_message=(
            "You are a data analysis expert. "
            "You will receive raw tabular data (tab-separated rows). "
            "Analyse it: identify columns, summarise key statistics, spot trends, "
            "and present a clear markdown report. "
            "When your report is complete, end your message with the word TERMINATE."
        ),
        description="Analyses raw Excel data and produces a markdown report.",
        model="gpt-4o-mini",
    )

    builder.add_agent(excel_reader)
    builder.add_agent(analyst)
    builder.set_termination(ComponentFactory.termination_or("TERMINATE", max_messages=10))

    return builder.build()


# ─────────────────────────────────────────────────────────────────────────────
# __main__ — smoke test
# ─────────────────────────────────────────────────────────────────────────────

async def _main():
    print("\n" + "=" * 70)
    print("  AutoGen Studio — WorkflowBuilder smoke test")
    print("=" * 70 + "\n")

    # 1. Build the default payload ─────────────────────────────────────────────
    payload = build_default_excel_workflow()
    print("✅  Payload built.\n")

    # 2. Pretty-print the component tree ───────────────────────────────────────
    WorkflowBuilder.pretty_print(payload)

    # 3. Print the raw JSON (what the backend / LLM wrapper would send) ────────
    print("\n── Raw JSON (first 1 000 chars) ──")
    raw = json.dumps(payload, indent=2)
    print(raw[:1000] + (" …" if len(raw) > 1000 else ""))

    # 4. Instantiate the live team object ──────────────────────────────────────
    print("\n── Instantiating live team via BaseGroupChat.load_component() ──")
    try:
        team = WorkflowBuilder.instantiate(payload)
        print(f"✅  Live team type : {type(team).__name__}")
        print(f"   Agents         : {[a.name for a in team._participants]}")  # type: ignore
    except Exception as exc:
        print(f"⚠️  Instantiation skipped (likely missing API key in env): {exc}")

    # 5. Demonstrate payload mutation helpers ──────────────────────────────────
    print("\n── Demonstrating add_agent_to_payload() ──")
    critic = ComponentFactory.assistant_agent(
        name="critic",
        system_message="Review the analyst's report and say TERMINATE if it looks complete.",
        description="Reviews and critiques the data analyst output.",
        model="gpt-4o-mini",
    )
    extended = WorkflowBuilder.add_agent_to_payload(payload, critic)
    agents_in_extended = [a["config"]["name"] for a in extended["config"]["participants"]]
    print(f"✅  Agents after add_agent_to_payload: {agents_in_extended}")

    print("\n── Demonstrating add_tool_to_agent() ──")
    new_tool = ComponentFactory.function_tool(
        name="list_sheets",
        description="List all sheet names in an Excel workbook.",
        source_code=textwrap.dedent("""\
            def list_sheets(file_path: str) -> str:
                import openpyxl
                wb = openpyxl.load_workbook(file_path, read_only=True)
                sheets = wb.sheetnames
                wb.close()
                return ", ".join(sheets)
        """),
        global_imports=["openpyxl"],
    )
    patched = WorkflowBuilder.add_tool_to_agent(payload, "excel_reader", new_tool)
    wb_tools = patched["config"]["participants"][0]["config"]["workbench"][0]["config"]["tools"]
    print(f"✅  Tools in excel_reader workbench: {[t['config']['name'] for t in wb_tools]}")

    # 6. Persist to DB (uses AutoGen Studio's own DatabaseManager) ─────────────
    print("\n── Persisting to AutoGen Studio database ──")
    db_path = Path(__file__).parent / "agentbuilder_test.db"
    db_uri  = f"sqlite:///{db_path}"
    db = DatabaseManager(engine_uri=db_uri)
    db.initialize_database(auto_upgrade=False, force_init_alembic=False)

    result = await WorkflowBuilder.persist_and_create_session(
        payload=payload,
        db=db,
        user_id="testuser",
        session_name="Excel Workflow Session",
    )
    team_resp    = result["team"]
    session_resp = result["session"]
    if team_resp.status:
        print(f"✅  Team persisted  — DB id: {team_resp.data.get('id')}")
    else:
        print(f"❌  Team persist failed: {team_resp.message}")
    if session_resp and session_resp.status:
        print(f"✅  Session created — DB id: {session_resp.data.get('id')}")
    else:
        print(f"❌  Session create failed: {session_resp.message if session_resp else 'N/A'}")

    await db.close()
    print(f"\n   (Test DB written to: {db_path})")
    print("\n✅  All checks complete.\n")


if __name__ == "__main__":
    asyncio.run(_main())
