"""Copy wards and departments from a local SQLite CivicLink database into the
database named by DATABASE_URL (for example hosted PostgreSQL).

Only these two public reference tables are copied: no users, complaints,
photos or any other personal data. Rows that already exist in the target
(same ward_number / department code) are skipped, so it is safe to run twice.

Usage (PowerShell, from the backend folder):
  $env:DATABASE_URL = "postgresql+asyncpg://USER:PASSWORD@HOST/DBNAME?ssl=require"
  .\\venv\\Scripts\\python.exe -m scripts.copy_reference_data --from civiclink.db
"""
import argparse
import asyncio
import sys
from datetime import datetime, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def _aware(row: dict) -> dict:
    # SQLite hands back naive datetimes; store them as UTC in the target.
    return {
        k: (v.replace(tzinfo=timezone.utc) if isinstance(v, datetime) and v.tzinfo is None else v)
        for k, v in row.items()
    }


async def run(source: Path) -> None:
    from sqlalchemy import create_engine, select

    import app.models  # noqa: F401  (register all models)
    from app.core.database import Base, engine
    from app.models.ward import Department, Ward

    if engine.url.get_backend_name() == "sqlite":
        sys.exit("DATABASE_URL still points at a SQLite file. Set it to the hosted database first.")

    src_engine = create_engine(f"sqlite:///{source.as_posix()}")
    with src_engine.connect() as conn:
        wards = [_aware(dict(r._mapping)) for r in conn.execute(select(Ward.__table__))]
        departments = [_aware(dict(r._mapping)) for r in conn.execute(select(Department.__table__))]
    src_engine.dispose()
    print(f"Source {source.name}: {len(wards)} wards, {len(departments)} departments")

    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
            have_wards = set((await conn.execute(select(Ward.ward_number))).scalars())
            have_depts = set((await conn.execute(select(Department.code))).scalars())
            new_wards = [w for w in wards if w["ward_number"] not in have_wards]
            new_depts = [d for d in departments if d["code"] not in have_depts]
            if new_wards:
                await conn.execute(Ward.__table__.insert(), new_wards)
            if new_depts:
                await conn.execute(Department.__table__.insert(), new_depts)
        print(f"Copied {len(new_wards)} wards and {len(new_depts)} departments "
              f"(skipped {len(wards) - len(new_wards)} wards, {len(departments) - len(new_depts)} departments already there).")
    finally:
        await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description="Copy wards + departments from SQLite into DATABASE_URL")
    parser.add_argument("--from", dest="source", required=True, help="Local SQLite file, e.g. civiclink.db")
    args = parser.parse_args()
    source = Path(args.source).resolve()
    if not source.is_file():
        sys.exit(f"Database not found: {source}")
    asyncio.run(run(source))


if __name__ == "__main__":
    main()
