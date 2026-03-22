"""
AgentBuilder/read_db_schemas.py
================================
A utility script to read from the local agentbuilder_test.db SQLite database
and output the raw JSON schemas (ComponentModels) of the workflow nodes stored within.
"""

import asyncio
import json
from pathlib import Path

# Load environment variables if needed
from dotenv import load_dotenv
env_path = Path(__file__).parent.parent / ".env"
load_dotenv(env_path)

from autogenstudio.database import DatabaseManager
from autogenstudio.datamodel.db import Team


async def main():
    print("=" * 70)
    print("  AutoGen Studio — Database Schema Reader")
    print("=" * 70)

    # 1. Setup paths
    base_dir = Path(__file__).parent
    db_path = base_dir / "agentbuilder_test.db"
    
    if not db_path.exists():
        print(f"❌ Database not found at: {db_path}")
        return

    # 2. Connect to database
    db_uri = f"sqlite:///{db_path}"
    print(f"✅ Connecting to database: {db_path}\n")
    # We use AutoGen's internal DatabaseManager to easily fetch records
    db = DatabaseManager(engine_uri=db_uri)

    # 3. Fetch all teams
    print("📊 Fetching workflows...")
    response = db.get(Team, return_json=True)
    
    if not response.status or not response.data:
        print("ℹ️  No teams found in the database.")
        await db.close()
        return

    teams = response.data
    print(f"✅ Found {len(teams)} team(s) in the database.\n")

    # 4. Output the schema for each team
    for i, team_data in enumerate(teams, 1):
        team_id = team_data.get("id")
        created_at = team_data.get("created_at")
        component = team_data.get("component", {})
        
        # The topmost component's label and type
        label = component.get("label", "Unknown Team")
        provider = component.get("provider", "Unknown Provider")
        
        print("=" * 70)
        print(f"[{i}] WORKFLOW PROFILE")
        print(f"    ID       : {team_id}")
        print(f"    Label    : '{label}'")
        print(f"    Provider : {provider}")
        print(f"    Created  : {created_at}")
        print("-" * 70)
        print("    RAW COMPONENT JSON SCHEMA:")
        print("-" * 70)
        
        # Dump the schema (the ComponentModel) with indentation for readability
        json_schema = json.dumps(component, indent=2)
        print(json_schema)
        print("=" * 70 + "\n")

    await db.close()

if __name__ == "__main__":
    asyncio.run(main())
