from typing import List, Optional, Set
from fastapi import Depends, HTTPException, Security, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from jose import JWTError

from app.core.config import settings
from app.core.database import get_db
from app.core.security import decode_token
from app.models.user import (
    User, RoleEnum, PermissionEnum, ScopeEnum, RolePermission
)

# Standard Bearer auth scheme
security_bearer = HTTPBearer(auto_error=True)
optional_bearer = HTTPBearer(auto_error=False)

# Default base permission matrix
DEFAULT_ROLE_PERMISSIONS = {
    RoleEnum.ADMIN: {
        "complaints": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.ASSIGN, PermissionEnum.APPROVE, PermissionEnum.MANAGE],
        "projects": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.ASSIGN, PermissionEnum.APPROVE, PermissionEnum.MANAGE],
        "reels": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.PUBLISH, PermissionEnum.MANAGE],
        "announcements": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.PUBLISH, PermissionEnum.MANAGE],
        "cleaning": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "emergency": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "users": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.ASSIGN, PermissionEnum.MANAGE],
        "roles": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "wards": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "departments": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "audit_logs": [PermissionEnum.VIEW, PermissionEnum.MANAGE],
        "feedback": [PermissionEnum.VIEW, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.MANAGE],
        "analytics": [PermissionEnum.VIEW, PermissionEnum.MANAGE],
    },
    RoleEnum.NAGAR_SEVAK: {
        "complaints": [PermissionEnum.VIEW, PermissionEnum.EDIT, PermissionEnum.UPDATE],
        "projects": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.UPDATE],
        "reels": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.PUBLISH],
        "announcements": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.DELETE, PermissionEnum.PUBLISH],
        "cleaning": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.UPDATE],
        "emergency": [PermissionEnum.VIEW],
        "users": [PermissionEnum.VIEW],
        "wards": [PermissionEnum.VIEW],
        "departments": [PermissionEnum.VIEW],
        "feedback": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "analytics": [PermissionEnum.VIEW],
    },
    RoleEnum.OFFICER: {
        "complaints": [PermissionEnum.VIEW, PermissionEnum.EDIT, PermissionEnum.UPDATE, PermissionEnum.ASSIGN, PermissionEnum.APPROVE],
        "projects": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "reels": [PermissionEnum.VIEW],
        "announcements": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.PUBLISH],
        "cleaning": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "emergency": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "users": [PermissionEnum.VIEW],
        "wards": [PermissionEnum.VIEW],
        "departments": [PermissionEnum.VIEW],
        "feedback": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "analytics": [PermissionEnum.VIEW],
    },
    RoleEnum.ENGINEER: {
        "complaints": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "projects": [PermissionEnum.VIEW, PermissionEnum.EDIT, PermissionEnum.UPDATE],
        "reels": [PermissionEnum.VIEW],
        "announcements": [PermissionEnum.VIEW],
        "cleaning": [PermissionEnum.VIEW],
        "emergency": [PermissionEnum.VIEW],
        "wards": [PermissionEnum.VIEW],
        "departments": [PermissionEnum.VIEW],
        "feedback": [PermissionEnum.VIEW],
        "analytics": [PermissionEnum.VIEW],
    },
    RoleEnum.CONTRACTOR: {
        "complaints": [PermissionEnum.VIEW],
        "projects": [PermissionEnum.VIEW, PermissionEnum.UPDATE],
        "reels": [PermissionEnum.VIEW],
        "announcements": [PermissionEnum.VIEW],
        "cleaning": [PermissionEnum.VIEW],
        "emergency": [PermissionEnum.VIEW],
        "wards": [PermissionEnum.VIEW],
        "departments": [PermissionEnum.VIEW],
        "feedback": [PermissionEnum.VIEW],
        "analytics": [PermissionEnum.VIEW],
    },
    RoleEnum.CITIZEN: {
        "complaints": [PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT, PermissionEnum.UPDATE],
        "projects": [PermissionEnum.VIEW],
        "reels": [PermissionEnum.VIEW],
        "announcements": [PermissionEnum.VIEW],
        "cleaning": [PermissionEnum.VIEW],
        "emergency": [PermissionEnum.VIEW],
        "wards": [PermissionEnum.VIEW],
        "departments": [PermissionEnum.VIEW],
        "feedback": [PermissionEnum.VIEW, PermissionEnum.CREATE],
        "analytics": [PermissionEnum.VIEW],
    },
}


async def get_current_user(
    token_auth: HTTPAuthorizationCredentials = Security(security_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    """Dependency to retrieve and validate the authenticated user from JWT."""
    token = token_auth.credentials
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = decode_token(token, is_refresh=False)
        user_id: str = payload.get("sub")
        if user_id is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception

    stmt = select(User).where(User.id == user_id)
    result = await db.execute(stmt)
    user = result.scalars().first()

    if user is None:
        raise credentials_exception
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is deactivated",
        )
    return user


async def get_optional_user(
    token_auth: Optional[HTTPAuthorizationCredentials] = Security(optional_bearer),
    db: AsyncSession = Depends(get_db),
) -> Optional[User]:
    """For public endpoints that personalise for signed-in users.

    No Authorization header -> None (anonymous). A header that is present but
    invalid still raises 401, so clients can detect an expired session.
    """
    if token_auth is None:
        return None
    return await get_current_user(token_auth=token_auth, db=db)


async def get_current_active_user(
    current_user: User = Depends(get_current_user),
) -> User:
    """Dependency verifying user is active and valid."""
    if not current_user.is_active:
        raise HTTPException(status_code=400, detail="Inactive user")
    return current_user


def RequireRole(allowed_roles: List[RoleEnum]):
    """Enforce that the requesting user possesses one of the allowed roles."""
    async def role_checker(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Access Denied: Role '{current_user.role.value}' does not have access to this resource.",
            )
        return current_user
    return role_checker


def check_permission_allowed(role: RoleEnum, resource: str, action: PermissionEnum) -> bool:
    """Check if a given role has the specified permission on a resource."""
    role_perms = DEFAULT_ROLE_PERMISSIONS.get(role, {})
    resource_perms = role_perms.get(resource, [])
    return action in resource_perms


def RequirePermission(resource: str, action: PermissionEnum):
    """Enforce fine-grained RBAC permission check."""
    async def permission_checker(
        current_user: User = Depends(get_current_user),
        db: AsyncSession = Depends(get_db),
    ) -> User:
        # 1. Admin always has full access
        if current_user.role == RoleEnum.ADMIN:
            return current_user

        # 2. Check dynamic database override if present
        stmt = select(RolePermission).where(
            and_(
                RolePermission.role == current_user.role,
                RolePermission.resource == resource,
                RolePermission.permission == action,
            )
        )
        result = await db.execute(stmt)
        custom_perm = result.scalars().first()

        if custom_perm is not None:
            if not custom_perm.allowed:
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"Permission Denied: '{action.value}' on '{resource}' is disallowed for role '{current_user.role.value}'.",
                )
            return current_user

        # 3. Fallback to default matrix
        if not check_permission_allowed(current_user.role, resource, action):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Permission Denied: Role '{current_user.role.value}' cannot perform '{action.value}' on '{resource}'.",
            )
        return current_user

    return permission_checker
