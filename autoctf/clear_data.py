import sqlite3
import os

db_path = os.path.join(os.path.dirname(__file__), 'autoctf_dev.db')
conn = sqlite3.connect(db_path)
cur = conn.cursor()

# Get all table names
cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [t[0] for t in cur.fetchall()]
print("Tables:", tables)

# Delete all data from tables in reverse dependency order
# Tables without dependencies first, then those that depend on others

# Order matters due to foreign key constraints
delete_order = [
    'submissions',
    'event_registrations',
    'hint_unlocks',
    'scores',
    'team_members',
    'instance_flags',
    'docker_images',
    'quality_checks',
    'difficulty_predictions',
    'challenge_hints',
    'challenge_instances',
    'designs',
    'challenge_templates',
    'challenges',
    'events',
    'teams',
    'users',
    'audit_logs',
    'llm_calls',
    'generation_jobs',
    'categories',
    'categories',
]

# Actually, let's just delete from all tables regardless of order since SQLite
# may have foreign keys enforced or not. Let's try a simpler approach.
for table in tables:
    # Skip alembic_version as it has a specific value
    if table == 'alembic_version':
        continue
    try:
        cur.execute(f'DELETE FROM {table}')
        print(f"Deleted all rows from {table}")
    except Exception as e:
        print(f"Error deleting from {table}: {e}")

conn.commit()
conn.close()
print("Done!")