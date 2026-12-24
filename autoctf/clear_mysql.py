import pymysql
import os

# Change to the script directory
os.chdir(os.path.dirname(os.path.abspath(__file__)))

conn = pymysql.connect(
    host='localhost',
    user='autoctf',
    password='autoctf',
    database='autoctf',
    charset='utf8mb4'
)

cur = conn.cursor()

# Get all table names
cur.execute("SHOW TABLES")
tables = [row[0] for row in cur.fetchall()]
print("Tables:", tables)

# Delete all data from tables
for table in tables:
    try:
        cur.execute(f'DELETE FROM {table}')
        print(f"Deleted all rows from {table}")
    except Exception as e:
        print(f"Error deleting from {table}: {e}")

conn.commit()
conn.close()
print("Done!")