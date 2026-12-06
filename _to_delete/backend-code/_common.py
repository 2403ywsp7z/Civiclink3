"""Shared helpers for CivicLink data scripts.

Every script takes an explicit ``--db`` path, prints the resolved absolute
path, and refuses to write unless the database is at the expected Alembic
head (schema changes only ever happen through Alembic).
"""
import argparse
import sqlite3
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
DATA_DIR = BACKEND_DIR / "data"
EXPECTED_HEAD = "0003_genuine_data_nullable_fields"
PROTECTED_NAMES = {"civiclink_old.db"}  # never touched by any script

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def base_parser(description: str) -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("--db", required=True, help="Path to the SQLite database file (e.g. civiclink.db)")
    return parser


def resolve_db(path_str: str) -> Path:
    path = Path(path_str)
    if not path.is_absolute():
        path = (Path.cwd() / path).resolve()
    if path.name in PROTECTED_NAMES:
        sys.exit(f"Refusing to operate on protected database {path}.")
    if not path.is_file():
        sys.exit(f"Database not found: {path}")
    with sqlite3.connect(f"file:{path.as_posix()}?mode=ro", uri=True) as conn:
        try:
            head = conn.execute("SELECT version_num FROM alembic_version").fetchone()
        except sqlite3.OperationalError:
            head = None
    if not head or head[0] != EXPECTED_HEAD:
        sys.exit(
            f"{path} is at Alembic revision {head[0] if head else 'none'}; expected {EXPECTED_HEAD}. "
            "Run the migrations first."
        )
    print(f"Target database: {path}")
    return path


def sync_session(path: Path):
    from sqlalchemy import create_engine, event
    from sqlalchemy.orm import Session

    import app.models  # noqa: F401  (register all models)

    engine = create_engine(f"sqlite:///{path.as_posix()}")

    @event.listens_for(engine, "connect")
    def _fk_on(dbapi_conn, _):
        dbapi_conn.execute("PRAGMA foreign_keys=ON")

    return Session(engine), engine
