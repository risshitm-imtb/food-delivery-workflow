"""Order placement, tracking, status transitions, and cancellation endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models.enums import OrderStatus, UserRole
from app.models.user import User
from app.schemas.order import (
    OrderCancelRequest,
    OrderCreate,
    OrderDetailRead,
    OrderRead,
    OrderStatusHistoryRead,
    OrderStatusUpdateRequest,
)
from app.services.order_service import OrderService

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post("", response_model=OrderDetailRead, status_code=status.HTTP_201_CREATED)
def create_order(
    payload: OrderCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles(UserRole.CUSTOMER)),
) -> OrderDetailRead:
    """Place a new food order. Prices and totals are calculated strictly on the backend."""
    return OrderService.create_order(db, current_user, payload)


@router.get("", response_model=List[OrderRead])
def list_orders(
    status_filter: Optional[OrderStatus] = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[OrderRead]:
    """List orders visible to the authenticated user's role."""
    return OrderService.list_orders(db, current_user, status_filter=status_filter)


@router.get("/{order_id}", response_model=OrderDetailRead)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderDetailRead:
    """Get full details and status history for an order."""
    return OrderService.get_order_detail(db, current_user, order_id)


@router.get("/{order_id}/history", response_model=List[OrderStatusHistoryRead])
def get_order_history(
    order_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> List[OrderStatusHistoryRead]:
    """Retrieve the complete chronological status transition audit trail for an order."""
    return OrderService.get_order_history(db, current_user, order_id)


@router.patch("/{order_id}/status", response_model=OrderDetailRead)
def update_order_status(
    order_id: int,
    payload: OrderStatusUpdateRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderDetailRead:
    """Advance or cancel an order through the centralized workflow state machine."""
    return OrderService.transition_order_status(db, current_user, order_id, payload)


@router.post("/{order_id}/cancel", response_model=OrderDetailRead)
def cancel_order(
    order_id: int,
    payload: OrderCancelRequest = OrderCancelRequest(),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
) -> OrderDetailRead:
    """Cancel an order if it is in an eligible cancellable state (PLACED or CONFIRMED)."""
    return OrderService.cancel_order(db, current_user, order_id, payload)
