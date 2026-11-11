from typing import Optional
from datetime import datetime
import re

from pydantic import BaseModel, EmailStr, Field, field_validator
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


_PHONE_RE = re.compile(r"^\+?[0-9][0-9\s-]{6,18}$")


class UserUpdate(BaseModel):
    full_name: Optional[str] = Field(None, max_length=255)
    # An empty string clears the phone number.
    phone: Optional[str] = Field(None, max_length=20)
    avatar_url: Optional[str] = None
    ward_id: Optional[str] = None
    department_id: Optional[str] = None
    organization_name: Optional[str] = None
    designation: Optional[str] = None
    is_active: Optional[bool] = None
    is_verified: Optional[bool] = None

    @field_validator("full_name")
    @classmethod
    def _name(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Full name must be at least 2 characters.")
        return v

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if v and not _PHONE_RE.match(v):
            raise ValueError("Phone number may contain only digits, spaces, hyphens and a leading +.")
        return v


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
