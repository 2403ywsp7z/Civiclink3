from typing import Optional, List
from datetime import datetime, date
from pydantic import BaseModel, Field
from app.models.project import ProjectStatusEnum, MilestoneStatusEnum


class MilestoneCreate(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    weightage_pct: float = 25.0
    order_index: int = 0


class MilestoneUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[date] = None
    completion_date: Optional[date] = None
    status: Optional[MilestoneStatusEnum] = None
    weightage_pct: Optional[float] = None
    order_index: Optional[int] = None


class MilestoneResponse(BaseModel):
    id: str
    project_id: str
    title: str
    description: Optional[str] = None
    due_date: Optional[date] = None
    completion_date: Optional[date] = None
    status: MilestoneStatusEnum
    weightage_pct: float
    order_index: int

    class Config:
        from_attributes = True


class ProjectUpdateCreate(BaseModel):
    title: str
    summary: str
    progress_pct_reported: Optional[float] = None
    evidence_media_urls: Optional[str] = None


class ProjectUpdateResponse(BaseModel):
    id: str
    project_id: str
    author_id: Optional[str] = None
    author_name: str
    author_role: str
    title: str
    summary: str
    progress_pct_reported: Optional[float] = None
    evidence_media_urls: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ProjectCreate(BaseModel):
    code: str
    title: str
    description: str
    ward_id: str
    department_id: Optional[str] = None
    location_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    budget_inr: float = 0.0
    status: ProjectStatusEnum = ProjectStatusEnum.PLANNED
    start_date: Optional[date] = None
    expected_completion: Optional[date] = None
    nagar_sevak_id: Optional[str] = None
    engineer_id: Optional[str] = None
    contractor_id: Optional[str] = None
    cover_image_url: Optional[str] = None
    milestones: Optional[List[MilestoneCreate]] = None


class ProjectUpdatePayload(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    location_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    budget_inr: Optional[float] = None
    spent_inr: Optional[float] = None
    progress_pct: Optional[float] = None
    status: Optional[ProjectStatusEnum] = None
    start_date: Optional[date] = None
    expected_completion: Optional[date] = None
    actual_completion: Optional[date] = None
    nagar_sevak_id: Optional[str] = None
    engineer_id: Optional[str] = None
    contractor_id: Optional[str] = None
    cover_image_url: Optional[str] = None


class ProjectResponse(BaseModel):
    id: str
    code: str
    title: str
    description: str
    ward_id: str
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    location_name: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    status: ProjectStatusEnum
    progress_pct: float
    budget_inr: float
    spent_inr: float
    nagar_sevak_id: Optional[str] = None
    nagar_sevak_name: Optional[str] = None
    engineer_id: Optional[str] = None
    engineer_name: Optional[str] = None
    contractor_id: Optional[str] = None
    contractor_name: Optional[str] = None
    start_date: Optional[date] = None
    expected_completion: Optional[date] = None
    actual_completion: Optional[date] = None
    cover_image_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ProjectDetailResponse(ProjectResponse):
    milestones: List[MilestoneResponse] = []
    updates: List[ProjectUpdateResponse] = []
