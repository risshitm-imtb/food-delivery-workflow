"""Restaurant ORM model."""

from datetime import datetime
from decimal import Decimal
from typing import TYPE_CHECKING, List, Optional

from sqlalchemy import Boolean, CheckConstraint, DateTime, ForeignKey, Integer, Numeric, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.user import utc_now

if TYPE_CHECKING:
    from app.models.menu import MenuCategory, MenuItem
    from app.models.order import Order
    from app.models.user import User


class Restaurant(Base):
    """Restaurant partner profile and operational metadata."""

    __tablename__ = "restaurants"
    __table_args__ = (
        CheckConstraint("rating >= 0 AND rating <= 5", name="ck_restaurant_rating_range"),
        CheckConstraint("estimated_prep_minutes > 0", name="ck_restaurant_prep_positive"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_user_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("users.id", ondelete="CASCADE"), unique=True, nullable=False, index=True
    )
    name: Mapped[str] = mapped_column(String(150), nullable=False, index=True)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    cuisine_type: Mapped[str] = mapped_column(String(80), nullable=False, index=True)
    address: Mapped[str] = mapped_column(String(300), nullable=False)
    phone: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    rating: Mapped[Decimal] = mapped_column(Numeric(3, 2), default=Decimal("4.60"), nullable=False)
    estimated_prep_minutes: Mapped[int] = mapped_column(Integer, default=25, nullable=False)
    delivery_fee: Mapped[Decimal] = mapped_column(Numeric(8, 2), default=Decimal("2.99"), nullable=False)
    is_open: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now, nullable=False
    )

    owner: Mapped["User"] = relationship(back_populates="restaurant_profile")
    menu_categories: Mapped[List["MenuCategory"]] = relationship(
        back_populates="restaurant", cascade="all, delete-orphan", order_by="MenuCategory.display_order"
    )
    menu_items: Mapped[List["MenuItem"]] = relationship(
        back_populates="restaurant", cascade="all, delete-orphan"
    )
    orders: Mapped[List["Order"]] = relationship(back_populates="restaurant")
