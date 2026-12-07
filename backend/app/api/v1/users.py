from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, or_, and_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_password_hash
from app.core.permissions import get_current_user, RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.schemas.user import (
    UserCreate, UserUpdate, UserRoleUpdate, UserResponse
)
from app.services.audit import audit_logger

router = APIRouter(prefix="/users", tags=["Users"])


def serialize_user(u: User) -> UserResponse:
    return UserResponse(
        id=u.id,
        full_name=u.full_name,
        email=u.email,
        phone=u.phone,
        role=u.role,
        ward_id=u.ward_id,
        ward_name=u.ward.name if u.ward else None,
        ward_number=u.ward.ward_number if u.ward else None,
        department_id=u.department_id,
        department_name=u.department.name if u.department else None,
        organization_name=u.organization_name,
        designation=u.designation,
        avatar_url=u.avatar_url,
        is_active=u.is_active,
        is_verified=u.is_verified,
        created_at=u.created_at,
    )


@router.get("", response_model=List[UserResponse])
async def list_users(
    role: Optional[RoleEnum] = None,
    ward_id: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(User).order_by(desc(User.created_at))

    # Nagar Sevak sees only people in their ward, plus city staff (engineers and
    # officers) so complaints can be assigned to them.
    if current_user.role == RoleEnum.NAGAR_SEVAK:
        stmt = stmt.where(or_(
            User.ward_id == current_user.ward_id,
            User.role.in_([RoleEnum.ENGINEER, RoleEnum.OFFICER]),
        ))
    # The role filter applies to every caller (it used to be skipped for Nagar
    # Sevaks, so "choose an engineer" listed citizens and the Nagar Sevak).
    if role:
        stmt = stmt.where(User.role == role)

    if ward_id and current_user.role == RoleEnum.ADMIN:
        stmt = stmt.where(User.ward_id == ward_id)

    if search:
        search_filter = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                User.full_name.ilike(search_filter),
                User.email.ilike(search_filter),
                User.phone.ilike(search_filter)
            )
        )

    stmt = stmt.offset(offset).limit(limit)
    result = await db.execute(stmt)
    users = result.scalars().all()
    return [serialize_user(u) for u in users]


@router.get("/{user_id}", response_model=UserResponse)
async def get_user_detail(
    user_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # Self or Admin
    if current_user.id != user_id and current_user.role != RoleEnum.ADMIN:
        raise HTTPException(status_code=403, detail="Access denied.")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")
    return serialize_user(user)


@router.post("", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def create_user_by_admin(
    payload: UserCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(User).where(User.email == payload.email.lower().strip())
    result = await db.execute(stmt)
    if result.scalars().first():
        raise HTTPException(status_code=409, detail="User with this email already exists.")

    new_user = User(
        email=payload.email.lower().strip(),
        phone=payload.phone,
        full_name=payload.full_name.strip(),
        hashed_password=get_password_hash(payload.password),
        role=payload.role,
        ward_id=payload.ward_id,
        department_id=payload.department_id,
        organization_name=payload.organization_name,
        designation=payload.designation,
        is_active=payload.is_active,
        is_verified=payload.is_verified,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="USER_CREATE_BY_ADMIN",
        module="users",
        record_id=new_user.id,
        new_state={"email": new_user.email, "role": new_user.role.value, "ward_id": new_user.ward_id}
    )

    return serialize_user(new_user)


@router.patch("/{user_id}/role", response_model=UserResponse)
async def update_user_role_and_assignment(
    user_id: str,
    payload: UserRoleUpdate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    old_state = {"role": user.role.value, "ward_id": user.ward_id, "department_id": user.department_id}

    user.role = payload.role
    user.ward_id = payload.ward_id
    user.department_id = payload.department_id
    if payload.organization_name is not None:
        user.organization_name = payload.organization_name
    if payload.designation is not None:
        user.designation = payload.designation
    user.updated_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(user)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="USER_ROLE_ASSIGNMENT_UPDATE",
        module="users",
        record_id=user.id,
        previous_state=old_state,
        new_state={"role": user.role.value, "ward_id": user.ward_id, "department_id": user.department_id}
    )

    return serialize_user(user)


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user_profile(
    user_id: str,
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if current_user.id != user_id and current_user.role != RoleEnum.ADMIN:
        raise HTTPException(status_code=403, detail="Access denied.")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="User not found.")

    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.phone is not None:
        user.phone = payload.phone or None  # "" clears the number
    if payload.avatar_url is not None:
        user.avatar_url = payload.avatar_url

    # Admin only modifications
    if current_user.role == RoleEnum.ADMIN:
        if payload.ward_id is not None:
            user.ward_id = payload.ward_id
        if payload.department_id is not None:
            user.department_id = payload.department_id
        if payload.organization_name is not None:
            user.organization_name = payload.organization_name
        if payload.designation is not None:
            user.designation = payload.designation
        if payload.is_active is not None:
            user.is_active = payload.is_active
        if payload.is_verified is not None:
            user.is_verified = payload.is_verified

    user.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(user)

    return serialize_user(user)
