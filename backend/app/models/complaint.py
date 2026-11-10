import uuid
from datetime import datetime, timezone
from enum import Enum as PyEnum
from sqlalchemy import (
    Boolean, Column, DateTime, Enum, Float, ForeignKey, Integer, String, Text
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class ComplaintCategoryEnum(str, PyEnum):
    GARBAGE_WASTE = "GARBAGE_WASTE"
    ROADS_POTHOLES = "ROADS_POTHOLES"
    STREETLIGHTS = "STREETLIGHTS"
    WATER_LEAKAGE = "WATER_LEAKAGE"
    DRAINAGE = "DRAINAGE"
    SANITATION = "SANITATION"
    PUBLIC_PROPERTY = "PUBLIC_PROPERTY"
    ELECTRICITY = "ELECTRICITY"
    HEALTH = "HEALTH"
    OTHER = "OTHER"


class ComplaintStatusEnum(str, PyEnum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    ASSIGNED = "ASSIGNED"
    IN_PROGRESS = "IN_PROGRESS"
    ON_HOLD = "ON_HOLD"
    RESOLVED = "RESOLVED"
    REOPENED = "REOPENED"
    CLOSED = "CLOSED"
    REJECTED = "REJECTED"


class ComplaintPriorityEnum(str, PyEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class EvidenceSourceEnum(str, PyEnum):
    CAMERA_CAPTURE = "CAMERA_CAPTURE"
    UPLOADED_FILE = "UPLOADED_FILE"


class VerificationStatusEnum(str, PyEnum):
    VERIFIED = "VERIFIED"
    SUSPICIOUS = "SUSPICIOUS"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    UNVERIFIED = "UNVERIFIED"


class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    tracking_number = Column(String(50), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    category = Column(Enum(ComplaintCategoryEnum), default=ComplaintCategoryEnum.OTHER, nullable=False, index=True)
    status = Column(Enum(ComplaintStatusEnum), default=ComplaintStatusEnum.SUBMITTED, nullable=False, index=True)
    priority = Column(Enum(ComplaintPriorityEnum), default=ComplaintPriorityEnum.MEDIUM, nullable=False)

    # Citizen & Geography
    citizen_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="RESTRICT"), nullable=False, index=True)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)

    # Assigned Officials
    assigned_officer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    assigned_engineer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Location Details
    # Either device GPS coordinates or a manually entered address is required.
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    address = Column(String(500), nullable=True)
    landmark = Column(String(255), nullable=True)
    location_source = Column(String(20), nullable=True)  # GPS | MANUAL (NULL = legacy/unknown)
    # True only when the coordinates came from the device geolocation API.
    is_gps_verified = Column(Boolean, default=False, nullable=False)

    # Lifecycle & Resolution
    sla_deadline = Column(DateTime(timezone=True), nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)
    resolution_notes = Column(Text, nullable=True)
    resolution_evidence_url = Column(String(500), nullable=True)

    # Citizen Confirmation & Feedback
    citizen_rating = Column(Integer, nullable=True)  # 1 to 5
    citizen_feedback = Column(Text, nullable=True)
    is_closed_by_citizen = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    citizen = relationship("User", foreign_keys=[citizen_id], back_populates="complaints", lazy="selectin")
    ward = relationship("Ward", foreign_keys=[ward_id], back_populates="complaints", lazy="selectin")
    department = relationship("Department", foreign_keys=[department_id], back_populates="complaints", lazy="selectin")
    assigned_officer = relationship("User", foreign_keys=[assigned_officer_id], lazy="selectin")
    assigned_engineer = relationship("User", foreign_keys=[assigned_engineer_id], lazy="selectin")

    evidence = relationship("ComplaintEvidence", back_populates="complaint", cascade="all, delete-orphan", lazy="selectin")
    status_history = relationship("ComplaintStatusHistory", back_populates="complaint", cascade="all, delete-orphan", order_by="ComplaintStatusHistory.created_at.asc()", lazy="selectin")
    comments = relationship("ComplaintComment", back_populates="complaint", cascade="all, delete-orphan", order_by="ComplaintComment.created_at.asc()", lazy="selectin")


class ComplaintEvidence(Base):
    __tablename__ = "complaint_evidence"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    file_url = Column(String(500), nullable=False)
    thumbnail_url = Column(String(500), nullable=True)
    file_type = Column(String(50), nullable=False)  # image/jpeg, image/png, video/mp4
    file_size_bytes = Column(Integer, default=0, nullable=False)
    source = Column(Enum(EvidenceSourceEnum), default=EvidenceSourceEnum.UPLOADED_FILE, nullable=False)
    sha256_hash = Column(String(64), nullable=True, index=True)
    
    # Metadata & AI Verification
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    captured_at = Column(DateTime(timezone=True), nullable=True)
    metadata_json = Column(Text, nullable=True)  # EXIF and device info
    
    verification_status = Column(Enum(VerificationStatusEnum), default=VerificationStatusEnum.UNVERIFIED, nullable=False, index=True)
    verification_score = Column(Float, default=0.0, nullable=False)  # 0.0 to 1.0 confidence
    verification_notes = Column(Text, nullable=True)

    uploaded_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    complaint = relationship("Complaint", back_populates="evidence")


class ComplaintStatusHistory(Base):
    __tablename__ = "complaint_status_history"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    from_status = Column(Enum(ComplaintStatusEnum), nullable=True)
    to_status = Column(Enum(ComplaintStatusEnum), nullable=False)
    remarks = Column(Text, nullable=True)
    changed_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    changed_by_name = Column(String(255), nullable=True)
    changed_by_role = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    complaint = relationship("Complaint", back_populates="status_history")


class ComplaintComment(Base):
    __tablename__ = "complaint_comments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    user_name = Column(String(255), nullable=False)
    user_role = Column(String(50), nullable=False)
    comment = Column(Text, nullable=False)
    is_internal = Column(Boolean, default=False, nullable=False)  # only visible to officials if True
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    complaint = relationship("Complaint", back_populates="comments")
