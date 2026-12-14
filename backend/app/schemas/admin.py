"""Administrator analytics and dashboard Pydantic schemas."""

from decimal import Decimal
from typing import List

from pydantic import BaseModel

from app.models.enums import OrderStatus
from app.schemas.order import OrderRead


class StatusCountItem(BaseModel):
    status: OrderStatus
    label: str
    count: int


class RestaurantPerformanceItem(BaseModel):
    restaurant_id: int
    restaurant_name: str
    order_count: int
    delivered_count: int
    revenue: Decimal


class DailyOrderMetric(BaseModel):
    date: str
    orders: int
    delivered: int
    cancelled: int
    revenue: Decimal


class AdminDashboardResponse(BaseModel):
    total_orders: int
    active_orders: int
    delivered_orders: int
    cancelled_orders: int
    total_customers: int
    total_restaurants: int
    gross_revenue: Decimal
    average_order_value: Decimal
    completion_rate: float
    status_distribution: List[StatusCountItem]
    recent_orders: List[OrderRead]


class AdminStatisticsResponse(BaseModel):
    status_distribution: List[StatusCountItem]
    restaurant_performance: List[RestaurantPerformanceItem]
    daily_metrics: List[DailyOrderMetric]
    cancellation_rate: float
    active_rate: float
    delivery_rate: float
