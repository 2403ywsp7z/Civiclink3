"""Backend for the Playwright E2E suite, on a throwaway SQLite database.

Creates a fresh temporary database, adds one account per role (plus one ward
and one department so scoped roles have an assignment), then serves the API.
The real civiclink.db / civiclink_demo.db / civiclink_old.db are never opened:
the database URL is forced to a new temp file before the app is imported.

Usage (normally started by frontend/playwright.config.ts):
    python -m scripts.e2e_server --port 8100

The shared E2E password comes from CIVICLINK_E2E_PASSWORD (required).
"""
import argparse
import asyncio
import atexit
import os
import shutil
import sys
import tempfile
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

_TMP_DIR = Path(tempfile.mkdtemp(prefix="civiclink-e2e-"))
_TMP_DB = (_TMP_DIR / "e2e.db").as_posix()
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TMP_DB}"
os.environ["DATABASE_SYNC_URL"] = f"sqlite:///{_TMP_DB}"
os.environ["STORAGE_PROVIDER"] = "local"
os.environ["STORAGE_LOCAL_DIR"] = (_TMP_DIR / "uploads").as_posix()
os.environ["EMAIL_PROVIDER"] = "disabled"
os.environ["SMS_PROVIDER"] = "disabled"

atexit.register(lambda: shutil.rmtree(_TMP_DIR, ignore_errors=True))

import app.models  # noqa: E402,F401  (registers every model)
from app.core.database import AsyncSessionLocal, Base, engine  # noqa: E402
from app.core.security import get_password_hash  # noqa: E402
from app.models.user import RoleEnum, User  # noqa: E402
from app.models.ward import Department, Ward  # noqa: E402

assert engine.url.database == _TMP_DB, f"E2E server must not use {engine.url.database}"

# Accounts exist only in the temp DB and vanish when the server stops.
E2E_USERS = {
    "citizen": RoleEnum.CITIZEN,
    "nagarsevak": RoleEnum.NAGAR_SEVAK,
    "officer": RoleEnum.OFFICER,
    "engineer": RoleEnum.ENGINEER,
    "contractor": RoleEnum.CONTRACTOR,
    "admin": RoleEnum.ADMIN,
    # Used only by the password-change test, so the others keep their password.
    "profile": RoleEnum.CITIZEN,
}


async def prepare(password: str) -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    hashed = get_password_hash(password)
    async with AsyncSessionLocal() as db:
        ward = Ward(ward_number=9901, name="E2E Ward")
        dept = Department(code="E2E", name="E2E Department")
        db.add_all([ward, dept])
        await db.flush()
        for key, role in E2E_USERS.items():
            db.add(User(
                email=f"e2e.{key}@example.org",
                full_name=f"E2E {key.capitalize()}",
                hashed_password=hashed,
                role=role,
                ward_id=ward.id if role in (RoleEnum.CITIZEN, RoleEnum.NAGAR_SEVAK, RoleEnum.CONTRACTOR) else None,
                department_id=dept.id if role in (RoleEnum.OFFICER, RoleEnum.ENGINEER) else None,
                is_active=True,
                is_verified=True,
            ))
        await db.commit()
    # Drop pooled connections bound to this event loop before uvicorn starts its own.
    await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--port", type=int, default=8100)
    args = parser.parse_args()
    password = os.environ.get("CIVICLINK_E2E_PASSWORD")
    if not password:
        sys.exit("Set CIVICLINK_E2E_PASSWORD.")

    asyncio.run(prepare(password))
    print(f"E2E database: {_TMP_DB}", flush=True)

    import uvicorn
    from app.main import app as fastapi_app
    uvicorn.run(fastapi_app, host="127.0.0.1", port=args.port, log_level="warning")


if __name__ == "__main__":
    main()
