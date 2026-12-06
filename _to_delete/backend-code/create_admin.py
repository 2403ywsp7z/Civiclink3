"""Create the first ADMIN account in a CivicLink database.

The password is read interactively (never from the command line, so it does
not end up in shell history). For automation, ``--password-stdin`` reads it
from standard input instead.

Usage:
  python -m scripts.create_admin --db civiclink.db --email you@example.org --full-name "Your Name"
"""
import getpass
import sys

from scripts._common import base_parser, resolve_db, sync_session

MIN_PASSWORD_LENGTH = 12


def read_password(from_stdin: bool) -> str:
    if from_stdin:
        password = sys.stdin.readline().rstrip("\r\n")
    else:
        password = getpass.getpass("New admin password: ")
        if getpass.getpass("Repeat password: ") != password:
            sys.exit("Passwords do not match.")
    if len(password) < MIN_PASSWORD_LENGTH:
        sys.exit(f"Password must be at least {MIN_PASSWORD_LENGTH} characters.")
    return password


def main() -> None:
    parser = base_parser("Create an ADMIN user")
    parser.add_argument("--email", required=True)
    parser.add_argument("--full-name", required=True)
    parser.add_argument("--password-stdin", action="store_true", help="Read the password from stdin")
    args = parser.parse_args()
    db_path = resolve_db(args.db)

    from email_validator import EmailNotValidError, validate_email

    try:
        email = validate_email(args.email, check_deliverability=False).normalized.lower()
    except EmailNotValidError as exc:
        sys.exit(f"Invalid email: {exc}")
    full_name = args.full_name.strip()
    if len(full_name) < 2:
        sys.exit("Full name is required.")

    from app.core.security import get_password_hash
    from app.models.user import RoleEnum, User

    session, engine = sync_session(db_path)
    try:
        if session.query(User).filter(User.email == email).first():
            sys.exit(f"A user with email {email} already exists; nothing changed.")
        password = read_password(args.password_stdin)
        session.add(User(
            email=email,
            full_name=full_name,
            hashed_password=get_password_hash(password),
            role=RoleEnum.ADMIN,
            is_active=True,
            is_verified=True,
        ))
        session.commit()
        print(f"Created ADMIN {email}.")
    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()
