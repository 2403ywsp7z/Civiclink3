"""Import municipal departments from backend/data/departments.csv.

The CSV columns are ``name,code,head_office_contact``. Only values present in
the file are stored; head officer, e-mail, phone, description and SLA stay
NULL unless the CSV supplies them (it currently supplies none).

The VVCMC PDFs in backend/data/ (ward formation maps) contain no department
or contact directory, so nothing is extracted from them.

Idempotent: rows are matched on ``code``. A pre-existing department not created
by this importer (data_source IS NULL) is reported as a conflict and left untouched.

Usage:
  python -m scripts.import_departments --db civiclink.db --dry-run
  python -m scripts.import_departments --db civiclink.db
"""
import csv
import sys

from scripts._common import DATA_DIR, base_parser, resolve_db, sync_session

CSV_PATH = DATA_DIR / "departments.csv"
DATA_SOURCE = "backend/data/departments.csv"


def load_rows():
    with open(CSV_PATH, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        if reader.fieldnames != ["name", "code", "head_office_contact"]:
            sys.exit(f"Unexpected CSV header {reader.fieldnames}")
        rows = []
        for r in reader:
            name, code = (r["name"] or "").strip(), (r["code"] or "").strip().upper()
            if not name or not code:
                sys.exit(f"Row missing name/code: {r}")
            contact = (r["head_office_contact"] or "").strip() or None
            rows.append({"code": code, "name": name, "contact_phone": contact, "data_source": DATA_SOURCE})
    codes = [r["code"] for r in rows]
    if len(codes) != len(set(codes)):
        sys.exit("Duplicate department codes in CSV")
    return rows


def main() -> None:
    parser = base_parser("Import departments from departments.csv")
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()
    db_path = resolve_db(args.db)
    rows = load_rows()
    print(f"Source: {len(rows)} departments: {', '.join(r['code'] for r in rows)}")

    from app.models.ward import Department

    session, engine = sync_session(db_path)
    created = updated = unchanged = 0
    conflicts = []
    try:
        existing = {d.code: d for d in session.query(Department).all()}
        for rec in rows:
            dept = existing.get(rec["code"])
            if dept is None:
                session.add(Department(**rec))
                created += 1
            elif dept.data_source is None:
                conflicts.append((rec["code"], dept.name))
            else:
                changes = {k: v for k, v in rec.items() if getattr(dept, k) != v}
                for k, v in changes.items():
                    setattr(dept, k, v)
                updated += bool(changes)
                unchanged += not changes
        print(f"Result: created={created} updated={updated} unchanged={unchanged} conflicts={len(conflicts)}")
        for code, name in conflicts:
            print(f"  CONFLICT: code {code} already exists as non-imported record {name!r}; left untouched")
        if args.dry_run:
            session.rollback()
            print("Dry run: no changes written.")
        else:
            session.commit()
            print("Committed.")
    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()
