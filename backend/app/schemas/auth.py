"""Pydantic schemas for Admin Sign-In, Token responses, and User profiles (Screen 1)."""

from typing import Optional
from uuid import UUID
from datetime import datetime
import re
from pydantic import BaseModel, Field, field_validator

EMAIL_REGEX = r"^[\w\.-]+@[\w\.-]+\.\w+$"


class LoginRequest(BaseModel):
    """Schema for administrator sign-in payload."""
    email: str = Field(
        ...,
        description="Official university administrator email address",
        examples=["admin@university.edu"],
    )
    password: str = Field(
        ...,
        min_length=6,
        description="Admin account password",
        examples=["adminpassword123"],
    )

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, v: str) -> str:
        clean_email = v.strip().lower()
        if not re.match(EMAIL_REGEX, clean_email):
            raise ValueError("Invalid email address format.")
        return clean_email


class UserProfile(BaseModel):
    """Schema for authenticated administrator profile details."""
    id: UUID = Field(..., description="Unique staff user UUID")
    email: str = Field(..., description="Staff email address")
    full_name: str = Field(..., description="Display name of the administrator")
    role: str = Field(..., description="Staff role (e.g. Knowledge Admin, Super Admin)")
    status: str = Field(default="Active", description="Account status")
    created_at: Optional[datetime] = Field(None, description="Account creation timestamp")

    model_config = {"from_attributes": True}


class TokenResponse(BaseModel):
    """Schema for successful authentication response with JWT access token."""
    access_token: str = Field(..., description="Encrypted JWT Bearer access token")
    token_type: str = Field(default="bearer", description="Token standard type")
    expires_in: int = Field(..., description="Token lifespan in seconds")
    user: UserProfile = Field(..., description="Authenticated user profile details")


class TokenData(BaseModel):
    """Internal schema for decoded JWT payload."""
    sub: str = Field(..., description="Subject identifier (user email or id)")
    role: Optional[str] = Field(None, description="User role in token claim")
    exp: Optional[int] = Field(None, description="Token expiration Unix timestamp")
