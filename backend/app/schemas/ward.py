from typing import Optional
from datetime import datetime
from pydantic import BaseModel


# Unknown values are None (never an invented default); the UI shows "Data unavailable".
class WardCreate(BaseModel):
    ward_number: int
    name: str
    zone: Optional[str] = None
    health_score: Optional[float] = None
    population: Optional[int] = None
    population_sc: Optional[int] = None
    population_st: Optional[int] = None
    area_sq_km: Optional[float] = None
    counselor_name: Optional[str] = None
    boundary_geojson: Optional[str] = None
    center_latitude: Optional[float] = None
    center_longitude: Optional[float] = None
    lgd_ward_code: Optional[int] = None
    census_town_code: Optional[str] = None
    verification_status: Optional[str] = None
    data_source: Optional[str] = None


class WardUpdate(BaseModel):
    name: Optional[str] = None
    zone: Optional[str] = None
    health_score: Optional[float] = None
    population: Optional[int] = None
    population_sc: Optional[int] = None
    population_st: Optional[int] = None
    area_sq_km: Optional[float] = None
    counselor_name: Optional[str] = None
    boundary_geojson: Optional[str] = None
    center_latitude: Optional[float] = None
    center_longitude: Optional[float] = None
    lgd_ward_code: Optional[int] = None
    verification_status: Optional[str] = None


class WardResponse(BaseModel):
    """Ward summary. The (large) boundary polygon is served by GET /wards/geojson."""
    id: str
    ward_number: int
    name: str
    zone: Optional[str] = None
    health_score: Optional[float] = None
    population: Optional[int] = None
    population_sc: Optional[int] = None
    population_st: Optional[int] = None
    area_sq_km: Optional[float] = None
    counselor_name: Optional[str] = None
    has_boundary: bool = False
    center_latitude: Optional[float] = None
    center_longitude: Optional[float] = None
    lgd_ward_code: Optional[int] = None
    census_town_code: Optional[str] = None
    verification_status: Optional[str] = None
    data_source: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True


class DepartmentCreate(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    head_officer_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    sla_hours_default: Optional[int] = None  # None = no SLA defined


class DepartmentResponse(BaseModel):
    id: str
    code: str
    name: str
    description: Optional[str] = None
    head_officer_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    sla_hours_default: Optional[int] = None
    data_source: Optional[str] = None
    created_at: datetime

    class Config:
        from_attributes = True
