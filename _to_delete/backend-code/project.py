import uuid
from datetime import datetime, date, timezone
from enum import Enum as PyEnum
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class ProjectStatusEnum(str, PyEnum):
    PLANNED = "PLANNED"
    APPROVED = "APPROVED"
    IN_PROGRESS = "IN_PROGRESS"
    DELAYED = "DELAYED"
    COMPLETED = "COMPLETED"
    CANCELLED = "CANCELLED"


class MilestoneStatusEnum(str, PyEnum):
    PENDING = "PENDING"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    DELAYED = "DELAYED"


class Project(Base):
    __tablename__ = "projects"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    code = Column(String(50), unique=True, nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=False)
    
    # Geography & Department
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="RESTRICT"), nullable=False, index=True)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    location_name = Column(String(255), nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)

    # Status & Progress
    status = Column(Enum(ProjectStatusEnum), default=ProjectStatusEnum.PLANNED, nullable=False, index=True)
    progress_pct = Column(Float, default=0.0, nullable=False)  # 0 to 100
    budget_inr = Column(Float, default=0.0, nullable=False)
    spent_inr = Column(Float, default=0.0, nullable=False)

    # Key Stakeholders
    nagar_sevak_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    engineer_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    contractor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)

    # Timeline
    start_date = Column(Date, nullable=True)
    expected_completion = Column(Date, nullable=True)
    actual_completion = Column(Date, nullable=True)

    # Media & Visuals
    cover_image_url = Column(String(500), nullable=True)
    documents_json = Column(Text, nullable=True)  # List of URLs & titles

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    ward = relationship("Ward", back_populates="projects", lazy="selectin")
    department = relationship("Department", back_populates="projects", lazy="selectin")
    nagar_sevak = relationship("User", foreign_keys=[nagar_sevak_id], lazy="selectin")
    engineer = relationship("User", foreign_keys=[engineer_id], lazy="selectin")
    contractor = relationship("User", foreign_keys=[contractor_id], lazy="selectin")

    milestones = relationship("ProjectMilestone", back_populates="project", cascade="all, delete-orphan", order_by="ProjectMilestone.order_index.asc()", lazy="selectin")
    updates = relationship("ProjectUpdate", back_populates="project", cascade="all, delete-orphan", order_by="ProjectUpdate.created_at.desc()", lazy="selectin")
    reels = relationship("DevelopmentReel", back_populates="project", lazy="selectin")


class ProjectMilestone(Base):
    __tablename__ = "project_milestones"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    due_date = Column(Date, nullable=True)
    completion_date = Column(Date, nullable=True)
    status = Column(Enum(MilestoneStatusEnum), default=MilestoneStatusEnum.PENDING, nullable=False)
    weightage_pct = Column(Float, default=25.0, nullable=False)
    order_index = Column(Integer, default=0, nullable=False)

    project = relationship("Project", back_populates="milestones")


class ProjectUpdate(Base):
    __tablename__ = "project_updates"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="CASCADE"), nullable=False, index=True)
    author_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    author_name = Column(String(255), nullable=False)
    author_role = Column(String(50), nullable=False)
    
    title = Column(String(255), nullable=False)
    summary = Column(Text, nullable=False)
    progress_pct_reported = Column(Float, nullable=True)
    evidence_media_urls = Column(Text, nullable=True)  # JSON array of media links
    
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    project = relationship("Project", back_populates="updates")
