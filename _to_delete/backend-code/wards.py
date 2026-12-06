import json
from typing import Any, Dict, List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward
from app.schemas.ward import WardCreate, WardUpdate, WardResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/wards", tags=["Wards"])


def serialize_ward(w: Ward) -> WardResponse:
    data = {name: getattr(w, name) for name in WardResponse.model_fields if hasattr(w, name)}
    data["has_boundary"] = bool(w.boundary_geojson)
    return WardResponse(**data)


@router.get("", response_model=List[WardResponse])
async def list_wards(db: AsyncSession = Depends(get_db)):
    """Public endpoint to list all municipal wards (without boundary polygons)."""
    stmt = select(Ward).order_by(Ward.ward_number.asc())
    result = await db.execute(stmt)
    return [serialize_ward(w) for w in result.scalars().all()]


@router.get("/geojson")
async def ward_boundaries_geojson(db: AsyncSession = Depends(get_db)) -> Dict[str, Any]:
    """Public GeoJSON FeatureCollection of every ward that has an imported boundary."""
    result = await db.execute(
        select(Ward).where(Ward.boundary_geojson.is_not(None)).order_by(Ward.ward_number.asc())
    )
    features = []
    for w in result.scalars().all():
        try:
            geometry = json.loads(w.boundary_geojson)
        except (TypeError, ValueError):
            continue  # corrupt geometry is skipped rather than guessed
        features.append({
            "type": "Feature",
            "id": w.id,
            "geometry": geometry,
            "properties": {
                "ward_id": w.id,
                "ward_number": w.ward_number,
                "name": w.name,
                "population": w.population,
                "lgd_ward_code": w.lgd_ward_code,
                "verification_status": w.verification_status,
            },
        })
    return {"type": "FeatureCollection", "features": features}


@router.get("/{ward_id}", response_model=WardResponse)
async def get_ward(ward_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(Ward).where(Ward.id == ward_id)
    result = await db.execute(stmt)
    ward = result.scalars().first()
    if not ward:
        raise HTTPException(status_code=404, detail="Ward not found.")
    return serialize_ward(ward)


@router.post("", response_model=WardResponse, status_code=status.HTTP_201_CREATED)
async def create_ward(
    payload: WardCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Ward).where(Ward.ward_number == payload.ward_number)
    result = await db.execute(stmt)
    if result.scalars().first():
        raise HTTPException(status_code=409, detail=f"Ward #{payload.ward_number} already exists.")

    new_ward = Ward(**payload.model_dump())
    db.add(new_ward)
    await db.commit()
    await db.refresh(new_ward)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="WARD_CREATE",
        module="wards",
        record_id=new_ward.id,
        new_state=payload.model_dump()
    )

    return serialize_ward(new_ward)


@router.patch("/{ward_id}", response_model=WardResponse)
async def update_ward(
    ward_id: str,
    payload: WardUpdate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Ward).where(Ward.id == ward_id)
    result = await db.execute(stmt)
    ward = result.scalars().first()
    if not ward:
        raise HTTPException(status_code=404, detail="Ward not found.")

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(ward, field, val)

    ward.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(ward)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="WARD_UPDATE",
        module="wards",
        record_id=ward.id,
        new_state=payload.model_dump(exclude_unset=True)
    )

    return serialize_ward(ward)
