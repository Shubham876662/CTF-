import sqlite3
conn = sqlite3.connect('autoctf_dev.db')
cur = conn.cursor()
cur.execute("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
tables = [t[0] for t in cur.fetchall()]
print("Tables:", tables)
for t in tables:
    if t == 'alembic_version':
        continue
    cur.execute(f'SELECT COUNT(*) FROM {t}')
    count = cur.fetchone()[0]
    print(f"  {t}: {count} rows")
conn.close()