from typing import Optional, List

from pydantic import BaseModel, EmailStr, Field

from app.models.user import RoleEnum


class LoginRequest(BaseModel):
    email: EmailStr
    password: str
    remember_me: bool = False


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=255)
    email: EmailStr
    phone: Optional[str] = None
    password: str = Field(..., min_length=6)
    confirm_password: str = Field(..., min_length=6)
    ward_id: Optional[str] = None


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int
    user: "UserPublicResponse"


class RefreshTokenRequest(BaseModel):
    refresh_token: str


class ChangePasswordRequest(BaseModel):
    old_password: str
    new_password: str = Field(..., min_length=6)


class UserPublicResponse(BaseModel):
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

    class Config:
        from_attributes = True

# Pydantic 2 requires explicit model rebuilding for forward refs
TokenResponse.model_rebuild()
