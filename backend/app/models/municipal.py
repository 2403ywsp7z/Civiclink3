import uuid
from datetime import datetime, date, timezone
from enum import Enum as PyEnum
from sqlalchemy import (
    Boolean, Column, Date, DateTime, Enum, Float, ForeignKey, Integer, String, Text
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class AnnouncementPriorityEnum(str, PyEnum):
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"
    URGENT = "URGENT"


class AnnouncementStatusEnum(str, PyEnum):
    DRAFT = "DRAFT"
    PUBLISHED = "PUBLISHED"
    SCHEDULED = "SCHEDULED"
    ARCHIVED = "ARCHIVED"


class EmergencyStatusEnum(str, PyEnum):
    AVAILABLE = "AVAILABLE"
    BUSY = "BUSY"
    OFFLINE = "OFFLINE"
    UNKNOWN = "UNKNOWN"


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    title = Column(String(255), nullable=False)
    content = Column(Text, nullable=False)
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="CASCADE"), nullable=True, index=True) # None = Citywide
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    author_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    author_name = Column(String(255), nullable=True)

    priority = Column(Enum(AnnouncementPriorityEnum), default=AnnouncementPriorityEnum.NORMAL, nullable=False)
    status = Column(Enum(AnnouncementStatusEnum), default=AnnouncementStatusEnum.PUBLISHED, nullable=False, index=True)
    
    publish_date = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    expiry_date = Column(DateTime(timezone=True), nullable=True)
    attachment_url = Column(String(500), nullable=True)
    is_pinned = Column(Boolean, default=False, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    ward = relationship("Ward", back_populates="announcements", lazy="selectin")
    department = relationship("Department", lazy="selectin")


class CleaningSchedule(Base):
    __tablename__ = "cleaning_schedules"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="CASCADE"), nullable=False, index=True)
    area_name = Column(String(255), nullable=False)
    route_details = Column(Text, nullable=True)
    service_type = Column(String(100), default="Door-to-Door Waste Collection", nullable=False) # Sweeping, Drainage Desilting, Garbage Truck, Disinfection
    schedule_date = Column(Date, nullable=False, index=True)
    start_time = Column(String(20), default="07:00 AM", nullable=False)
    end_time = Column(String(20), default="11:00 AM", nullable=False)
    assigned_team = Column(String(255), nullable=False)
    supervisor_name = Column(String(255), nullable=True)
    supervisor_contact = Column(String(50), nullable=True)
    status = Column(String(50), default="SCHEDULED", nullable=False) # SCHEDULED, IN_PROGRESS, COMPLETED, DELAYED

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    ward = relationship("Ward", lazy="selectin")


class EmergencyService(Base):
    __tablename__ = "emergency_services"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    category = Column(String(100), nullable=False, index=True)  # Ambulance, Police, Fire, Disaster Management, Municipal Helpline, Women/Child Helpline
    name = Column(String(255), nullable=False)
    helpline_number = Column(String(50), nullable=False)
    alternate_number = Column(String(50), nullable=True)
    address = Column(String(500), nullable=True)
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="SET NULL"), nullable=True, index=True)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    
    availability_status = Column(Enum(EmergencyStatusEnum), default=EmergencyStatusEnum.AVAILABLE, nullable=False)
    is_live_connected = Column(Boolean, default=False, nullable=False)  # If false, show "Live data unavailable"
    average_response_mins = Column(Integer, default=12, nullable=False)
    operational_hours = Column(String(100), default="24x7 Emergency Service", nullable=False)
    notes = Column(Text, nullable=True)

    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    ward = relationship("Ward", lazy="selectin")


class MunicipalOfficial(Base):
    __tablename__ = "municipal_officials"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String(255), nullable=False)
    designation = Column(String(255), nullable=False)  # Nagar Sevak, Ward Officer, Chief Engineer, Commissioner, etc.
    department_name = Column(String(255), nullable=True)
    ward_name = Column(String(255), nullable=True)
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="SET NULL"), nullable=True)
    
    official_email = Column(String(255), nullable=True)
    official_phone = Column(String(50), nullable=True)
    office_address = Column(String(500), nullable=True)
    office_hours = Column(String(255), default="Mon - Fri: 10:00 AM - 05:00 PM", nullable=False)
    public_responsibilities = Column(Text, nullable=True)
    photo_url = Column(String(500), nullable=True)
    is_elected = Column(Boolean, default=False, nullable=False)
    party_label = Column(String(100), nullable=True) # verified public designation
    term_info = Column(String(100), nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class CitizenFeedback(Base):
    __tablename__ = "citizen_feedback"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    citizen_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="SET NULL"), nullable=True, index=True)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True)
    complaint_id = Column(String(36), ForeignKey("complaints.id", ondelete="SET NULL"), nullable=True)
    project_id = Column(String(36), ForeignKey("projects.id", ondelete="SET NULL"), nullable=True)

    category = Column(String(100), default="General Governance", nullable=False)
    rating = Column(Integer, default=5, nullable=False) # 1 to 5
    title = Column(String(255), nullable=False)
    comment = Column(Text, nullable=False)
    
    # Official Response
    official_response = Column(Text, nullable=True)
    responded_by_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    responded_by_name = Column(String(255), nullable=True)
    responded_at = Column(DateTime(timezone=True), nullable=True)
    is_public = Column(Boolean, default=True, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    citizen = relationship("User", foreign_keys=[citizen_id], lazy="selectin")
    ward = relationship("Ward", lazy="selectin")


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String(36), ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String(255), nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String(50), default="INFO", nullable=False) # COMPLAINT_UPDATE, PROJECT_UPDATE, ANNOUNCEMENT, SYSTEM
    link_url = Column(String(500), nullable=True)
    is_read = Column(Boolean, default=False, nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    actor_id = Column(String(36), ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    actor_name = Column(String(255), nullable=False)
    actor_role = Column(String(50), nullable=False, index=True)
    action = Column(String(100), nullable=False, index=True) # e.g. COMPLAINT_STATUS_UPDATE, PROJECT_CREATE, ROLE_CHANGE
    module = Column(String(100), nullable=False, index=True) # complaints, projects, users, roles, announcements
    record_id = Column(String(100), nullable=True, index=True)
    
    previous_state_json = Column(Text, nullable=True)
    new_state_json = Column(Text, nullable=True)
    ip_address = Column(String(50), nullable=True)
    user_agent = Column(String(255), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False, index=True)
