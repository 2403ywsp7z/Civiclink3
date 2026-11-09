from typing import Optional
from datetime import datetime
from pydantic import BaseModel, Field


class WardCreate(BaseModel):
    ward_number: int
    name: str
    zone: str
    health_score: float = 85.0
    population: int = 50000
    area_sq_km: float = 4.5
    counselor_name: Optional[str] = None
    boundary_geojson: Optional[str] = None
    center_latitude: float = 19.0760
    center_longitude: float = 72.8777


class WardUpdate(BaseModel):
    name: Optional[str] = None
    zone: Optional[str] = None
    health_score: Optional[float] = None
    population: Optional[int] = None
    area_sq_km: Optional[float] = None
    counselor_name: Optional[str] = None
    boundary_geojson: Optional[str] = None
    center_latitude: Optional[float] = None
    center_longitude: Optional[float] = None


class WardResponse(BaseModel):
    id: str
    ward_number: int
    name: str
    zone: str
    health_score: float
    population: int
    area_sq_km: float
    counselor_name: Optional[str] = None
    boundary_geojson: Optional[str] = None
    center_latitude: float
    center_longitude: float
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
    sla_hours_default: int = 48


class DepartmentResponse(BaseModel):
    id: str
    code: str
    name: str
    description: Optional[str] = None
    head_officer_name: Optional[str] = None
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    sla_hours_default: int
    created_at: datetime

    class Config:
        from_attributes = True
