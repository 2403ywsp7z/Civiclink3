"""Create or update staff accounts (NAGAR_SEVAK / OFFICER / ENGINEER).
Usage: python -m scripts.create_staff --db civiclink.db
"""
import getpass
import sys
from scripts._common import base_parser, resolve_db, sync_session
CHOICES = {"1": "NAGAR_SEVAK", "2": "OFFICER", "3": "ENGINEER"}
def main():
    args = base_parser("Create staff accounts").parse_args()
    db_path = resolve_db(args.db)
    from app.core.security import get_password_hash
    from app.models.user import RoleEnum, User
    from app.models.ward import Department, Ward
    session, engine = sync_session(db_path)
    try:
        depts = session.query(Department).order_by(Department.code).all()
        print("Departments:", ", ".join(f"{d.code} ({d.name})" for d in depts) or "none")
        while True:
            print("\nRole: 1 = NAGAR_SEVAK, 2 = OFFICER, 3 = ENGINEER, Enter = finish")
            choice = input("Choose: ").strip()
            if not choice:
                break
            if choice not in CHOICES:
                print("Invalid choice.")
                continue
            role = RoleEnum[CHOICES[choice]]
            email = input("Email: ").strip().lower()
            name = input("Full name: ").strip()
            if "@" not in email or len(name) < 2:
                print("Email or name invalid.")
                continue
            ward_id = dept_id = None
            if role == RoleEnum.NAGAR_SEVAK:
                num = input("Ward number (required): ").strip()
                ward = session.query(Ward).filter(Ward.ward_number == int(num)).first() if num.isdigit() else None
                if not ward:
                    print("Ward not found.")
                    continue
                ward_id = ward.id
            else:
                code = input("Department code (" + ", ".join(d.code for d in depts) + "): ").strip().upper()
                dept = next((d for d in depts if d.code == code), None)
                if not dept:
                    print("Department not found.")
                    continue
                dept_id = dept.id
            user = session.query(User).filter(User.email == email).first()
            if user:
                user.role, user.ward_id, user.department_id = role, ward_id, dept_id
                user.is_active = user.is_verified = True
                print(f"Existing account updated: {email} -> {role.value} (password unchanged)")
            else:
                pw = getpass.getpass("Password (min 8 chars): ")
                if len(pw) < 8 or getpass.getpass("Repeat password: ") != pw:
                    print("Password too short or does not match.")
                    continue
                session.add(User(
                    email=email, full_name=name, hashed_password=get_password_hash(pw),
                    role=role, ward_id=ward_id, department_id=dept_id,
                    is_active=True, is_verified=True,
                ))
                print(f"Created {role.value}: {email}")
            session.commit()
    finally:
        session.close()
        engine.dispose()
if __name__ == "__main__":
    main()
