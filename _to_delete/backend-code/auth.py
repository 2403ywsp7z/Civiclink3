from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.core.security import (
    verify_password, get_password_hash, create_access_token,
    create_refresh_token, decode_token
)
from app.core.permissions import get_current_user, DEFAULT_ROLE_PERMISSIONS
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.schemas.auth import (
    LoginRequest, RegisterRequest, TokenResponse,
    RefreshTokenRequest, UserPublicResponse, ChangePasswordRequest
)
from app.services.audit import audit_logger

router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_user_permissions(role: RoleEnum) -> list:
    role_perms = DEFAULT_ROLE_PERMISSIONS.get(role, {})
    return [f"{resource}:{perm.value}" for resource, perms in role_perms.items() for perm in perms]


def build_user_public_response(user: User) -> UserPublicResponse:
    return UserPublicResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        phone=user.phone,
        role=user.role,
        ward_id=user.ward_id,
        ward_name=user.ward.name if user.ward else None,
        ward_number=user.ward.ward_number if user.ward else None,
        department_id=user.department_id,
        department_name=user.department.name if user.department else None,
        organization_name=user.organization_name,
        designation=user.designation,
        avatar_url=user.avatar_url,
        is_active=user.is_active,
        is_verified=user.is_verified,
    )


@router.post("/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, db: AsyncSession = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    # Check if email is already registered
    stmt = select(User).where(User.email == payload.email.lower().strip())
    result = await db.execute(stmt)
    if result.scalars().first():
        raise HTTPException(status_code=409, detail="An account with this email already exists.")

    # Citizens can register directly. Higher roles must be assigned by Admin.
    new_user = User(
        email=payload.email.lower().strip(),
        phone=payload.phone,
        full_name=payload.full_name.strip(),
        hashed_password=get_password_hash(payload.password),
        role=RoleEnum.CITIZEN,
        ward_id=payload.ward_id,
        is_active=True,
        is_verified=True,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    permissions = get_user_permissions(new_user.role)
    access_token = create_access_token(
        subject=new_user.id,
        role=new_user.role.value,
        permissions=permissions,
        extra_claims={"email": new_user.email, "name": new_user.full_name}
    )
    refresh_token = create_refresh_token(subject=new_user.id)

    # Log audit entry
    await audit_logger.log_action(
        db=db,
        actor=new_user,
        action="USER_REGISTER",
        module="auth",
        record_id=new_user.id,
        new_state={"email": new_user.email, "role": new_user.role.value}
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=build_user_public_response(new_user)
    )


@router.post("/login", response_model=TokenResponse)
async def login(payload: LoginRequest, db: AsyncSession = Depends(get_db)):
    stmt = select(User).where(User.email == payload.email.lower().strip())
    result = await db.execute(stmt)
    user = result.scalars().first()

    if not user or not verify_password(payload.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
            headers={"WWW-Authenticate": "Bearer"}
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account has been deactivated. Please contact municipal support."
        )

    permissions = get_user_permissions(user.role)
    access_token = create_access_token(
        subject=user.id,
        role=user.role.value,
        permissions=permissions,
        extra_claims={"email": user.email, "name": user.full_name, "ward_id": user.ward_id}
    )
    refresh_token = create_refresh_token(subject=user.id)

    await audit_logger.log_action(
        db=db,
        actor=user,
        action="USER_LOGIN",
        module="auth",
        record_id=user.id
    )

    return TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=build_user_public_response(user)
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_access_token(payload: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    try:
        decoded = decode_token(payload.refresh_token, is_refresh=True)
        user_id = decoded.get("sub")
        if not user_id:
            raise HTTPException(status_code=401, detail="Invalid refresh token.")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid or expired refresh token.")

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalars().first()

    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="User is not active.")

    permissions = get_user_permissions(user.role)
    access_token = create_access_token(
        subject=user.id,
        role=user.role.value,
        permissions=permissions,
        extra_claims={"email": user.email, "name": user.full_name}
    )
    new_refresh_token = create_refresh_token(subject=user.id)

    return TokenResponse(
        access_token=access_token,
        refresh_token=new_refresh_token,
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=build_user_public_response(user)
    )


@router.get("/me", response_model=UserPublicResponse)
async def get_my_profile(current_user: User = Depends(get_current_user)):
    return build_user_public_response(current_user)


@router.post("/change-password")
async def change_password(
    payload: ChangePasswordRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    if not verify_password(payload.old_password, current_user.hashed_password):
        raise HTTPException(status_code=400, detail="Current password incorrect.")

    current_user.hashed_password = get_password_hash(payload.new_password)
    current_user.updated_at = datetime.now(timezone.utc)
    await db.commit()

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="PASSWORD_CHANGE",
        module="auth",
        record_id=current_user.id
    )

    return {"message": "Password changed successfully."}


@router.post("/logout")
async def logout(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="USER_LOGOUT",
        module="auth",
        record_id=current_user.id
    )
    return {"message": "Logged out successfully."}
