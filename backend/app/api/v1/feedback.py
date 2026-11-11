from typing import List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status, Query, Response
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.pagination import Page, page_params, paginate
from app.core.database import get_db
from app.core.permissions import get_current_user, RequireRole
from app.models.user import User, RoleEnum
from app.models.municipal import CitizenFeedback
from app.schemas.municipal import (
    CitizenFeedbackCreate, CitizenFeedbackResponse, CitizenFeedbackOfficialResponse
)
from app.services.audit import audit_logger

router = APIRouter(prefix="/feedback", tags=["Feedback"])


def serialize_feedback(f: CitizenFeedback) -> CitizenFeedbackResponse:
    return CitizenFeedbackResponse(
        id=f.id,
        citizen_id=f.citizen_id,
        citizen_name=f.citizen.full_name if f.citizen else "Anonymous Citizen",
        ward_id=f.ward_id,
        ward_name=f.ward.name if f.ward else None,
        department_id=f.department_id,
        category=f.category,
        rating=f.rating,
        title=f.title,
        comment=f.comment,
        official_response=f.official_response,
        responded_by_name=f.responded_by_name,
        responded_at=f.responded_at,
        is_public=f.is_public,
        created_at=f.created_at,
    )


@router.get("", response_model=List[CitizenFeedbackResponse])
async def list_feedback(
    response: Response,
    ward_id: Optional[str] = None,
    category: Optional[str] = None,
    page: Page = Depends(page_params(default_limit=50, max_limit=100)),
    db: AsyncSession = Depends(get_db)
):
    stmt = (
        select(CitizenFeedback)
        .where(CitizenFeedback.is_public == True)
        .order_by(desc(CitizenFeedback.created_at), desc(CitizenFeedback.id))
    )
    if ward_id:
        stmt = stmt.where(CitizenFeedback.ward_id == ward_id)
    if category:
        stmt = stmt.where(CitizenFeedback.category == category)

    feedbacks = await paginate(db, stmt, page, response)
    return [serialize_feedback(f) for f in feedbacks]


@router.post("", response_model=CitizenFeedbackResponse, status_code=status.HTTP_201_CREATED)
async def submit_feedback(
    payload: CitizenFeedbackCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    new_feedback = CitizenFeedback(
        citizen_id=current_user.id,
        ward_id=payload.ward_id or current_user.ward_id,
        department_id=payload.department_id,
        complaint_id=payload.complaint_id,
        project_id=payload.project_id,
        category=payload.category,
        rating=payload.rating,
        title=payload.title.strip(),
        comment=payload.comment.strip(),
    )
    db.add(new_feedback)
    await db.commit()
    await db.refresh(new_feedback)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="CITIZEN_FEEDBACK_SUBMIT",
        module="feedback",
        record_id=new_feedback.id,
        new_state={"rating": new_feedback.rating, "title": new_feedback.title}
    )

    return serialize_feedback(new_feedback)


@router.post("/{feedback_id}/respond", response_model=CitizenFeedbackResponse)
async def respond_to_feedback(
    feedback_id: str,
    payload: CitizenFeedbackOfficialResponse,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK, RoleEnum.OFFICER])),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(CitizenFeedback).where(CitizenFeedback.id == feedback_id)
    result = await db.execute(stmt)
    feedback = result.scalars().first()
    if not feedback:
        raise HTTPException(status_code=404, detail="Feedback not found.")

    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id != feedback.ward_id:
        raise HTTPException(status_code=403, detail="Cannot respond to feedback outside assigned ward.")

    feedback.official_response = payload.official_response.strip()
    feedback.responded_by_id = current_user.id
    feedback.responded_by_name = f"{current_user.full_name} ({current_user.role.value})"
    feedback.responded_at = datetime.now(timezone.utc)

    await db.commit()
    await db.refresh(feedback)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="FEEDBACK_OFFICIAL_RESPONSE",
        module="feedback",
        record_id=feedback.id,
        new_state={"response": feedback.official_response}
    )

    return serialize_feedback(feedback)
