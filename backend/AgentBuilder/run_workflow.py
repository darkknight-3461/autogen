"""
AgentBuilder/run_workflow.py
============================
This script demonstrates how to:
1. Re-load the workflow we saved to the database (agentbuilder_test.db).
2. Instantiate the BaseGroupChat from the retrieved config payload.
3. Generate a dummy Excel file for testing.
4. Run the team on the dummy file and print the outputs.

Note on Python Code Execution in AutoGen Studio
-----------------------------------------------
While this example uses a FunctionTool (read_excel) explicitly defined with 
source code, AutoGen Studio also allows for dynamic Python Code Execution.
This is handled via `autogen_ext.tools.code_execution.PythonCodeExecutionTool`
and `LocalCommandLineCodeExecutor`. 

When included in a team (usually attached to an AssistantAgent's workbench),
the agent can write a Python script as part of its completion, and the 
CodeExecutionTool will extract that code, run it locally (or in Docker/Jupyter),
and feed the stdout/stderr back into the conversation.

In the DB, it looks like this:
{
  "provider": "autogen_ext.tools.code_execution.PythonCodeExecutionTool",
  "component_type": "tool",
  "config": {
    "executor": {
      "provider": "autogen_ext.code_executors.local.LocalCommandLineCodeExecutor",
      "config": { "work_dir": ".coding", "timeout": 60 }
    }
  }
}
"""

import asyncio
import os
from pathlib import Path

env_path = Path(__file__).parent.parent / ".env"
if env_path.exists():
    with open(env_path) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith('#') and '=' in line:
                key, val = line.split('=', 1)
                os.environ[key.strip()] = val.strip().strip("'\"")

import openpyxl

from autogen_agentchat.teams import BaseGroupChat
from autogenstudio.database import DatabaseManager
from autogenstudio.datamodel.db import Team


def create_dummy_excel(file_path: str):
    """Creates a dummy Excel file with sample data."""
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "EmployeeData"
    
    headers = ["Name", "Age", "Department", "Salary"]
    data = [
        ["Alice", 30, "Engineering", 120000],
        ["Bob", 35, "Marketing", 90000],
        ["Charlie", 28, "Engineering", 110000],
        ["Diana", 42, "HR", 95000],
        ["Eve", 31, "Sales", 105000]
    ]
    
    ws.append(headers)
    for row in data:
        ws.append(row)
        
    wb.save(file_path)
    print(f"✅ Dummy Excel file created at: {file_path}")


async def main():
    print("=" * 60)
    print("  AutoGen Studio Workflow Runner")
    print("=" * 60)

    # 1. Setup paths
    base_dir = Path(__file__).parent
    db_path = base_dir / "agentbuilder_test.db"
    excel_path = base_dir / "test.md"

    # 2. Create dummy data
    # create_dummy_excel(str(excel_path))

    # 3. Connect to database
    print(f"\n[1] Connecting to database: {db_path}")
    db_uri = f"sqlite:///{db_path}"
    # The database was already initialized by workflow_builder.py, so we just connect to it
    db = DatabaseManager(engine_uri=db_uri)

    # 4. Fetch the team from the database
    # Assuming 'testuser' owns the team as defined in workflow_builder.py
    user_id = "testuser"
    print(f"[2] Fetching team payload from database for user: {user_id}")
    response = db.get(Team, {"user_id": user_id}, return_json=True)
    
    if not response.status or not response.data:
        print("❌ Failed to fetch team from DB. Did you run workflow_builder.py first?")
        return

    # Assuming the LAST team in the list is the one we just created
    team_data = response.data[0]
    print(team_data)
    team_payload = team_data.get("component")
    print(team_payload)
    team_payload["config"]["participants"][0]["config"]["version"] = 2
    
    print(f"✅ Found team: {team_payload.get('label')}")

    # 5. Recreate the team via BaseGroupChat.load_component
    print("[3] Instantiating live team from JSON payload...")
    team: BaseGroupChat = BaseGroupChat.load_component(team_payload)
    print(f"✅ Live team type: {type(team).__name__}")
    
    # 6. Run the workload
    print(f"\n[4] Running the workflow on {excel_path.name}...\n")
    task_prompt = f"Please process the file at {excel_path}."
    
    print(f"User: {task_prompt}")
    print("-" * 60)
    
    try:
        # Instead of team.run(), we stream the events so we can see the progress
        async for elem in team.run_stream(task=task_prompt):
            if hasattr(elem, "source") and hasattr(elem, "content"):
                if elem.source != "user":
                    print(f"[{elem.source}]:\n{elem.content}")
                    print("-" * 60)
    except Exception as exc:
        print(f"⚠️ Error running team: {exc}")
        print("Note: Make sure OPENAI_API_KEY is set in your environment if the model requires it.")

    finally:
        await db.close()

if __name__ == "__main__":
    asyncio.run(main())
