from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Department
from app.schemas.ward import DepartmentCreate, DepartmentResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/departments", tags=["Departments"])


@router.get("", response_model=List[DepartmentResponse])
async def list_departments(db: AsyncSession = Depends(get_db)):
    """Public endpoint to list municipal departments (Sanitation, Roads, Water, etc.)"""
    stmt = select(Department).order_by(Department.name.asc())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("", response_model=DepartmentResponse, status_code=status.HTTP_201_CREATED)
async def create_department(
    payload: DepartmentCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Department).where(Department.code == payload.code.upper().strip())
    result = await db.execute(stmt)
    if result.scalars().first():
        raise HTTPException(status_code=409, detail=f"Department code '{payload.code}' already exists.")

    new_dept = Department(
        code=payload.code.upper().strip(),
        name=payload.name.strip(),
        description=payload.description,
        head_officer_name=payload.head_officer_name,
        contact_email=payload.contact_email,
        contact_phone=payload.contact_phone,
        sla_hours_default=payload.sla_hours_default,
    )
    db.add(new_dept)
    await db.commit()
    await db.refresh(new_dept)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="DEPARTMENT_CREATE",
        module="departments",
        record_id=new_dept.id,
        new_state=payload.model_dump()
    )

    return new_dept
