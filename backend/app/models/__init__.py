"""Export all ORM models for SQLAlchemy metadata discovery."""

from app.models.customer import Customer
from app.models.enums import OrderStatus, UserRole
from app.models.menu import MenuCategory, MenuItem
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.restaurant import Restaurant
from app.models.user import User

__all__ = [
    "Customer",
    "MenuCategory",
    "MenuItem",
    "Order",
    "OrderItem",
    "OrderStatus",
    "OrderStatusHistory",
    "Restaurant",
    "User",
    "UserRole",
]
