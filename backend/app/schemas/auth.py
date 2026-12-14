"""Authentication and user profile Pydantic schemas."""

from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from app.models.enums import UserRole


class RegisterRequest(BaseModel):
    """Registration payload. Public registration creates CUSTOMER or RESTAURANT accounts."""

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, max_length=30)
    role: UserRole = UserRole.CUSTOMER
    default_address: Optional[str] = Field(default=None, max_length=500)
    restaurant_name: Optional[str] = Field(default=None, max_length=150)
    restaurant_cuisine: Optional[str] = Field(default=None, max_length=80)
    restaurant_address: Optional[str] = Field(default=None, max_length=300)


class LoginRequest(BaseModel):
    """Email and password credentials for JWT login."""

    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserRead(BaseModel):
    """Authenticated user representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    email: EmailStr
    full_name: str
    phone: Optional[str] = None
    role: UserRole
    is_active: bool
    customer_id: Optional[int] = None
    default_address: Optional[str] = None
    restaurant_id: Optional[int] = None
    restaurant_name: Optional[str] = None
    created_at: datetime


class TokenResponse(BaseModel):
    """JWT bearer token response paired with user metadata."""

    access_token: str
    token_type: str = "bearer"
    user: UserRead
