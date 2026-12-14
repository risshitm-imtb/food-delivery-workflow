"""Repository layer for orders and immutable status history."""

from datetime import datetime
from typing import List, Optional

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models.customer import Customer
from app.models.enums import OrderStatus
from app.models.order import Order, OrderStatusHistory


class OrderRepository:
    """Data access helpers for orders and status transition audit records."""

    @staticmethod
    def _base_order_query():
        return select(Order).options(
            joinedload(Order.items),
            joinedload(Order.restaurant),
            joinedload(Order.customer).joinedload(Customer.user),
            joinedload(Order.status_history).joinedload(OrderStatusHistory.changed_by),
        )

    @classmethod
    def get_by_id(cls, db: Session, order_id: int) -> Optional[Order]:
        stmt = cls._base_order_query().where(Order.id == order_id)
        return db.scalars(stmt).unique().one_or_none()

    @staticmethod
    def get_for_transition(db: Session, order_id: int) -> Optional[Order]:
        """Fetch order row for state transition, acquiring a row lock on PostgreSQL."""
        stmt = select(Order).where(Order.id == order_id)
        if db.bind is not None and db.bind.dialect.name == "postgresql":
            stmt = stmt.with_for_update()
        return db.scalar(stmt)

    @staticmethod
    def atomic_update_status(
        db: Session,
        *,
        order_id: int,
        expected_status: OrderStatus,
        expected_version: int,
        target_status: OrderStatus,
        updated_at: datetime,
        cancellation_reason: Optional[str] = None,
    ) -> bool:
        """Atomically advance status only if current status and optimistic version still match."""
        values: dict = {
            "status": target_status,
            "version": expected_version + 1,
            "updated_at": updated_at,
        }
        if cancellation_reason is not None:
            values["cancellation_reason"] = cancellation_reason

        stmt = (
            update(Order)
            .where(
                Order.id == order_id,
                Order.status == expected_status,
                Order.version == expected_version,
            )
            .values(**values)
        )
        result = db.execute(stmt)
        return (result.rowcount or 0) == 1

    @classmethod
    def list_orders(
        cls,
        db: Session,
        *,
        customer_id: Optional[int] = None,
        restaurant_id: Optional[int] = None,
        status_filter: Optional[OrderStatus] = None,
        limit: Optional[int] = None,
    ) -> List[Order]:
        stmt = cls._base_order_query().order_by(Order.created_at.desc(), Order.id.desc())
        if customer_id is not None:
            stmt = stmt.where(Order.customer_id == customer_id)
        if restaurant_id is not None:
            stmt = stmt.where(Order.restaurant_id == restaurant_id)
        if status_filter is not None:
            stmt = stmt.where(Order.status == status_filter)
        if limit is not None:
            stmt = stmt.limit(limit)
        return list(db.scalars(stmt).unique().all())

    @staticmethod
    def get_history(db: Session, order_id: int) -> List[OrderStatusHistory]:
        stmt = (
            select(OrderStatusHistory)
            .options(joinedload(OrderStatusHistory.changed_by))
            .where(OrderStatusHistory.order_id == order_id)
            .order_by(OrderStatusHistory.created_at.asc(), OrderStatusHistory.id.asc())
        )
        return list(db.scalars(stmt).all())
