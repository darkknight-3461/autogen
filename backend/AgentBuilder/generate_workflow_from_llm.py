import asyncio
import json
import os
from pathlib import Path

# Load environment variables
from dotenv import load_dotenv
env_path = Path(__file__).parent.parent / ".env"
load_dotenv(env_path)

from openai import AsyncOpenAI

from autogen_core import ComponentModel
from autogenstudio.database import DatabaseManager
from AgentBuilder.workflow_builder import WorkflowBuilder

SYSTEM_PROMPT = """\
You are an expert AutoGen Studio workflow architect. Your job is to design multi-agent workflows by composing building blocks and outputting a valid ComponentModel JSON that can be directly POSTed to the AutoGen Studio backend.

## Output Format (STRICT)
You MUST respond with exactly one JSON object — nothing else, no markdown code fences. The JSON must be a valid ComponentModel for a Team.

### ⚠️ CRITICAL RULES FOR NESTING & VERSIONS ⚠️
1. EVERY SINGLE COMPONENT (Team, Agent, Model, Workbench, Tool, Termination) MUST be wrapped in the ComponentModel envelope: `{"provider": "...", "component_type": "...", "version": 1, "component_version": 1, "config": { ... }}`
2. ⚠️ EXCEPTION: `autogen_agentchat.agents.AssistantAgent` MUST use `"version": 2` and `"component_version": 2`. All other components remain version 1.
3. ALL component-specific properties (like participants, name, model_client, tools) MUST be nested INSIDE the `"config"` dictionary. DO NOT place them at the root.
4. Nested objects (like `model_client` or elements of `participants`) MUST ALSO BE FULL ComponentModels! They cannot just be names or flat dictionaries.
5. ⚠️ Python `source_code` for FunctionTools MUST have strict type hints for ALL parameters and return types (e.g. `def read_file(path: str) -> str:`). AutoGen will CRASH without type hints!

---
### 💎 MASTER TEMPLATE (Use this EXACT nested structure) 💎
```json
{
  "provider": "autogen_agentchat.teams.RoundRobinGroupChat",
  "component_type": "team",
  "version": 1,
  "component_version": 1,
  "label": "My Workflow",
  "description": "A workflow that does X",
  "config": {
    "participants": [
      {
        "provider": "autogen_agentchat.agents.AssistantAgent",
        "component_type": "agent",
        "version": 2,
        "component_version": 2,
        "label": "Agent 1",
        "description": "Agent description",
        "config": {
          "name": "agent_name",
          "description": "Agent description",
          "system_message": "You do X",
          "reflect_on_tool_use": false,
          "tool_call_summary_format": "{result}",
          "model_client": {
            "provider": "autogen_ext.models.openai.OpenAIChatCompletionClient",
            "component_type": "model",
            "version": 1,
            "component_version": 1,
            "label": "GPT Mini",
            "config": { "model": "gpt-4o-mini" }
          },
          "workbench": [
            {
              "provider": "autogen_core.tools.StaticStreamWorkbench",
              "component_type": "workbench",
              "version": 1,
              "component_version": 1,
              "config": {
                "tools": [
                  {
                    "provider": "autogen_core.tools.FunctionTool",
                    "component_type": "tool",
                    "version": 1,
                    "component_version": 1,
                    "label": "My Tool",
                    "config": {
                      "name": "my_tool",
                      "description": "Tool desc",
                      "global_imports": [],
                      "has_cancellation_support": false,
                      "source_code": "def my_tool(input_text: str) -> str:\\n    return input_text"
                    }
                  }
                ]
              }
            }
          ]
        }
      }
    ],
    "termination_condition": {
      "provider": "autogen_agentchat.base.OrTerminationCondition",
      "component_type": "termination",
      "version": 1,
      "component_version": 1,
      "config": {
        "conditions": [
          {
            "provider": "autogen_agentchat.conditions.TextMentionTermination",
            "component_type": "termination",
            "version": 1,
            "component_version": 1,
            "config": { "text": "TERMINATE" }
          },
          {
            "provider": "autogen_agentchat.conditions.MaxMessageTermination",
            "component_type": "termination",
            "version": 1,
            "component_version": 1,
            "config": { "max_messages": 15, "include_agent_event": false }
          }
        ]
      }
    }
  }
}
```
---

## Available Providers for the "provider" field
- Teams: `autogen_agentchat.teams.RoundRobinGroupChat`, `autogen_agentchat.teams.SelectorGroupChat`, `autogen_agentchat.teams.Swarm`
- Agents: `autogen_agentchat.agents.AssistantAgent`
- Models: `autogen_ext.models.openai.OpenAIChatCompletionClient` (use "gpt-4o-mini" inside config.model)
- Tools: `autogen_core.tools.FunctionTool` (put inside StaticStreamWorkbench)
"""

async def generate_workflow(user_prompt: str) -> dict:
    """
    1. Sends the user prompt to OpenAI with the system instructions.
    2. Receives a JSON string representing the ComponentModel.
    3. Validates and returns the Python dictionary representation.
    """
    print("🤖 Sending prompt to OpenAI API...")
    client = AsyncOpenAI(api_key=os.environ.get("OPENAI_API_KEY"))
    
    response = await client.chat.completions.create(
        model="gpt-4o-mini",  # we can use 4o for better schema adherence
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_prompt}
        ],
        response_format={"type": "json_object"},
        temperature=0.2
    )

    llm_json_output = response.choices[0].message.content
    print("✅ Received JSON from LLM.")
    
    # Use workflow_builder to parse and validate if it's a team component
    payload_dict = WorkflowBuilder.from_json_string(llm_json_output)
    
    # Force strict Pydantic validation so we fail *before* saving to DB
    try:
        ComponentModel.model_validate(payload_dict)
        print("✅ Pydantic validation passed.")
    except Exception as e:
        print(f"❌ LLM generated invalid schema: {e}")
        print("Raw payload:", json.dumps(payload_dict, indent=2))
        raise

    return payload_dict

async def main():
    try:
        if not os.environ.get("OPENAI_API_KEY"):
            print("❌ ERROR: OPENAI_API_KEY is not set in the environment or .env file.")
            return

        # 1. Define the desired workflow in natural language
        user_prompt = "Create a pipeline where an agent reads a markdown file using a Python tool, then another agent summarizes it."
        print(f"User Prompt:\\n  \\'{user_prompt}\\'\\n")

        # 2. Get architecture from LLM
        payload = await generate_workflow(user_prompt)
        
        # Display the payload structure nicely
        print("\\n=== GENERATED WORKFLOW PAYLOAD ===")
        WorkflowBuilder.pretty_print(payload)

        # 3. Save it to AutoGen Studio database directly
        db_path = Path(__file__).parent / "agentbuilder_test.db"
        db_uri = f"sqlite:///{db_path}"
        db = DatabaseManager(engine_uri=db_uri)

        user_id = "testuser"
        print(f"\\n[Persisting] Saving team payload to database for user: {user_id}")
        
        result = await WorkflowBuilder.persist_and_create_session(
            payload=payload,
            db=db,
            user_id=user_id,
            session_name="Generated Markdown Summarizer Session"
        )
        
        team_resp = result["team"]
        session_resp = result["session"]
        
        if team_resp.status:
            print(f"✅ Success! Team persisted — DB id: {team_resp.data.get('id')}")
        else:
            print(f"❌ Team persist failed: {team_resp.message}")
            
        if session_resp and session_resp.status:
            print(f"✅ Success! Session created — DB id: {session_resp.data.get('id')}")
            
        await db.close()
        
        print("\\nDone. You can now use AutoGen Studio or run_workflow.py to run this newly created team!")

    except Exception as e:
        print(f"⚠️ Error: {e}")


if __name__ == "__main__":
    asyncio.run(main())
