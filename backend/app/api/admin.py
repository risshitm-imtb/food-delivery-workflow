"""Administrator dashboard, platform order audit, and analytics endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.enums import OrderStatus, UserRole
from app.models.user import User
from app.repositories.order_repository import OrderRepository
from app.schemas.admin import AdminDashboardResponse, AdminStatisticsResponse
from app.schemas.order import OrderRead
from app.services.admin_service import AdminService
from app.services.order_service import OrderService

router = APIRouter(prefix="/admin", tags=["Administration"])


@router.get("/dashboard", response_model=AdminDashboardResponse)
def get_admin_dashboard(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> AdminDashboardResponse:
    """Return executive KPIs, order status distribution, and recent platform activity."""
    return AdminService.get_dashboard(db)


@router.get("/orders", response_model=List[OrderRead])
def get_admin_orders(
    status_filter: Optional[OrderStatus] = Query(default=None, alias="status"),
    restaurant_id: Optional[int] = Query(default=None, gt=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> List[OrderRead]:
    """List all platform orders with optional status or restaurant filtering."""
    orders = OrderRepository.list_orders(
        db, restaurant_id=restaurant_id, status_filter=status_filter
    )
    return [OrderService.to_order_read(o, UserRole.ADMIN) for o in orders]


@router.get("/statistics", response_model=AdminStatisticsResponse)
def get_admin_statistics(
    db: Session = Depends(get_db),
    _admin: User = Depends(require_roles(UserRole.ADMIN)),
) -> AdminStatisticsResponse:
    """Return detailed status distribution, restaurant performance, and daily volume metrics."""
    return AdminService.get_statistics(db)
