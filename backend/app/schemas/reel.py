from typing import Optional, List
from datetime import datetime
from pydantic import BaseModel, Field


class ReelCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=255)
    description: Optional[str] = None
    video_url: str
    thumbnail_url: Optional[str] = None
    duration_seconds: Optional[int] = Field(None, ge=0)  # read from the uploaded file; None if unknown
    ward_id: str
    project_id: Optional[str] = None
    category: str
    # status is managed by backend, not user supplied
    # Only ADMIN may mark a reel as officially verified (enforced in the endpoint).
    is_official_verified: bool = False
    # is_published is set by backend depending on role
    is_published: bool = False


class ReelUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    thumbnail_url: Optional[str] = None
    ward_id: Optional[str] = None
    project_id: Optional[str] = None
    is_published: Optional[bool] = None


class ReelCommentCreate(BaseModel):
    comment: str = Field(..., min_length=1, max_length=1000)


class ReelCommentResponse(BaseModel):
    id: str
    reel_id: str
    user_id: str
    user_name: str
    comment: str
    created_at: datetime

    class Config:
        from_attributes = True


class ReelResponse(BaseModel):
    id: str
    title: str
    description: Optional[str] = None
    video_url: str
    thumbnail_url: Optional[str] = None
    duration_seconds: Optional[int] = None
    ward_id: str
    ward_name: Optional[str] = None
    ward_number: Optional[int] = None
    project_id: Optional[str] = None
    project_title: Optional[str] = None
    author_id: str
    author_name: Optional[str] = None
    author_role: Optional[str] = None
    category: str
    status: str
    is_official_verified: bool
    is_published: bool
    views_count: int
    likes_count: int
    comments_count: int
    shares_count: int
    is_liked_by_me: bool = False
    is_saved_by_me: bool = False
    created_at: datetime

    class Config:
        from_attributes = True