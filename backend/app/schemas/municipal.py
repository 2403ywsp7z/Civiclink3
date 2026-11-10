from typing import Optional, List, Dict, Any
from datetime import datetime, date
from pydantic import BaseModel, Field
from app.models.municipal import (
    AnnouncementPriorityEnum, AnnouncementStatusEnum, EmergencyStatusEnum
)
from app.models.user import RoleEnum, PermissionEnum, ScopeEnum


# Announcements
class AnnouncementCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    content: str = Field(..., min_length=5)
    ward_id: Optional[str] = None  # None for citywide
    department_id: Optional[str] = None
    priority: AnnouncementPriorityEnum = AnnouncementPriorityEnum.NORMAL
    status: AnnouncementStatusEnum = AnnouncementStatusEnum.PUBLISHED
    publish_date: Optional[datetime] = None
    expiry_date: Optional[datetime] = None
    attachment_url: Optional[str] = None
    is_pinned: bool = False


class AnnouncementResponse(BaseModel):
    id: str
    title: str
    content: str
    ward_id: Optional[str] = None
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    author_id: Optional[str] = None
    author_name: Optional[str] = None
    priority: AnnouncementPriorityEnum
    status: AnnouncementStatusEnum
    publish_date: datetime
    expiry_date: Optional[datetime] = None
    attachment_url: Optional[str] = None
    is_pinned: bool
    created_at: datetime

    class Config:
        from_attributes = True


# Cleaning Schedule
class CleaningScheduleCreate(BaseModel):
    ward_id: str
    area_name: str
    route_details: Optional[str] = None
    service_type: str = "Door-to-Door Waste Collection"
    schedule_date: date
    start_time: str = "07:00 AM"
    end_time: str = "11:00 AM"
    assigned_team: str
    supervisor_name: Optional[str] = None
    supervisor_contact: Optional[str] = None
    status: str = "SCHEDULED"


class CleaningScheduleResponse(BaseModel):
    id: str
    ward_id: str
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    area_name: str
    route_details: Optional[str] = None
    service_type: str
    schedule_date: date
    start_time: str
    end_time: str
    assigned_team: str
    supervisor_name: Optional[str] = None
    supervisor_contact: Optional[str] = None
    status: str
    created_at: datetime

    class Config:
        from_attributes = True


# Emergency Services
class EmergencyServiceCreate(BaseModel):
    category: str
    name: str
    helpline_number: str
    alternate_number: Optional[str] = None
    address: Optional[str] = None
    ward_id: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    availability_status: EmergencyStatusEnum = EmergencyStatusEnum.AVAILABLE
    is_live_connected: bool = False
    average_response_mins: Optional[int] = None
    operational_hours: Optional[str] = None
    notes: Optional[str] = None


class EmergencyServiceResponse(BaseModel):
    id: str
    category: str
    name: str
    helpline_number: str
    alternate_number: Optional[str] = None
    address: Optional[str] = None
    ward_id: Optional[str] = None
    ward_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    availability_status: EmergencyStatusEnum
    is_live_connected: bool
    average_response_mins: Optional[int] = None
    operational_hours: Optional[str] = None
    notes: Optional[str] = None
    updated_at: datetime

    class Config:
        from_attributes = True


# Municipal Officials Directory
class MunicipalOfficialCreate(BaseModel):
    name: str
    designation: str
    department_name: Optional[str] = None
    ward_name: Optional[str] = None
    ward_id: Optional[str] = None
    official_email: Optional[str] = None
    official_phone: Optional[str] = None
    office_address: Optional[str] = None
    office_hours: Optional[str] = None
    public_responsibilities: Optional[str] = None
    photo_url: Optional[str] = None
    is_elected: bool = False
    party_label: Optional[str] = None
    term_info: Optional[str] = None


class MunicipalOfficialResponse(BaseModel):
    id: str
    name: str
    designation: str
    department_name: Optional[str] = None
    ward_name: Optional[str] = None
    ward_id: Optional[str] = None
    official_email: Optional[str] = None
    official_phone: Optional[str] = None
    office_address: Optional[str] = None
    office_hours: Optional[str] = None
    public_responsibilities: Optional[str] = None
    photo_url: Optional[str] = None
    is_elected: bool
    party_label: Optional[str] = None
    term_info: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# Citizen Feedback
class CitizenFeedbackCreate(BaseModel):
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    complaint_id: Optional[str] = None
    project_id: Optional[str] = None
    category: str = "General Governance"
    rating: int = Field(..., ge=1, le=5)
    title: str = Field(..., min_length=3, max_length=255)
    comment: str = Field(..., min_length=10)


class CitizenFeedbackOfficialResponse(BaseModel):
    official_response: str


class CitizenFeedbackResponse(BaseModel):
    id: str
    citizen_id: str
    citizen_name: Optional[str] = None
    ward_id: Optional[str] = None
    ward_name: Optional[str] = None
    department_id: Optional[str] = None
    category: str
    rating: int
    title: str
    comment: str
    official_response: Optional[str] = None
    responded_by_name: Optional[str] = None
    responded_at: Optional[datetime] = None
    is_public: bool
    created_at: datetime

    class Config:
        from_attributes = True


# Notifications
class NotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    type: str
    link_url: Optional[str] = None
    is_read: bool
    created_at: datetime

    class Config:
        from_attributes = True


# Audit Log
class AuditLogResponse(BaseModel):
    id: str
    actor_id: Optional[str] = None
    actor_name: str
    actor_role: str
    action: str
    module: str
    record_id: Optional[str] = None
    previous_state_json: Optional[str] = None
    new_state_json: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


# Analytics
class AnalyticsSummaryResponse(BaseModel):
    total_complaints: int
    resolved_complaints: int
    in_progress_complaints: int
    pending_complaints: int
    # Optional statistics are null when there is no underlying data (never a placeholder).
    resolution_rate_pct: Optional[float] = None
    avg_resolution_hours: Optional[float] = None
    total_projects: int
    completed_projects: int
    active_projects: int
    total_budget_allocated: float
    total_budget_spent: float
    ward_health_score_avg: Optional[float] = None
    citizen_satisfaction_score: Optional[float] = None
    citizen_rating_count: int = 0
    resolution_time_sample_count: int = 0
    category_distribution: Dict[str, int]
    status_distribution: Dict[str, int]
    ward_performance: List[Dict[str, Any]]
    monthly_trend: List[Dict[str, Any]]


# RBAC Matrix Models
class RolePermissionRule(BaseModel):
    role: RoleEnum
    resource: str
    permission: PermissionEnum
    scope: ScopeEnum = ScopeEnum.OWN
    allowed: bool = True


class RolePermissionMatrixUpdate(BaseModel):
    rules: List[RolePermissionRule]
