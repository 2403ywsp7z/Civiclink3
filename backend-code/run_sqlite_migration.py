import sqlite3
import sys

DB_PATH = r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/civiclink.db"

def main():
    conn = sqlite3.connect(DB_PATH)
    cur = conn.cursor()
    # Add completion_gps_verified column if not exists
    cur.execute("PRAGMA table_info(complaint_evidence)")
    columns = [row[1] for row in cur.fetchall()]
    if 'completion_gps_verified' not in columns:
        cur.execute("ALTER TABLE complaint_evidence ADD COLUMN completion_gps_verified INTEGER NOT NULL DEFAULT 0")
        print('Added completion_gps_verified column.')
    else:
        print('Column already exists.')
    conn.commit()
    conn.close()

if __name__ == '__main__':
    main()

