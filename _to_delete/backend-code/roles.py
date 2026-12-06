from typing import List, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import (
    RequireRole, DEFAULT_ROLE_PERMISSIONS
)
from app.models.user import User, RoleEnum, PermissionEnum, ScopeEnum, RolePermission
from app.schemas.municipal import RolePermissionMatrixUpdate, RolePermissionRule
from app.services.audit import audit_logger

router = APIRouter(prefix="/roles", tags=["Roles & Permissions"])


@router.get("/matrix")
async def get_role_permission_matrix(
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    """Retrieve full matrix with default rules and dynamic database overrides."""
    stmt = select(RolePermission)
    result = await db.execute(stmt)
    db_overrides = result.scalars().all()
    
    override_map = {
        (o.role, o.resource, o.permission): o.allowed for o in db_overrides
    }

    resources = [
        "complaints", "projects", "reels", "announcements",
        "cleaning", "emergency", "users", "roles", "wards",
        "departments", "audit_logs", "feedback", "analytics"
    ]
    actions = [
        PermissionEnum.VIEW, PermissionEnum.CREATE, PermissionEnum.EDIT,
        PermissionEnum.DELETE, PermissionEnum.UPDATE, PermissionEnum.ASSIGN,
        PermissionEnum.APPROVE, PermissionEnum.PUBLISH, PermissionEnum.MANAGE
    ]

    matrix: Dict[str, Any] = {}

    for role in RoleEnum:
        matrix[role.value] = {}
        default_perms = DEFAULT_ROLE_PERMISSIONS.get(role, {})
        for res in resources:
            matrix[role.value][res] = {}
            res_defaults = default_perms.get(res, [])
            for act in actions:
                key = (role, res, act)
                if key in override_map:
                    matrix[role.value][res][act.value] = override_map[key]
                else:
                    matrix[role.value][res][act.value] = act in res_defaults

    return {
        "roles": [r.value for r in RoleEnum],
        "resources": resources,
        "actions": [a.value for a in actions],
        "matrix": matrix
    }


@router.post("/matrix")
async def update_role_permission_matrix(
    payload: RolePermissionMatrixUpdate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    """Update custom RBAC permission rules."""
    for rule in payload.rules:
        stmt = select(RolePermission).where(
            and_(
                RolePermission.role == rule.role,
                RolePermission.resource == rule.resource,
                RolePermission.permission == rule.permission
            )
        )
        result = await db.execute(stmt)
        existing = result.scalars().first()

        if existing:
            existing.allowed = rule.allowed
            existing.scope = rule.scope
        else:
            new_rule = RolePermission(
                role=rule.role,
                resource=rule.resource,
                permission=rule.permission,
                scope=rule.scope,
                allowed=rule.allowed
            )
            db.add(new_rule)

    await db.commit()

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="UPDATE_ROLE_PERMISSION_MATRIX",
        module="roles",
        new_state={"rules_count": len(payload.rules)}
    )

    return {"message": "Role permission matrix updated successfully."}
