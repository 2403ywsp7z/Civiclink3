import uuid
from datetime import datetime, timezone
from enum import Enum
from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class ReelCategoryEnum(str, Enum):
    ROAD_DEVELOPMENT = "Road Development"
    POTHOLE_REPAIRS = "Pothole Repairs"
    WATER_SUPPLY = "Water Supply"
    SANITATION = "Sanitation"
    WASTE_MANAGEMENT = "Waste Management"
    ELECTRICITY = "Electricity and Streetlights"
    INFRASTRUCTURE = "Infrastructure"
    GOVERNMENT_PROJECTS = "Government Projects"
    COMMUNITY_ACTIVITIES = "Community Activities"
    COMPLETED_ONGOING = "Completed and Ongoing Projects"
    # Placeholder for records whose real category has not been determined
    # (e.g. legacy/demo reels created before the category column existed).
    UNCATEGORIZED = "Uncategorized"


class ReelStatusEnum(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class DevelopmentReel(Base):
    """Model for civic development reel (video update)."""

    # Backwards-compatible aliases (enums were previously nested in this class)
    ReelCategoryEnum = ReelCategoryEnum
    ReelStatusEnum = ReelStatusEnum

    __tablename__ = "development_reels"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    video_url = Column(String(500), nullable=False)
    thumbnail_url = Column(String(500), nullable=True)
    duration_seconds = Column(Integer, nullable=True)  # read from the uploaded file, NULL if unknown

    # Relationships to ward, project, author
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="CASCADE"), nullable=False, index=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True, index=True)
    author_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)

    # New fields for categorisation and moderation workflow
    category = Column(String(50), nullable=False)
    status = Column(String(20), default=ReelStatusEnum.PENDING, nullable=False, index=True)

    # Verification and publishing flags
    is_official_verified = Column(Boolean, default=False, nullable=False)
    is_published = Column(Boolean, default=False, nullable=False, index=True)

    # Interaction metrics
    views_count = Column(Integer, default=0, nullable=False)
    likes_count = Column(Integer, default=0, nullable=False)
    comments_count = Column(Integer, default=0, nullable=False)
    shares_count = Column(Integer, default=0, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    ward = relationship("Ward", back_populates="reels", lazy="selectin")
    project = relationship("Project", back_populates="reels", lazy="selectin")
    author = relationship("User", back_populates="reels", lazy="selectin")
    likes = relationship("ReelLike", back_populates="reel", cascade="all, delete-orphan", lazy="selectin")
    comments = relationship(
        "ReelComment",
        back_populates="reel",
        cascade="all, delete-orphan",
        order_by="ReelComment.created_at.asc()",
        lazy="selectin",
    )
    saves = relationship("ReelSave", back_populates="reel", cascade="all, delete-orphan", lazy="selectin")


class ReelLike(Base):
    __tablename__ = "reel_likes"
    __table_args__ = (UniqueConstraint("reel_id", "user_id", name="uq_reel_user_like"),)

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    reel_id = Column(String(36), ForeignKey("development_reels.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    reel = relationship("DevelopmentReel", back_populates="likes")
    user = relationship("User", lazy="selectin")


class ReelComment(Base):
    __tablename__ = "reel_comments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    reel_id = Column(String(36), ForeignKey("development_reels.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    user_name = Column(String(255), nullable=False)
    comment = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    reel = relationship("DevelopmentReel", back_populates="comments")
    user = relationship("User", lazy="selectin")


class ReelSave(Base):
    __tablename__ = "reel_saves"
    __table_args__ = (UniqueConstraint("reel_id", "user_id", name="uq_reel_user_save"),)

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    reel_id = Column(String(36), ForeignKey("development_reels.id", ondelete="CASCADE"), nullable=False, index=True)
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    reel = relationship("DevelopmentReel", back_populates="saves")
    user = relationship("User", lazy="selectin")
