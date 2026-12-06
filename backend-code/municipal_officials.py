from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page, page_params, paginate
from app.core.database import get_db
from app.core.permissions import RequireRole
from app.models.user import User, RoleEnum
from app.models.municipal import MunicipalOfficial
from app.schemas.municipal import MunicipalOfficialCreate, MunicipalOfficialResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/municipal-officials", tags=["Municipal Directory"])


@router.get("", response_model=List[MunicipalOfficialResponse])
async def list_officials(
    response: Response,
    ward_id: Optional[str] = None,
    designation: Optional[str] = None,
    is_elected: Optional[bool] = None,
    page: Page = Depends(page_params(default_limit=200, max_limit=200)),
    db: AsyncSession = Depends(get_db)
):
    """Transparent public directory of municipal leaders, Nagar Sevaks, and department heads."""
    stmt = select(MunicipalOfficial).order_by(
        MunicipalOfficial.is_elected.desc(), MunicipalOfficial.name.asc(), MunicipalOfficial.id.asc()
    )
    if ward_id:
        stmt = stmt.where(MunicipalOfficial.ward_id == ward_id)
    if designation:
        stmt = stmt.where(MunicipalOfficial.designation.ilike(f"%{designation}%"))
    if is_elected is not None:
        stmt = stmt.where(MunicipalOfficial.is_elected == is_elected)

    return await paginate(db, stmt, page, response)


@router.post("", response_model=MunicipalOfficialResponse, status_code=status.HTTP_201_CREATED)
async def create_official(
    payload: MunicipalOfficialCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    new_official = MunicipalOfficial(**payload.model_dump())
    db.add(new_official)
    await db.commit()
    await db.refresh(new_official)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="MUNICIPAL_OFFICIAL_CREATE",
        module="municipal_officials",
        record_id=new_official.id,
        new_state={"name": new_official.name, "designation": new_official.designation}
    )

    return new_official
