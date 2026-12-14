"""Administrator platform analytics and operational oversight service."""

from collections import defaultdict
from decimal import Decimal
from typing import Dict, List

from sqlalchemy.orm import Session

from app.models.enums import OrderStatus, UserRole
from app.repositories.order_repository import OrderRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.repositories.user_repository import UserRepository
from app.schemas.admin import (
    AdminDashboardResponse,
    AdminStatisticsResponse,
    DailyOrderMetric,
    RestaurantPerformanceItem,
    StatusCountItem,
)
from app.services.order_service import OrderService
from app.services.order_state_machine import OrderStateMachine

STATUS_LABELS: Dict[OrderStatus, str] = {
    OrderStatus.PLACED: "Placed",
    OrderStatus.CONFIRMED: "Confirmed",
    OrderStatus.PREPARING: "Preparing",
    OrderStatus.READY_FOR_PICKUP: "Ready for Pickup",
    OrderStatus.PICKED_UP: "Picked Up",
    OrderStatus.OUT_FOR_DELIVERY: "Out for Delivery",
    OrderStatus.DELIVERED: "Delivered",
    OrderStatus.CANCELLED: "Cancelled",
}


class AdminService:
    """Aggregates platform-wide order metrics, distributions, and revenue analytics."""

    @staticmethod
    def _build_status_distribution(orders) -> List[StatusCountItem]:
        counts: Dict[OrderStatus, int] = {status: 0 for status in OrderStatus}
        for order in orders:
            counts[order.status] = counts.get(order.status, 0) + 1
        return [
            StatusCountItem(status=status, label=STATUS_LABELS[status], count=counts[status])
            for status in OrderStatus
        ]

    @classmethod
    def get_dashboard(cls, db: Session) -> AdminDashboardResponse:
        orders = OrderRepository.list_orders(db)
        total_orders = len(orders)
        delivered_orders = sum(1 for o in orders if o.status == OrderStatus.DELIVERED)
        cancelled_orders = sum(1 for o in orders if o.status == OrderStatus.CANCELLED)
        active_orders = sum(
            1 for o in orders if not OrderStateMachine.is_terminal(o.status)
        )

        non_cancelled = [o for o in orders if o.status != OrderStatus.CANCELLED]
        gross_revenue = sum((Decimal(o.total_amount) for o in non_cancelled), Decimal("0.00"))
        avg_order_value = (
            (gross_revenue / len(non_cancelled)).quantize(Decimal("0.01"))
            if non_cancelled
            else Decimal("0.00")
        )
        completion_rate = round((delivered_orders / total_orders) * 100, 1) if total_orders else 0.0

        recent_orders = [OrderService.to_order_read(o, UserRole.ADMIN) for o in orders[:8]]

        return AdminDashboardResponse(
            total_orders=total_orders,
            active_orders=active_orders,
            delivered_orders=delivered_orders,
            cancelled_orders=cancelled_orders,
            total_customers=UserRepository.count_customers(db),
            total_restaurants=RestaurantRepository.count_restaurants(db),
            gross_revenue=gross_revenue.quantize(Decimal("0.01")),
            average_order_value=avg_order_value,
            completion_rate=completion_rate,
            status_distribution=cls._build_status_distribution(orders),
            recent_orders=recent_orders,
        )

    @classmethod
    def get_statistics(cls, db: Session) -> AdminStatisticsResponse:
        orders = OrderRepository.list_orders(db)
        total = len(orders)
        delivered = sum(1 for o in orders if o.status == OrderStatus.DELIVERED)
        cancelled = sum(1 for o in orders if o.status == OrderStatus.CANCELLED)
        active = sum(1 for o in orders if not OrderStateMachine.is_terminal(o.status))

        restaurant_agg: Dict[int, dict] = {}
        daily_agg: Dict[str, dict] = defaultdict(
            lambda: {"orders": 0, "delivered": 0, "cancelled": 0, "revenue": Decimal("0.00")}
        )

        for order in orders:
            rid = order.restaurant_id
            rname = order.restaurant.name if order.restaurant else f"Restaurant #{rid}"
            if rid not in restaurant_agg:
                restaurant_agg[rid] = {
                    "restaurant_id": rid,
                    "restaurant_name": rname,
                    "order_count": 0,
                    "delivered_count": 0,
                    "revenue": Decimal("0.00"),
                }
            restaurant_agg[rid]["order_count"] += 1
            if order.status == OrderStatus.DELIVERED:
                restaurant_agg[rid]["delivered_count"] += 1
            if order.status != OrderStatus.CANCELLED:
                restaurant_agg[rid]["revenue"] += Decimal(order.total_amount)

            day_key = order.created_at.strftime("%Y-%m-%d")
            daily_agg[day_key]["orders"] += 1
            if order.status == OrderStatus.DELIVERED:
                daily_agg[day_key]["delivered"] += 1
            elif order.status == OrderStatus.CANCELLED:
                daily_agg[day_key]["cancelled"] += 1
            if order.status != OrderStatus.CANCELLED:
                daily_agg[day_key]["revenue"] += Decimal(order.total_amount)

        restaurant_performance = [
            RestaurantPerformanceItem(
                restaurant_id=data["restaurant_id"],
                restaurant_name=data["restaurant_name"],
                order_count=data["order_count"],
                delivered_count=data["delivered_count"],
                revenue=data["revenue"].quantize(Decimal("0.01")),
            )
            for data in sorted(
                restaurant_agg.values(), key=lambda x: x["revenue"], reverse=True
            )
        ]

        daily_metrics = [
            DailyOrderMetric(
                date=day,
                orders=data["orders"],
                delivered=data["delivered"],
                cancelled=data["cancelled"],
                revenue=data["revenue"].quantize(Decimal("0.01")),
            )
            for day, data in sorted(daily_agg.items())
        ]

        return AdminStatisticsResponse(
            status_distribution=cls._build_status_distribution(orders),
            restaurant_performance=restaurant_performance,
            daily_metrics=daily_metrics,
            cancellation_rate=round((cancelled / total) * 100, 1) if total else 0.0,
            active_rate=round((active / total) * 100, 1) if total else 0.0,
            delivery_rate=round((delivered / total) * 100, 1) if total else 0.0,
        )
