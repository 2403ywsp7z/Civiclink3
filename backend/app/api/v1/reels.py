from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, and_, or_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import get_current_user, RequireRole, get_optional_user
from app.models.user import User, RoleEnum
from app.models.ward import Ward
from app.models.project import Project
from app.models.reel import DevelopmentReel, ReelLike, ReelComment, ReelSave, ReelStatusEnum
from app.schemas.reel import (
    ReelCreate, ReelUpdate, ReelCommentCreate, ReelCommentResponse, ReelResponse
)
from app.services.audit import audit_logger
from app.services.storage import storage_service

router = APIRouter(prefix="/reels", tags=["Development Reels"])


def serialize_reel(r: DevelopmentReel, user_id: Optional[str] = None) -> ReelResponse:
    is_liked = False
    is_saved = False
    if user_id and r.likes:
        is_liked = any(l.user_id == user_id for l in r.likes)

    return ReelResponse(
        id=r.id,
        title=r.title,
        description=r.description,
        video_url=r.video_url,
        thumbnail_url=r.thumbnail_url,
        duration_seconds=r.duration_seconds,
        ward_id=r.ward_id,
        ward_name=r.ward.name if r.ward else None,
        ward_number=r.ward.ward_number if r.ward else None,
        project_id=r.project_id,
        project_title=r.project.title if r.project else None,
        author_id=r.author_id,
        author_name=r.author.full_name if r.author else None,
        author_role=r.author.role.value if r.author else None,
        is_official_verified=r.is_official_verified,
        is_published=r.is_published,
        category=r.category,
        status=r.status,
        views_count=r.views_count,
        likes_count=r.likes_count,
        comments_count=r.comments_count,
        shares_count=r.shares_count,
        is_liked_by_me=is_liked,
        is_saved_by_me=is_saved,
        created_at=r.created_at,
    )


@router.get("", response_model=List[ReelResponse])
async def list_reels(
    ward_id: Optional[str] = None,
    project_id: Optional[str] = None,
    status: Optional[str] = Query(None, regex="^(pending|approved|rejected)$"),
    sort_by: str = Query("latest", regex="^(latest|trending|views)$"),
    limit: int = Query(30, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: AsyncSession = Depends(get_db),
    current_user: Optional[User] = Depends(get_optional_user),
):
    # Public: anonymous visitors and non-admins see published reels only;
    # admins see every reel (including pending/rejected).
    if current_user and current_user.role == RoleEnum.ADMIN:
        stmt = select(DevelopmentReel)
    else:
        stmt = select(DevelopmentReel).where(DevelopmentReel.is_published == True)

    if ward_id:
        stmt = stmt.where(DevelopmentReel.ward_id == ward_id)
    if project_id:
        stmt = stmt.where(DevelopmentReel.project_id == project_id)
    if status:
        stmt = stmt.where(DevelopmentReel.status == status)

    if sort_by == "trending":
        stmt = stmt.order_by(desc(DevelopmentReel.likes_count + DevelopmentReel.views_count))
    elif sort_by == "views":
        stmt = stmt.order_by(desc(DevelopmentReel.views_count))
    else:
        stmt = stmt.order_by(desc(DevelopmentReel.created_at))

    stmt = stmt.offset(offset).limit(limit)
    result = await db.execute(stmt)
    reels = result.scalars().all()
    return [serialize_reel(r, current_user.id if current_user else None) for r in reels]
    stmt = select(DevelopmentReel).where(DevelopmentReel.is_published == True)

    if ward_id:
        stmt = stmt.where(DevelopmentReel.ward_id == ward_id)
    if project_id:
        stmt = stmt.where(DevelopmentReel.project_id == project_id)

    if sort_by == "trending":
        stmt = stmt.order_by(desc(DevelopmentReel.likes_count + DevelopmentReel.views_count))
    elif sort_by == "views":
        stmt = stmt.order_by(desc(DevelopmentReel.views_count))
    else:
        stmt = stmt.order_by(desc(DevelopmentReel.created_at))

    stmt = stmt.offset(offset).limit(limit)
    result = await db.execute(stmt)
    reels = result.scalars().all()
    return [serialize_reel(r) for r in reels]


@router.post("", response_model=ReelResponse, status_code=status.HTTP_201_CREATED)
async def create_reel(
    payload: ReelCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER, RoleEnum.CITIZEN, RoleEnum.CONTRACTOR])),
    db: AsyncSession = Depends(get_db)
):
    # Role‑specific constraints
    # Citizens can upload any ward/project but must stay pending
    # Nagar Sevak can only upload for their own ward (already checked)
    # Contractor can only upload for projects they are assigned to (placeholder logic)
    if current_user.role == RoleEnum.CITIZEN:
        # Citizens cannot publish directly; force pending status
        payload.is_published = False
    if current_user.role == RoleEnum.CONTRACTOR:
        project = None
        if payload.project_id:
            project = (await db.execute(select(Project).where(Project.id == payload.project_id))).scalars().first()
        if not project or project.contractor_id != current_user.id:
            raise HTTPException(status_code=403, detail="Contractors may only upload reels for their assigned projects.")
        payload.is_published = False
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id and payload.ward_id != current_user.ward_id:
        raise HTTPException(status_code=403, detail="Nagar Sevaks may only upload reels for their own ward.")
    # Only an administrator can mark a reel as officially verified.
    if current_user.role != RoleEnum.ADMIN:
        payload.is_official_verified = False

    # Media must be a real file uploaded through CivicLink storage (no external/stock URLs).
    if await storage_service.stored_sha256(payload.video_url) is None:
        raise HTTPException(status_code=422, detail="Upload the reel video file first; external video URLs are not accepted.")
    if payload.thumbnail_url and await storage_service.stored_sha256(payload.thumbnail_url) is None:
        raise HTTPException(status_code=422, detail="Upload the thumbnail image first; external image URLs are not accepted.")

    # Prevent duplicate video URLs (external links)
    dup_stmt = select(DevelopmentReel).where(DevelopmentReel.video_url == payload.video_url)
    dup_res = await db.execute(dup_stmt)
    if dup_res.scalars().first():
        raise HTTPException(status_code=409, detail="A reel with the same video URL already exists.")

    new_reel = DevelopmentReel(
        title=payload.title.strip(),
        description=payload.description,
        video_url=payload.video_url,
        thumbnail_url=payload.thumbnail_url,
        duration_seconds=payload.duration_seconds,
        ward_id=payload.ward_id,
        project_id=payload.project_id,
        category=payload.category,
        status=ReelStatusEnum.PENDING,
        author_id=current_user.id,
        is_official_verified=payload.is_official_verified,
        is_published=payload.is_published,
    )
    db.add(new_reel)
    await db.commit()
    await db.refresh(new_reel)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="REEL_CREATE",
        module="reels",
        record_id=new_reel.id,
        new_state={"title": new_reel.title, "ward_id": new_reel.ward_id, "status": new_reel.status},
    )

    return serialize_reel(new_reel, current_user.id)




@router.patch("/{reel_id}/moderate", response_model=ReelResponse)
async def moderate_reel(
    reel_id: str,
    status: str = Query(..., regex="^(approved|rejected)$"),
    publish: Optional[bool] = None,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN])),
    db: AsyncSession = Depends(get_db),
):
    # Fetch reel
    stmt = select(DevelopmentReel).where(DevelopmentReel.id == reel_id)
    result = await db.execute(stmt)
    reel = result.scalars().first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    # Update status and optional publish flag
    if status == "approved":
        reel.status = ReelStatusEnum.APPROVED
    else:
        reel.status = ReelStatusEnum.REJECTED
    if publish is not None:
        reel.is_published = publish

    await db.commit()
    await db.refresh(reel)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="REEL_MODERATE",
        module="reels",
        record_id=reel.id,
        new_state={"status": reel.status, "is_published": reel.is_published},
    )

    return serialize_reel(reel, current_user.id)

@router.post("/{reel_id}/view")
async def register_reel_view(reel_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(DevelopmentReel).where(DevelopmentReel.id == reel_id)
    result = await db.execute(stmt)
    reel = result.scalars().first()
    # Only published reels are publicly viewable, so only they count views.
    if not reel or not reel.is_published:
        raise HTTPException(status_code=404, detail="Reel not found.")

    reel.views_count += 1
    await db.commit()
    return {"views_count": reel.views_count}


@router.post("/{reel_id}/like")
async def toggle_like_reel(
    reel_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(DevelopmentReel).where(DevelopmentReel.id == reel_id)
    result = await db.execute(stmt)
    reel = result.scalars().first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    like_stmt = select(ReelLike).where(
        and_(ReelLike.reel_id == reel_id, ReelLike.user_id == current_user.id)
    )
    like_res = await db.execute(like_stmt)
    existing_like = like_res.scalars().first()

    if existing_like:
        await db.delete(existing_like)
        reel.likes_count = max(0, reel.likes_count - 1)
        is_liked = False
    else:
        new_like = ReelLike(reel_id=reel_id, user_id=current_user.id)
        db.add(new_like)
        reel.likes_count += 1
        is_liked = True

    await db.commit()
    return {"likes_count": reel.likes_count, "is_liked": is_liked}


@router.get("/{reel_id}/comments", response_model=List[ReelCommentResponse])
async def get_reel_comments(reel_id: str, db: AsyncSession = Depends(get_db)):
    stmt = select(ReelComment).where(ReelComment.reel_id == reel_id).order_by(ReelComment.created_at.asc())
    result = await db.execute(stmt)
    return result.scalars().all()


@router.post("/{reel_id}/comments", response_model=ReelCommentResponse)
async def add_reel_comment(
    reel_id: str,
    payload: ReelCommentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(DevelopmentReel).where(DevelopmentReel.id == reel_id)
    result = await db.execute(stmt)
    reel = result.scalars().first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    new_comment = ReelComment(
        reel_id=reel.id,
        user_id=current_user.id,
        user_name=current_user.full_name,
        comment=payload.comment.strip(),
    )
    db.add(new_comment)
    reel.comments_count += 1

    await db.commit()
    await db.refresh(new_comment)

    return new_comment


@router.delete("/{reel_id}")
async def delete_reel(
    reel_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(DevelopmentReel).where(DevelopmentReel.id == reel_id)
    result = await db.execute(stmt)
    reel = result.scalars().first()
    if not reel:
        raise HTTPException(status_code=404, detail="Reel not found.")

    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id != reel.ward_id:
        raise HTTPException(status_code=403, detail="Cannot delete reels of other wards.")
    elif current_user.role != RoleEnum.ADMIN and reel.author_id != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied.")

    await db.delete(reel)
    await db.commit()

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="REEL_DELETE",
        module="reels",
        record_id=reel_id
    )

    return {"message": "Reel deleted successfully."}
