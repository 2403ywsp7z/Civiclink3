import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, DateTime, Float, Integer, String, Text
from sqlalchemy.orm import relationship
from app.core.database import Base


class Ward(Base):
    __tablename__ = "wards"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    ward_number = Column(Integer, unique=True, nullable=False, index=True)
    name = Column(String(255), nullable=False)
    zone = Column(String(100), nullable=False)
    health_score = Column(Float, default=85.0, nullable=False)  # 0 to 100
    population = Column(Integer, default=50000, nullable=False)
    area_sq_km = Column(Float, default=4.5, nullable=False)
    counselor_name = Column(String(255), nullable=True)
    boundary_geojson = Column(Text, nullable=True)
    center_latitude = Column(Float, default=19.0760, nullable=False)
    center_longitude = Column(Float, default=72.8777, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    complaints = relationship("Complaint", back_populates="ward", lazy="selectin")
    projects = relationship("Project", back_populates="ward", lazy="selectin")
    reels = relationship("DevelopmentReel", back_populates="ward", lazy="selectin")
    announcements = relationship("Announcement", back_populates="ward", lazy="selectin")


class Department(Base):
    __tablename__ = "departments"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    code = Column(String(50), unique=True, nullable=False, index=True)  # SAN, RDS, WTR, PWR, HLT, BLD
    name = Column(String(255), nullable=False)
    description = Column(Text, nullable=True)
    head_officer_name = Column(String(255), nullable=True)
    contact_email = Column(String(255), nullable=True)
    contact_phone = Column(String(50), nullable=True)
    sla_hours_default = Column(Integer, default=48, nullable=False)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    complaints = relationship("Complaint", back_populates="department", lazy="selectin")
    projects = relationship("Project", back_populates="department", lazy="selectin")
