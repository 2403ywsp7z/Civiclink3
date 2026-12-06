from typing import List, Optional
from datetime import date
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page, page_params, paginate
from app.core.database import get_db
from app.core.permissions import RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward
from app.models.municipal import CleaningSchedule
from app.schemas.municipal import CleaningScheduleCreate, CleaningScheduleResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/cleaning", tags=["Cleaning Schedules"])


def serialize_cleaning(c: CleaningSchedule) -> CleaningScheduleResponse:
    return CleaningScheduleResponse(
        id=c.id,
        ward_id=c.ward_id,
        ward_name=c.ward.name if c.ward else None,
        ward_number=c.ward.ward_number if c.ward else None,
        area_name=c.area_name,
        route_details=c.route_details,
        service_type=c.service_type,
        schedule_date=c.schedule_date,
        start_time=c.start_time,
        end_time=c.end_time,
        assigned_team=c.assigned_team,
        supervisor_name=c.supervisor_name,
        supervisor_contact=c.supervisor_contact,
        status=c.status,
        created_at=c.created_at,
    )


@router.get("", response_model=List[CleaningScheduleResponse])
async def list_cleaning_schedules(
    response: Response,
    ward_id: Optional[str] = None,
    schedule_date: Optional[date] = None,
    page: Page = Depends(page_params(default_limit=50, max_limit=100)),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(CleaningSchedule).order_by(CleaningSchedule.schedule_date.asc(), CleaningSchedule.id.asc())
    if ward_id:
        stmt = stmt.where(CleaningSchedule.ward_id == ward_id)
    if schedule_date:
        stmt = stmt.where(CleaningSchedule.schedule_date == schedule_date)

    schedules = await paginate(db, stmt, page, response)
    return [serialize_cleaning(s) for s in schedules]


@router.post("", response_model=CleaningScheduleResponse, status_code=status.HTTP_201_CREATED)
async def create_cleaning_schedule(
    payload: CleaningScheduleCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER])),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id:
        if payload.ward_id != current_user.ward_id:
            raise HTTPException(status_code=403, detail="Cannot schedule cleaning outside your assigned ward.")

    new_sched = CleaningSchedule(
        ward_id=payload.ward_id,
        area_name=payload.area_name.strip(),
        route_details=payload.route_details,
        service_type=payload.service_type,
        schedule_date=payload.schedule_date,
        start_time=payload.start_time,
        end_time=payload.end_time,
        assigned_team=payload.assigned_team,
        supervisor_name=payload.supervisor_name,
        supervisor_contact=payload.supervisor_contact,
        status=payload.status,
    )
    db.add(new_sched)
    await db.commit()
    await db.refresh(new_sched)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="CLEANING_SCHEDULE_CREATE",
        module="cleaning",
        record_id=new_sched.id,
        new_state={"ward_id": new_sched.ward_id, "area": new_sched.area_name, "date": str(new_sched.schedule_date)}
    )

    return serialize_cleaning(new_sched)


@router.patch("/{schedule_id}/status")
async def update_cleaning_status(
    schedule_id: str,
    status_val: str = Query(..., regex="^(SCHEDULED|IN_PROGRESS|COMPLETED|DELAYED)$"),
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(CleaningSchedule).where(CleaningSchedule.id == schedule_id)
    result = await db.execute(stmt)
    sched = result.scalars().first()
    if not sched:
        raise HTTPException(status_code=404, detail="Schedule not found.")

    if current_user.role == RoleEnum.NAGAR_SEVAK and sched.ward_id != current_user.ward_id:
        raise HTTPException(status_code=403, detail="Cannot update cleaning schedule of another ward.")

    sched.status = status_val
    await db.commit()

    return {"message": "Status updated", "status": status_val}
