"""Order, order item, and workflow history Pydantic schemas."""

from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field

from app.models.enums import OrderStatus


class OrderItemCreate(BaseModel):
    """Requested menu item and quantity; price is always resolved on the backend."""

    menu_item_id: int = Field(gt=0)
    quantity: int = Field(ge=1, le=50)


class OrderCreate(BaseModel):
    """Order placement request."""

    restaurant_id: int = Field(gt=0)
    delivery_address: str = Field(min_length=5, max_length=500)
    customer_notes: Optional[str] = Field(default=None, max_length=500)
    items: List[OrderItemCreate] = Field(min_length=1, max_length=50)


class OrderStatusUpdateRequest(BaseModel):
    """Explicit order status transition request."""

    status: OrderStatus
    note: Optional[str] = Field(default=None, max_length=500)
    expected_version: Optional[int] = Field(default=None, ge=1)


class OrderCancelRequest(BaseModel):
    """Order cancellation request."""

    reason: Optional[str] = Field(default=None, max_length=500)
    expected_version: Optional[int] = Field(default=None, ge=1)


class OrderItemRead(BaseModel):
    """Persisted order line item with authoritative price snapshot."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    menu_item_id: int
    item_name_snapshot: str
    unit_price_snapshot: Decimal
    quantity: int
    line_total: Decimal


class OrderStatusHistoryRead(BaseModel):
    """Immutable status transition audit entry."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    order_id: int
    from_status: Optional[OrderStatus] = None
    to_status: OrderStatus
    changed_by_user_id: Optional[int] = None
    changed_by_name: Optional[str] = None
    changed_by_role: str
    note: Optional[str] = None
    created_at: datetime


class OrderCustomerSummary(BaseModel):
    id: int
    full_name: str
    email: str
    phone: Optional[str] = None


class OrderRestaurantSummary(BaseModel):
    id: int
    name: str
    cuisine_type: str
    address: str
    phone: Optional[str] = None
    image_url: Optional[str] = None


class OrderRead(BaseModel):
    """Order representation for list and detail views."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    order_number: str
    customer_id: int
    restaurant_id: int
    status: OrderStatus
    subtotal_amount: Decimal
    delivery_fee: Decimal
    tax_amount: Decimal
    total_amount: Decimal
    delivery_address: str
    customer_notes: Optional[str] = None
    cancellation_reason: Optional[str] = None
    estimated_delivery_at: Optional[datetime] = None
    version: int
    created_at: datetime
    updated_at: datetime
    customer: Optional[OrderCustomerSummary] = None
    restaurant: Optional[OrderRestaurantSummary] = None
    items: List[OrderItemRead] = []
    allowed_next_statuses: List[OrderStatus] = []
    can_cancel: bool = False
    is_terminal: bool = False


class OrderDetailRead(OrderRead):
    """Order representation including complete status transition history."""

    status_history: List[OrderStatusHistoryRead] = []
