"""Restaurant and menu Pydantic schemas."""

from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class MenuItemRead(BaseModel):
    """Menu item exposed to customers and restaurant operators."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    restaurant_id: int
    category_id: Optional[int] = None
    category_name: Optional[str] = None
    name: str
    description: Optional[str] = None
    price: Decimal
    image_url: Optional[str] = None
    is_available: bool
    is_vegetarian: bool


class MenuCategoryRead(BaseModel):
    """Menu category grouping."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    display_order: int
    items: List[MenuItemRead] = []


class RestaurantSummary(BaseModel):
    """Restaurant card representation."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    description: Optional[str] = None
    cuisine_type: str
    address: str
    phone: Optional[str] = None
    image_url: Optional[str] = None
    rating: Decimal
    estimated_prep_minutes: int
    delivery_fee: Decimal
    is_open: bool


class RestaurantMenuResponse(BaseModel):
    """Full restaurant details paired with categorized menu items."""

    restaurant: RestaurantSummary
    categories: List[MenuCategoryRead]
    items: List[MenuItemRead]
