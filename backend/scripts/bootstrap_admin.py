"""Create the first ADMIN account in the database named by DATABASE_URL.

Unlike ``create_admin.py`` (local SQLite files only), this works with any
database the app itself supports, including a hosted PostgreSQL database
(Neon / Supabase). It also creates the tables if they do not exist yet.

The password is read interactively (never from the command line).

Usage (PowerShell, from the backend folder):
  $env:DATABASE_URL = "postgresql+asyncpg://USER:PASSWORD@HOST/DBNAME?ssl=require"
  .\\venv\\Scripts\\python.exe -m scripts.bootstrap_admin --email you@example.org --full-name "Your Name"
"""
import argparse
import asyncio
import getpass
import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

MIN_PASSWORD_LENGTH = 12


def read_password() -> str:
    password = getpass.getpass("New admin password: ")
    if getpass.getpass("Repeat password: ") != password:
        sys.exit("Passwords do not match.")
    if len(password) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    return password


async def run(email: str, full_name: str) -> None:
    from sqlalchemy import select

    import app.models  # noqa: F401  (register all models)
    from app.core.database import AsyncSessionLocal, Base, engine
    from app.core.security import get_password_hash
    from app.models.user import RoleEnum, User

    print(f"Target database host: {engine.url.host or engine.url.database}")
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)

        async with AsyncSessionLocal() as session:
            existing = await session.execute(select(User).where(User.email == email))
            if existing.scalars().first():
                sys.exit(f"A user with email {email} already exists; nothing changed.")
            password = read_password()
            session.add(User(
                email=email,
                full_name=full_name,
                hashed_password=get_password_hash(password),
                role=RoleEnum.ADMIN,
                is_active=True,
                is_verified=True,
            ))
            await session.commit()
        print(f"Created ADMIN {email}.")
    finally:
        await engine.dispose()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the first ADMIN user in DATABASE_URL")
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", required=True)
    args = parser.parse_args()

    from email_validator import EmailNotValidError, validate_email

    try:
        email = validate_email(args.email, check_deliverability=False).normalized.lower()
    except EmailNotValidError as exc:
        sys.exit(f"Invalid email: {exc}")
    full_name = args.full_name.strip()
    if len(full_name) < 2:
        sys.exit("Full name is required.")

    asyncio.run(run(email, full_name))


if __name__ == "__main__":
    main()
