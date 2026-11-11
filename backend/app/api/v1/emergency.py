from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page, page_params, paginate
from app.core.database import get_db
from app.core.permissions import RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward
from app.models.municipal import EmergencyService, EmergencyStatusEnum
from app.schemas.municipal import EmergencyServiceCreate, EmergencyServiceResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/emergency", tags=["Emergency Services"])


def serialize_emergency(e: EmergencyService) -> EmergencyServiceResponse:
    return EmergencyServiceResponse(
        id=e.id,
        category=e.category,
        name=e.name,
        helpline_number=e.helpline_number,
        alternate_number=e.alternate_number,
        address=e.address,
        ward_id=e.ward_id,
        ward_name=e.ward.name if e.ward else None,
        latitude=e.latitude,
        longitude=e.longitude,
        availability_status=e.availability_status,
        is_live_connected=e.is_live_connected,
        average_response_mins=e.average_response_mins,
        operational_hours=e.operational_hours,
        notes=e.notes,
        updated_at=e.updated_at,
    )


@router.get("", response_model=List[EmergencyServiceResponse])
async def list_emergency_services(
    response: Response,
    category: Optional[str] = None,
    ward_id: Optional[str] = None,
    page: Page = Depends(page_params(default_limit=200, max_limit=200)),
    db: AsyncSession = Depends(get_db)
):
    """Public verified emergency contacts and live readiness indicators."""
    stmt = select(EmergencyService).order_by(EmergencyService.category.asc(), EmergencyService.id.asc())
    if category:
        stmt = stmt.where(EmergencyService.category.ilike(f"%{category}%"))
    if ward_id:
        stmt = stmt.where(EmergencyService.ward_id == ward_id)

    services = await paginate(db, stmt, page, response)
    return [serialize_emergency(s) for s in services]


@router.post("", response_model=EmergencyServiceResponse, status_code=status.HTTP_201_CREATED)
async def create_emergency_service(
    payload: EmergencyServiceCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    new_service = EmergencyService(**payload.model_dump())
    db.add(new_service)
    await db.commit()
    await db.refresh(new_service)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="EMERGENCY_SERVICE_CREATE",
        module="emergency",
        record_id=new_service.id,
        new_state=payload.model_dump()
    )

    return serialize_emergency(new_service)
