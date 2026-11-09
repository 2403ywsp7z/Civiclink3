import uuid
from datetime import datetime, timezone
from enum import Enum as PyEnum
from sqlalchemy import (
    Boolean, Column, DateTime, Enum, ForeignKey, Integer, String, Text, Table
)
from sqlalchemy.orm import relationship
from app.core.database import Base


class RoleEnum(str, PyEnum):
    CITIZEN = "CITIZEN"
    NAGAR_SEVAK = "NAGAR_SEVAK"
    OFFICER = "OFFICER"
    ENGINEER = "ENGINEER"
    CONTRACTOR = "CONTRACTOR"
    ADMIN = "ADMIN"


class PermissionEnum(str, PyEnum):
    VIEW = "VIEW"
    CREATE = "CREATE"
    EDIT = "EDIT"
    DELETE = "DELETE"
    UPDATE = "UPDATE"
    ASSIGN = "ASSIGN"
    APPROVE = "APPROVE"
    PUBLISH = "PUBLISH"
    MANAGE = "MANAGE"


class ScopeEnum(str, PyEnum):
    OWN = "OWN"
    ASSIGNED_WARD = "ASSIGNED_WARD"
    ASSIGNED_DEPARTMENT = "ASSIGNED_DEPARTMENT"
    ASSIGNED_PROJECT = "ASSIGNED_PROJECT"
    ALL = "ALL"


class User(Base):
    __tablename__ = "users"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(20), index=True, nullable=True)
    full_name = Column(String(255), nullable=False)
    hashed_password = Column(String(255), nullable=False)
    role = Column(Enum(RoleEnum), default=RoleEnum.CITIZEN, nullable=False, index=True)
    
    # Assignments & Scopes
    ward_id = Column(String(36), ForeignKey("wards.id", ondelete="SET NULL"), nullable=True, index=True)
    department_id = Column(String(36), ForeignKey("departments.id", ondelete="SET NULL"), nullable=True, index=True)
    organization_name = Column(String(255), nullable=True) # for contractors
    designation = Column(String(255), nullable=True) # for officers/engineers

    # Status
    is_active = Column(Boolean, default=True, nullable=False)
    is_verified = Column(Boolean, default=False, nullable=False)
    avatar_url = Column(String(500), nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    ward = relationship("Ward", foreign_keys=[ward_id], lazy="selectin")
    department = relationship("Department", foreign_keys=[department_id], lazy="selectin")
    complaints = relationship("Complaint", foreign_keys="Complaint.citizen_id", back_populates="citizen", lazy="selectin")
    reels = relationship("DevelopmentReel", foreign_keys="DevelopmentReel.author_id", back_populates="author", lazy="selectin")


class RolePermission(Base):
    __tablename__ = "role_permissions"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    role = Column(Enum(RoleEnum), nullable=False, index=True)
    resource = Column(String(100), nullable=False)  # complaints, projects, reels, announcements, users, etc.
    permission = Column(Enum(PermissionEnum), nullable=False)
    scope = Column(Enum(ScopeEnum), default=ScopeEnum.OWN, nullable=False)
    allowed = Column(Boolean, default=True, nullable=False)
