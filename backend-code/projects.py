import uuid
import json
from datetime import datetime, timezone
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, and_, or_, desc
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import get_current_user, RequireRole
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.models.project import (
    Project, ProjectMilestone, ProjectUpdate,
    ProjectStatusEnum, MilestoneStatusEnum
)
from app.models.municipal import Notification
from app.schemas.project import (
    ProjectCreate, ProjectUpdatePayload, ProjectResponse, ProjectDetailResponse,
    MilestoneCreate, MilestoneUpdate, MilestoneResponse,
    ProjectUpdateCreate, ProjectUpdateResponse
)
from app.services.audit import audit_logger

router = APIRouter(prefix="/projects", tags=["Projects"])


def serialize_project(p: Project) -> ProjectResponse:
    return ProjectResponse(
        id=p.id,
        code=p.code,
        title=p.title,
        description=p.description,
        ward_id=p.ward_id,
        ward_name=p.ward.name if p.ward else None,
        ward_number=p.ward.ward_number if p.ward else None,
        department_id=p.department_id,
        department_name=p.department.name if p.department else None,
        location_name=p.location_name,
        latitude=p.latitude,
        longitude=p.longitude,
        status=p.status,
        progress_pct=p.progress_pct,
        budget_inr=p.budget_inr,
        spent_inr=p.spent_inr,
        nagar_sevak_id=p.nagar_sevak_id,
        nagar_sevak_name=p.nagar_sevak.full_name if p.nagar_sevak else None,
        engineer_id=p.engineer_id,
        engineer_name=p.engineer.full_name if p.engineer else None,
        contractor_id=p.contractor_id,
        contractor_name=p.contractor.full_name if p.contractor else None,
        start_date=p.start_date,
        expected_completion=p.expected_completion,
        actual_completion=p.actual_completion,
        cover_image_url=p.cover_image_url,
        created_at=p.created_at,
        updated_at=p.updated_at,
    )


def serialize_project_detail(p: Project) -> ProjectDetailResponse:
    base = serialize_project(p)
    milestones = [
        MilestoneResponse(
            id=m.id,
            project_id=m.project_id,
            title=m.title,
            description=m.description,
            due_date=m.due_date,
            completion_date=m.completion_date,
            status=m.status,
            weightage_pct=m.weightage_pct,
            order_index=m.order_index,
        ) for m in (p.milestones or [])
    ]
    updates = [
        ProjectUpdateResponse(
            id=u.id,
            project_id=u.project_id,
            author_id=u.author_id,
            author_name=u.author_name,
            author_role=u.author_role,
            title=u.title,
            summary=u.summary,
            progress_pct_reported=u.progress_pct_reported,
            evidence_media_urls=u.evidence_media_urls,
            created_at=u.created_at,
        ) for u in (p.updates or [])
    ]
    return ProjectDetailResponse(
        **base.model_dump(),
        milestones=milestones,
        updates=updates,
    )


@router.get("", response_model=List[ProjectResponse])
async def list_projects(
    ward_id: Optional[str] = None,
    department_id: Optional[str] = None,
    status_filter: Optional[ProjectStatusEnum] = None,
    scope: Optional[str] = None,  # 'my' or 'all'
    search: Optional[str] = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: Optional[User] = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Project).order_by(desc(Project.created_at))

    # Scope filtering when user is logged in
    if current_user:
        if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id:
            stmt = stmt.where(Project.ward_id == current_user.ward_id)
        elif current_user.role == RoleEnum.ENGINEER:
            stmt = stmt.where(Project.engineer_id == current_user.id)
        elif current_user.role == RoleEnum.CONTRACTOR:
            stmt = stmt.where(Project.contractor_id == current_user.id)

    # GAP 5 FIX: ward_id/department_id query filters only allowed for ADMIN to prevent non-admin scope bypass
    if ward_id and current_user and current_user.role == RoleEnum.ADMIN:
        stmt = stmt.where(Project.ward_id == ward_id)
    if department_id and current_user and current_user.role == RoleEnum.ADMIN:
        stmt = stmt.where(Project.department_id == department_id)
    if status_filter:
        stmt = stmt.where(Project.status == status_filter)

    if search:
        search_term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Project.title.ilike(search_term),
                Project.code.ilike(search_term),
                Project.description.ilike(search_term),
                Project.location_name.ilike(search_term)
            )
        )

    stmt = stmt.offset(offset).limit(limit)
    result = await db.execute(stmt)
    projects = result.scalars().all()
    return [serialize_project(p) for p in projects]


@router.get("/public", response_model=List[ProjectResponse])
async def list_public_projects(
    ward_id: Optional[str] = None,
    search: Optional[str] = None,
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db)
):
    """Public development projects listing."""
    stmt = select(Project).order_by(desc(Project.created_at))
    if ward_id:
        stmt = stmt.where(Project.ward_id == ward_id)
    if search:
        search_term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Project.title.ilike(search_term),
                Project.code.ilike(search_term),
                Project.location_name.ilike(search_term)
            )
        )
    stmt = stmt.limit(limit)
    result = await db.execute(stmt)
    return [serialize_project(p) for p in result.scalars().all()]


@router.get("/{project_id}", response_model=ProjectDetailResponse)
async def get_project_detail(
    project_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Authenticated project detail view. Citizens and all roles with account can view."""
    stmt = select(Project).where(Project.id == project_id)
    result = await db.execute(stmt)
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")
    return serialize_project_detail(project)


@router.post("", response_model=ProjectDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_project(
    payload: ProjectCreate,
    current_user: User = Depends(RequireRole([RoleEnum.ADMIN, RoleEnum.NAGAR_SEVAK])),
    db: AsyncSession = Depends(get_db)
):
    # Nagar Sevak can only create projects in their assigned ward
    if current_user.role == RoleEnum.NAGAR_SEVAK:
        if current_user.ward_id and payload.ward_id != current_user.ward_id:
            raise HTTPException(status_code=403, detail="Cannot create projects outside your assigned ward.")
        payload.nagar_sevak_id = current_user.id

    stmt = select(Project).where(Project.code == payload.code.upper().strip())
    result = await db.execute(stmt)
    if result.scalars().first():
        raise HTTPException(status_code=409, detail=f"Project code '{payload.code}' already exists.")

    new_project = Project(
        code=payload.code.upper().strip(),
        title=payload.title.strip(),
        description=payload.description.strip(),
        ward_id=payload.ward_id,
        department_id=payload.department_id,
        location_name=payload.location_name.strip(),
        latitude=payload.latitude,
        longitude=payload.longitude,
        budget_inr=payload.budget_inr,
        status=payload.status,
        start_date=payload.start_date,
        expected_completion=payload.expected_completion,
        nagar_sevak_id=payload.nagar_sevak_id,
        engineer_id=payload.engineer_id,
        contractor_id=payload.contractor_id,
        cover_image_url=payload.cover_image_url,
    )
    db.add(new_project)
    await db.flush()

    # Add milestones if provided
    if payload.milestones:
        for idx, m in enumerate(payload.milestones):
            milestone = ProjectMilestone(
                project_id=new_project.id,
                title=m.title,
                description=m.description,
                due_date=m.due_date,
                weightage_pct=m.weightage_pct,
                order_index=m.order_index or idx,
            )
            db.add(milestone)

    await db.commit()
    await db.refresh(new_project)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="PROJECT_CREATE",
        module="projects",
        record_id=new_project.id,
        new_state={"code": new_project.code, "title": new_project.title, "budget": new_project.budget_inr}
    )

    return serialize_project_detail(new_project)


@router.patch("/{project_id}", response_model=ProjectDetailResponse)
async def update_project(
    project_id: str,
    payload: ProjectUpdatePayload,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Project).where(Project.id == project_id)
    result = await db.execute(stmt)
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    # Scope validation
    if current_user.role == RoleEnum.CITIZEN:
        raise HTTPException(status_code=403, detail="Citizens cannot modify project records.")
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id and project.ward_id != current_user.ward_id:
        raise HTTPException(status_code=403, detail="Cannot edit project from another ward.")
    if current_user.role == RoleEnum.ENGINEER and project.engineer_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not assigned to this project.")
    if current_user.role == RoleEnum.CONTRACTOR and project.contractor_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not assigned as contractor for this project.")

    old_state = {"progress": project.progress_pct, "status": project.status.value, "spent": project.spent_inr}

    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(project, field, val)

    project.updated_at = datetime.now(timezone.utc)
    await db.commit()
    await db.refresh(project)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="PROJECT_UPDATE",
        module="projects",
        record_id=project.id,
        previous_state=old_state,
        new_state=payload.model_dump(exclude_unset=True)
    )

    return serialize_project_detail(project)


@router.post("/{project_id}/updates", response_model=ProjectUpdateResponse)
async def add_project_update(
    project_id: str,
    payload: ProjectUpdateCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Project).where(Project.id == project_id)
    result = await db.execute(stmt)
    project = result.scalars().first()
    if not project:
        raise HTTPException(status_code=404, detail="Project not found.")

    # GAP 3 FIX: Only assigned stakeholders or admin can post project updates
    if current_user.role == RoleEnum.CITIZEN:
        raise HTTPException(status_code=403, detail="Citizens cannot post project updates.")
    if current_user.role == RoleEnum.ENGINEER and project.engineer_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not the assigned engineer for this project.")
    if current_user.role == RoleEnum.CONTRACTOR and project.contractor_id != current_user.id:
        raise HTTPException(status_code=403, detail="You are not the assigned contractor for this project.")
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id and project.ward_id != current_user.ward_id:
        raise HTTPException(status_code=403, detail="Cannot post updates for a project outside your ward.")

    new_update = ProjectUpdate(
        project_id=project.id,
        author_id=current_user.id,
        author_name=current_user.full_name,
        author_role=current_user.role.value,
        title=payload.title.strip(),
        summary=payload.summary.strip(),
        progress_pct_reported=payload.progress_pct_reported,
        evidence_media_urls=payload.evidence_media_urls,
    )
    db.add(new_update)

    if payload.progress_pct_reported is not None:
        project.progress_pct = payload.progress_pct_reported
        project.updated_at = datetime.now(timezone.utc)

    # Notify project stakeholders
    stakeholder_ids = set()
    if project.nagar_sevak_id:
        stakeholder_ids.add(project.nagar_sevak_id)
    elif project.ward_id:
        ns_res = await db.execute(
            select(User.id).where(and_(User.role == RoleEnum.NAGAR_SEVAK, User.ward_id == project.ward_id))
        )
        for uid in ns_res.scalars().all():
            stakeholder_ids.add(uid)
    if project.engineer_id:
        stakeholder_ids.add(project.engineer_id)
    if project.contractor_id:
        stakeholder_ids.add(project.contractor_id)

    for uid in stakeholder_ids:
        if uid != current_user.id:
            db.add(Notification(
                user_id=uid,
                title=f"Project Progress Update: {project.code}",
                message=f"'{payload.title}' logged by {current_user.full_name} ({current_user.role.value}). Progress: {project.progress_pct}%.",
                type="PROJECT_UPDATE",
                link_url=f"/projects/{project.id}",
            ))

    await db.commit()
    await db.refresh(new_update)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="PROJECT_PROGRESS_UPDATE",
        module="projects",
        record_id=project.id,
        new_state={"update_title": payload.title, "progress_pct": payload.progress_pct_reported}
    )

    return ProjectUpdateResponse(
        id=new_update.id,
        project_id=new_update.project_id,
        author_id=new_update.author_id,
        author_name=new_update.author_name,
        author_role=new_update.author_role,
        title=new_update.title,
        summary=new_update.summary,
        progress_pct_reported=new_update.progress_pct_reported,
        evidence_media_urls=new_update.evidence_media_urls,
        created_at=new_update.created_at,
    )
