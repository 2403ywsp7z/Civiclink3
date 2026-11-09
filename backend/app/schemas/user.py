from typing import Optional
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field
from app.models.user import RoleEnum


class UserCreate(BaseModel):
    full_name: str
    email: EmailStr
    phone: Optional[str] = None
    password: str = Field(..., min_length=6)
    role: RoleEnum = RoleEnum.CITIZEN
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    organization_name: Optional[str] = None
    designation: Optional[str] = None
    is_active: bool = True
    is_verified: bool = True


class UserUpdate(BaseModel):
    full_name: Optional[str] = None
    phone: Optional[str] = None
    avatar_url: Optional[str] = None
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    organization_name: Optional[str] = None
    designation: Optional[str] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None


class UserRoleUpdate(BaseModel):
    role: RoleEnum
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    organization_name: Optional[str] = None
    designation: Optional[str] = None


class UserResponse(BaseModel):
    id: str
    full_name: str
    email: str
    phone: Optional[str] = None
    role: RoleEnum
    ward_id: Optional[str] = None
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    department_id: Optional[str] = None
    department_name: Optional[str] = None
    organization_name: Optional[str] = None
    designation: Optional[str] = None
    avatar_url: Optional[str] = None
    is_active: bool
    is_verified: bool
    created_at: datetime

    class Config:
        from_attributes = True
