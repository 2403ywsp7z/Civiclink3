"""Alembic environment for CivicLink (synchronous SQLAlchemy engine)."""
from logging.config import fileConfig
from pathlib import Path

from alembic import context
from sqlalchemy import create_engine, pool
from sqlalchemy.engine import make_url

from app.core.config import BACKEND_DIR, settings
from app.core.database import Base
import app.models  # noqa: F401  (registers every model on Base.metadata)

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def _absolute_sqlite_url(url_str: str) -> str:
    """Resolve relative SQLite paths against backend/ instead of the current directory."""
    url = make_url(url_str)
    if url.get_backend_name() == "sqlite" and url.database and url.database != ":memory:":
        db_path = Path(url.database)
        if not db_path.is_absolute():
            db_path = (BACKEND_DIR / db_path).resolve()
        url = url.set(database=str(db_path))
    return url.render_as_string(hide_password=False)


def _resolve_database_url() -> str:
    x_args = context.get_x_argument(as_dictionary=True)
    app_url = _absolute_sqlite_url(settings.DATABASE_SYNC_URL)
    target_url = _absolute_sqlite_url(x_args["db_url"]) if x_args.get("db_url") else app_url

    if target_url == app_url and x_args.get("confirm_live") != "yes":
        raise SystemExit(
            "Refusing to run migrations against the application database "
            f"({make_url(app_url).database}).\n"
            "Rehearse on a copy with `-x db_url=sqlite:///<copy>.db`, or pass "
            "`-x confirm_live=yes` once the live migration has been approved."
        )
    return target_url


def run_migrations_offline() -> None:
    context.configure(
        url=_resolve_database_url(),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
        render_as_batch=True,
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    engine = create_engine(_resolve_database_url(), poolclass=pool.NullPool)
    with engine.connect() as connection:
        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            render_as_batch=True,  # SQLite needs table rebuilds for most ALTERs
        )
        with context.begin_transaction():
            context.run_migrations()
    engine.dispose()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
