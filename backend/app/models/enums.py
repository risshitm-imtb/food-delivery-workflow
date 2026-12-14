"""Domain enumerations shared across ORM models, state machine, and schemas."""

from enum import Enum


class UserRole(str, Enum):
    """Application authorization roles."""

    CUSTOMER = "CUSTOMER"
    RESTAURANT = "RESTAURANT"
    ADMIN = "ADMIN"


class OrderStatus(str, Enum):
    """Order lifecycle states enforced by the centralized state machine."""

    PLACED = "PLACED"
    CONFIRMED = "CONFIRMED"
    PREPARING = "PREPARING"
    READY_FOR_PICKUP = "READY_FOR_PICKUP"
    PICKED_UP = "PICKED_UP"
    OUT_FOR_DELIVERY = "OUT_FOR_DELIVERY"
    DELIVERED = "DELIVERED"
    CANCELLED = "CANCELLED"
