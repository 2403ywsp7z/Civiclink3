"""Test configuration: every test run uses a throwaway SQLite database.

The environment variables are set at import time, before any ``app`` module is
imported, so the application engine is bound to the temporary file and the
real civiclink.db / civiclink_demo.db are never opened.
"""
import atexit
import os
import shutil
import tempfile
from pathlib import Path

_TMP_DIR = Path(tempfile.mkdtemp(prefix="civiclink-tests-"))
_TMP_DB = (_TMP_DIR / "test.db").as_posix()

os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TMP_DB}"
os.environ["DATABASE_SYNC_URL"] = f"sqlite:///{_TMP_DB}"
os.environ["STORAGE_PROVIDER"] = "local"
os.environ["STORAGE_LOCAL_DIR"] = (_TMP_DIR / "uploads").as_posix()
os.environ["EMAIL_PROVIDER"] = "disabled"
os.environ["SMS_PROVIDER"] = "disabled"

from app.core.database import engine  # noqa: E402

assert engine.url.database == _TMP_DB, f"Tests must not use {engine.url.database}"


@atexit.register
def _cleanup() -> None:
    shutil.rmtree(_TMP_DIR, ignore_errors=True)
