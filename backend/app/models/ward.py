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
    # Unknown values are NULL (never an invented default); the UI shows "Data unavailable".
    zone = Column(String(100), nullable=True)
    health_score = Column(Float, nullable=True)  # 0 to 100, only if an authority publishes one
    population = Column(Integer, nullable=True)  # Census 2011 (per 2022 ward formation)
    population_sc = Column(Integer, nullable=True)
    population_st = Column(Integer, nullable=True)
    area_sq_km = Column(Float, nullable=True)  # computed from boundary_geojson when imported
    counselor_name = Column(String(255), nullable=True)
    boundary_geojson = Column(Text, nullable=True)
    center_latitude = Column(Float, nullable=True)  # centroid of boundary_geojson
    center_longitude = Column(Float, nullable=True)

    # Provenance
    lgd_ward_code = Column(Integer, nullable=True, index=True)  # Local Government Directory code
    census_town_code = Column(String(20), nullable=True)
    source_object_id = Column(Integer, nullable=True)  # objectid in the source GIS layer
    verification_status = Column(String(40), nullable=True)  # VERIFIED_NAME_PRESENT | NEEDS_OFFICIAL_VERIFICATION
    data_source = Column(String(255), nullable=True)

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
    sla_hours_default = Column(Integer, nullable=True)  # NULL = no SLA defined by the department
    data_source = Column(String(255), nullable=True)

    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)

    # Relationships
    complaints = relationship("Complaint", back_populates="department", lazy="selectin")
    projects = relationship("Project", back_populates="department", lazy="selectin")
