"""Remove seeded demo records from a CivicLink database.

A row is a demo row if any of its text columns starts with "[DEMO]", or its
complaint tracking number is listed in --extra-tracking. Every row that
references a demo row through a foreign key is removed as well (repeated until
nothing more is found), so no orphans remain.

Dry-run is the default; pass --apply to delete. Make a backup first.

Usage:
  python -m scripts.purge_demo_data --db civiclink.db
  python -m scripts.purge_demo_data --db civiclink.db --extra-tracking CIV-2026-81302 --apply
"""
import sqlite3
from collections import defaultdict

from scripts._common import base_parser, resolve_db

DEMO_PREFIX = "[DEMO]"
SKIP_TABLES = {"alembic_version", "sqlite_sequence"}


def find_demo_rows(conn: sqlite3.Connection, extra_tracking):
    tables = [r[0] for r in conn.execute("SELECT name FROM sqlite_master WHERE type='table'") if r[0] not in SKIP_TABLES]
    pk = {t: [r[1] for r in conn.execute(f'PRAGMA table_info("{t}")') if r[5]][0] for t in tables}
    marked = defaultdict(set)

    for t in tables:
        text_cols = [r[1] for r in conn.execute(f'PRAGMA table_info("{t}")')
                     if any(k in (r[2] or "").upper() for k in ("CHAR", "TEXT", "CLOB"))]
        if not text_cols:
            continue
        cond = " OR ".join(f'"{c}" LIKE ? ESCAPE \'\\\'' for c in text_cols)
        params = ["\\[DEMO]%"] * len(text_cols)
        for (key,) in conn.execute(f'SELECT "{pk[t]}" FROM "{t}" WHERE {cond}', params):
            marked[t].add(key)
    for tn in extra_tracking:
        for (key,) in conn.execute("SELECT id FROM complaints WHERE tracking_number = ?", (tn,)):
            marked["complaints"].add(key)

    # Follow foreign keys to dependents until fixpoint.
    fks = [(t, r[3], r[2]) for t in tables for r in conn.execute(f'PRAGMA foreign_key_list("{t}")')]
    changed = True
    while changed:
        changed = False
        for child, col, parent in fks:
            keys = marked.get(parent)
            if not keys:
                continue
            qmarks = ",".join("?" * len(keys))
            for (key,) in conn.execute(f'SELECT "{pk[child]}" FROM "{child}" WHERE "{col}" IN ({qmarks})', list(keys)):
                if key not in marked[child]:
                    marked[child].add(key)
                    changed = True
    return tables, pk, marked


def main() -> None:
    parser = base_parser("Purge [DEMO] records")
    parser.add_argument("--extra-tracking", nargs="*", default=[], help="Additional complaint tracking numbers to remove")
    parser.add_argument("--apply", action="store_true", help="Actually delete (default is dry run)")
    args = parser.parse_args()
    db_path = resolve_db(args.db)

    conn = sqlite3.connect(db_path)
    conn.execute("PRAGMA foreign_keys=ON")
    try:
        tables, pk, marked = find_demo_rows(conn, args.extra_tracking)
        print(f"{'table':28} {'total':>6} {'demo':>6} {'kept':>6}")
        for t in sorted(tables):
            total = conn.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
            n = len(marked.get(t, ()))
            print(f"{t:28} {total:6} {n:6} {total - n:6}")
        if not args.apply:
            print("Dry run: nothing deleted. Re-run with --apply to delete.")
            return
        conn.execute("BEGIN")
        # Delete children before parents: repeat passes until every marked row is gone.
        remaining = {t: set(k) for t, k in marked.items() if k}
        for _ in range(len(tables) + 1):
            for t, keys in list(remaining.items()):
                try:
                    qmarks = ",".join("?" * len(keys))
                    conn.execute(f'DELETE FROM "{t}" WHERE "{pk[t]}" IN ({qmarks})', list(keys))
                    del remaining[t]
                except sqlite3.IntegrityError:
                    continue  # still referenced; retry after children are gone
            if not remaining:
                break
        if remaining:
            conn.rollback()
            raise SystemExit(f"Could not delete all demo rows (still referenced): {sorted(remaining)}; rolled back.")
        problems = conn.execute("PRAGMA foreign_key_check").fetchall()
        if problems:
            conn.rollback()
            raise SystemExit(f"Foreign key violations after delete: {problems[:5]}; rolled back.")
        conn.commit()
        print("Deleted. integrity_check:", conn.execute("PRAGMA integrity_check").fetchone()[0])
    finally:
        conn.close()


if __name__ == "__main__":
    main()
