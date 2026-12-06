from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy import select, and_, or_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page, page_params, paginate
from app.core.database import get_db
from app.core.permissions import get_current_user, RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.models.municipal import (
    Announcement, AnnouncementPriorityEnum, AnnouncementStatusEnum
)
from app.schemas.municipal import AnnouncementCreate, AnnouncementResponse
from app.services.audit import audit_logger

router = APIRouter(prefix="/announcements", tags=["Announcements"])


def serialize_announcement(a: Announcement) -> AnnouncementResponse:
    return AnnouncementResponse(
        id=a.id,
        title=a.title,
        content=a.content,
        ward_id=a.ward_id,
        ward_name=a.ward.name if a.ward else None,
        ward_number=a.ward.ward_number if a.ward else None,
        department_id=a.department_id,
        department_name=a.department.name if a.department else None,
        author_id=a.author_id,
        author_name=a.author_name,
        priority=a.priority,
        status=a.status,
        publish_date=a.publish_date,
        expiry_date=a.expiry_date,
        attachment_url=a.attachment_url,
        is_pinned=a.is_pinned,
        created_at=a.created_at,
    )


@router.get("", response_model=List[AnnouncementResponse])
async def list_announcements(
    response: Response,
    ward_id: Optional[str] = None,
    department_id: Optional[str] = None,
    priority: Optional[AnnouncementPriorityEnum] = None,
    page: Page = Depends(page_params(default_limit=50, max_limit=100)),
    db: AsyncSession = Depends(get_db)
):
    """Public listing of published municipal announcements (citywide + ward-specific)."""
    stmt = select(Announcement).where(Announcement.status == AnnouncementStatusEnum.PUBLISHED)

    if ward_id:
        # Include citywide announcements (ward_id is NULL) as well as specific ward
        stmt = stmt.where(or_(Announcement.ward_id == ward_id, Announcement.ward_id.is_(None)))
    if department_id:
        stmt = stmt.where(Announcement.department_id == department_id)
    if priority:
        stmt = stmt.where(Announcement.priority == priority)

    stmt = stmt.order_by(desc(Announcement.is_pinned), desc(Announcement.publish_date), desc(Announcement.id))
    announcements = await paginate(db, stmt, page, response)
    return [serialize_announcement(a) for a in announcements]


@router.post("", response_model=AnnouncementResponse, status_code=status.HTTP_201_CREATED)
async def create_announcement(
    payload: AnnouncementCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER])),
    db: AsyncSession = Depends(get_db)
):
    if current_user.role == RoleEnum.NAGAR_SEVAK:
        if current_user.ward_id and payload.ward_id != current_user.ward_id:
            raise HTTPException(status_code=403, detail="Nagar Sevaks can only publish announcements for their assigned ward.")
        payload.ward_id = current_user.ward_id

    new_announcement = Announcement(
        title=payload.title.strip(),
        content=payload.content.strip(),
        ward_id=payload.ward_id,
        department_id=payload.department_id,
        author_id=current_user.id,
        author_name=current_user.full_name,
        priority=payload.priority,
        status=payload.status,
        publish_date=payload.publish_date or datetime.now(timezone.utc),
        expiry_date=payload.expiry_date,
        attachment_url=payload.attachment_url,
        is_pinned=payload.is_pinned,
    )
    db.add(new_announcement)
    await db.commit()
    await db.refresh(new_announcement)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="ANNOUNCEMENT_CREATE",
        module="announcements",
        record_id=new_announcement.id,
        new_state={"title": new_announcement.title, "priority": new_announcement.priority.value}
    )

    return serialize_announcement(new_announcement)


@router.delete("/{announcement_id}")
async def delete_announcement(
    announcement_id: str,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Announcement).where(Announcement.id == announcement_id)
    result = await db.execute(stmt)
    announcement = result.scalars().first()
    if not announcement:
        raise HTTPException(status_code=404, detail="Announcement not found.")

    if current_user.role == RoleEnum.NAGAR_SEVAK and announcement.ward_id != current_user.ward_id:
        raise HTTPException(status_code=403, detail="Cannot delete announcement from another ward.")

    await db.delete(announcement)
    await db.commit()

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="ANNOUNCEMENT_DELETE",
        module="announcements",
        record_id=announcement_id
    )

    return {"message": "Announcement deleted successfully."}
