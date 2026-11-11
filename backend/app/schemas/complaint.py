from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field
from app.models.complaint import (
    ComplaintCategoryEnum, ComplaintStatusEnum, ComplaintPriorityEnum,
    EvidenceSourceEnum, VerificationStatusEnum
)


class ComplaintEvidenceCreate(BaseModel):
    file_url: str
    thumbnail_url: Optional[str] = None
    file_type: str
    file_size_bytes: int = 0
    source: EvidenceSourceEnum = EvidenceSourceEnum.UPLOADED_FILE
    sha256_hash: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    captured_at: Optional[datetime] = None
    metadata_json: Optional[str] = None


class ComplaintEvidenceResponse(BaseModel):
    id: str
    file_url: str
    thumbnail_url: Optional[str] = None
    file_type: str
    file_size_bytes: int
    source: EvidenceSourceEnum
    sha256_hash: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    captured_at: Optional[datetime] = None
    verification_status: VerificationStatusEnum
    verification_score: float
    verification_notes: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ComplaintStatusHistoryResponse(BaseModel):
    id: str
    from_status: Optional[ComplaintStatusEnum] = None
    to_status: ComplaintStatusEnum
    remarks: Optional[str] = None
    changed_by_name: Optional[str] = None
    changed_by_role: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class ComplaintCommentCreate(BaseModel):
    comment: str
    is_internal: bool = False


class ComplaintCommentResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    user_role: str
    comment: str
    is_internal: bool
    created_at: datetime

    class Config:
        from_attributes = True


class ComplaintCreate(BaseModel):
    title: str = Field(..., min_length=5, max_length=255)
    description: str = Field(..., min_length=10)
    category: ComplaintCategoryEnum
    ward_id: str
    department_id: Optional[str] = None
    # Device GPS coordinates, or (latitude/longitude omitted) a manually entered address.
    latitude: Optional[float] = Field(None, ge=-90, le=90)
    longitude: Optional[float] = Field(None, ge=-180, le=180)
    location_source: Optional[str] = Field(None, pattern="^(GPS|MANUAL)$")
    address: Optional[str] = None
    landmark: Optional[str] = None
    priority: ComplaintPriorityEnum = ComplaintPriorityEnum.MEDIUM
    evidence_items: Optional[List[ComplaintEvidenceCreate]] = None


class ComplaintStatusUpdate(BaseModel):
    status: ComplaintStatusEnum
    remarks: Optional[str] = None
    assigned_officer_id: Optional[str] = None
    assigned_engineer_id: Optional[str] = None
    resolution_notes: Optional[str] = None
    resolution_evidence_url: Optional[str] = None


class CitizenRatingUpdate(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    feedback: Optional[str] = None
    close_complaint: bool = True


class ComplaintResponse(BaseModel):
    id: str
    tracking_number: str
    title: str
    description: str
    category: ComplaintCategoryEnum
    status: ComplaintStatusEnum
    priority: ComplaintPriorityEnum
    citizen_id: str
    citizen_name: Optional[str] = None
    ward_id: str
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    assigned_officer_id: Optional[str] = None
    assigned_officer_name: Optional[str] = None
    assigned_engineer_id: Optional[str] = None
    assigned_engineer_name: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    location_source: Optional[str] = None
    is_gps_verified: bool = False
    address: Optional[str] = None
    landmark: Optional[str] = None
    sla_deadline: Optional[datetime] = None
    resolved_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None
    resolution_evidence_url: Optional[str] = None
    citizen_rating: Optional[int] = None
    citizen_feedback: Optional[str] = None
    is_closed_by_citizen: bool
    evidence_count: int = 0
    primary_image_url: Optional[str] = None
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


class ComplaintDetailResponse(ComplaintResponse):
    evidence: List[ComplaintEvidenceResponse] = []
    status_history: List[ComplaintStatusHistoryResponse] = []
    comments: List[ComplaintCommentResponse] = []


class ComplaintGeoPoint(BaseModel):
    """Map marker returned by /complaints/nearby/geo.

    Public fields (location, category, status) are always present. The
    identifying fields are filled only when the caller is authorized for that
    complaint. Citizen names and contact details are never included here.
    """
    id: str
    category: ComplaintCategoryEnum
    status: ComplaintStatusEnum
    latitude: float
    longitude: float
    ward_number: Optional[int] = None
    in_scope: bool = False
    tracking_number: Optional[str] = None
    title: Optional[str] = None
    created_at: Optional[datetime] = None
