import sqlite3, csv, json, sys
from pathlib import Path

db_path = Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/civiclink.db")
csv_path = Path(r"C:/Users/Khushi Yadav/.gemini/antigravity/scratch/civiclink/backend/data/wards_review_verified.csv")

if not db_path.is_file():
    print('DB not found')
    sys.exit(1)

conn = sqlite3.connect(str(db_path))
cur = conn.cursor()
# list tables
cur.execute("SELECT name FROM sqlite_master WHERE type='table';")
tables = [row[0] for row in cur.fetchall()]
print('Tables:', tables)

# assume a table named 'wards' exists; get its columns
if 'wards' in tables:
    cur.execute('PRAGMA table_info(wards);')
    cols = [row[1] for row in cur.fetchall()]
    print('wards columns:', cols)
    # fetch all rows
    cur.execute('SELECT * FROM wards;')
    rows = cur.fetchall()
    print('ward rows count:', len(rows))
else:
    print('No wards table')

# read CSV
with open(csv_path, newline='', encoding='utf-8') as f:
    reader = csv.DictReader(f)
    csv_rows = list(reader)
print('CSV rows count:', len(csv_rows))

# simple comparison: match on ward_lgd_code
csv_by_code = {r['ward_lgd_code']: r for r in csv_rows if r['ward_lgd_code']}
if 'wards' in tables:
    missing = []
    duplicate = []
    mismatched = []
    seen = set()
    for row in rows:
        # assume columns: id, lgd_code, name, population, etc.
        # try to find column index for lgd_code
        try:
            idx = cols.index('ward_lgd_code')
        except ValueError:
            # fallback generic
            idx = None
        if idx is not None:
            code = str(row[idx])
        else:
            code = None
        if code:
            if code in seen:
                duplicate.append(code)
            seen.add(code)
            if code not in csv_by_code:
                missing.append(code)
            else:
                csv_name = csv_by_code[code]['ward_lgd_name']
                # get db name column
                try:
                    name_idx = cols.index('ward_lgd_name')
                    db_name = str(row[name_idx])
                except ValueError:
                    db_name = ''
                if csv_name != db_name:
                    mismatched.append((code, db_name, csv_name))
    print('Missing in DB (CSV only):', missing)
    print('Duplicate codes in DB:', duplicate)
    print('Mismatched names:', mismatched)
else:
    print('Cannot compare without wards table')
