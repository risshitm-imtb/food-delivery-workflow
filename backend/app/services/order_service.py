"""Order placement, workflow transition, and audit history service."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal, ROUND_HALF_UP
from typing import Dict, List, Optional
import uuid

from sqlalchemy.orm import Session

from app.core.exceptions import (
    BadRequestError,
    ConcurrentOrderUpdateError,
    ConflictError,
    ForbiddenError,
    NotFoundError,
)
from app.models.enums import OrderStatus, UserRole
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.user import User
from app.repositories.order_repository import OrderRepository
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.order import (
    OrderCancelRequest,
    OrderCreate,
    OrderCustomerSummary,
    OrderDetailRead,
    OrderItemRead,
    OrderRead,
    OrderRestaurantSummary,
    OrderStatusHistoryRead,
    OrderStatusUpdateRequest,
)
from app.services.order_state_machine import OrderStateMachine

TAX_RATE = Decimal("0.08")
CENT = Decimal("0.01")


def _round_money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def _generate_order_number() -> str:
    stamp = datetime.now(timezone.utc).strftime("%Y%m%d")
    suffix = uuid.uuid4().hex[:6].upper()
    return f"ORD-{stamp}-{suffix}"


class OrderService:
    """Orchestrates order creation, state transitions, RBAC checks, and serialization."""

    @staticmethod
    def _ensure_order_access(order: Order, user: User) -> None:
        if user.role == UserRole.ADMIN:
            return
        if user.role == UserRole.CUSTOMER:
            if user.customer_profile is None or order.customer_id != user.customer_profile.id:
                raise ForbiddenError("You can only access your own orders.")
            return
        if user.role == UserRole.RESTAURANT:
            if user.restaurant_profile is None or order.restaurant_id != user.restaurant_profile.id:
                raise ForbiddenError("You can only access orders belonging to your restaurant.")
            return
        raise ForbiddenError("Unauthorized role.")

    @staticmethod
    def _to_history_read(entry: OrderStatusHistory) -> OrderStatusHistoryRead:
        return OrderStatusHistoryRead(
            id=entry.id,
            order_id=entry.order_id,
            from_status=entry.from_status,
            to_status=entry.to_status,
            changed_by_user_id=entry.changed_by_user_id,
            changed_by_name=entry.changed_by.full_name if entry.changed_by else None,
            changed_by_role=entry.changed_by_role,
            note=entry.note,
            created_at=entry.created_at,
        )

    @classmethod
    def to_order_read(cls, order: Order, actor_role: UserRole) -> OrderRead:
        allowed_next = OrderStateMachine.get_allowed_next_statuses(order.status, actor_role)
        customer_summary = None
        if order.customer and order.customer.user:
            customer_summary = OrderCustomerSummary(
                id=order.customer.id,
                full_name=order.customer.user.full_name,
                email=order.customer.user.email,
                phone=order.customer.user.phone,
            )

        restaurant_summary = None
        if order.restaurant:
            restaurant_summary = OrderRestaurantSummary(
                id=order.restaurant.id,
                name=order.restaurant.name,
                cuisine_type=order.restaurant.cuisine_type,
                address=order.restaurant.address,
                phone=order.restaurant.phone,
                image_url=order.restaurant.image_url,
            )

        return OrderRead(
            id=order.id,
            order_number=order.order_number,
            customer_id=order.customer_id,
            restaurant_id=order.restaurant_id,
            status=order.status,
            subtotal_amount=order.subtotal_amount,
            delivery_fee=order.delivery_fee,
            tax_amount=order.tax_amount,
            total_amount=order.total_amount,
            delivery_address=order.delivery_address,
            customer_notes=order.customer_notes,
            cancellation_reason=order.cancellation_reason,
            estimated_delivery_at=order.estimated_delivery_at,
            version=order.version,
            created_at=order.created_at,
            updated_at=order.updated_at,
            customer=customer_summary,
            restaurant=restaurant_summary,
            items=[OrderItemRead.model_validate(item) for item in order.items],
            allowed_next_statuses=allowed_next,
            can_cancel=OrderStateMachine.can_cancel(order.status)
            and OrderStatus.CANCELLED in allowed_next,
            is_terminal=OrderStateMachine.is_terminal(order.status),
        )

    @classmethod
    def to_order_detail(cls, order: Order, actor_role: UserRole) -> OrderDetailRead:
        base = cls.to_order_read(order, actor_role)
        return OrderDetailRead(
            **base.model_dump(),
            status_history=[cls._to_history_read(h) for h in order.status_history],
        )

    @classmethod
    def create_order(cls, db: Session, user: User, payload: OrderCreate) -> OrderDetailRead:
        if user.role != UserRole.CUSTOMER or user.customer_profile is None:
            raise ForbiddenError("Only registered customers can place orders.")

        restaurant = RestaurantRepository.get_by_id(db, payload.restaurant_id)
        if restaurant is None:
            raise NotFoundError(f"Restaurant {payload.restaurant_id} not found.", code="RESTAURANT_NOT_FOUND")
        if not restaurant.is_open:
            raise ConflictError("This restaurant is currently closed and not accepting orders.", code="RESTAURANT_CLOSED")

        # Aggregate quantities by menu_item_id so duplicate items in cart are merged safely
        requested_quantities: Dict[int, int] = {}
        for item in payload.items:
            requested_quantities[item.menu_item_id] = requested_quantities.get(item.menu_item_id, 0) + item.quantity

        menu_items = RestaurantRepository.get_menu_items_by_ids(
            db, restaurant.id, list(requested_quantities.keys())
        )
        menu_map = {m.id: m for m in menu_items}

        missing_ids = [item_id for item_id in requested_quantities if item_id not in menu_map]
        if missing_ids:
            raise BadRequestError(
                f"Menu item(s) {missing_ids} do not belong to restaurant '{restaurant.name}'."
            )

        unavailable = [m.name for m in menu_items if not m.is_available]
        if unavailable:
            raise ConflictError(
                f"Menu item(s) currently unavailable: {', '.join(unavailable)}.",
                code="MENU_ITEM_UNAVAILABLE",
            )

        now = datetime.now(timezone.utc)
        subtotal = Decimal("0.00")
        order_items: List[OrderItem] = []

        for menu_item_id, qty in requested_quantities.items():
            menu_item = menu_map[menu_item_id]
            unit_price = _round_money(Decimal(menu_item.price))
            line_total = _round_money(unit_price * qty)
            subtotal += line_total
            order_items.append(
                OrderItem(
                    menu_item_id=menu_item.id,
                    item_name_snapshot=menu_item.name,
                    unit_price_snapshot=unit_price,
                    quantity=qty,
                    line_total=line_total,
                )
            )

        subtotal = _round_money(subtotal)
        delivery_fee = _round_money(Decimal(restaurant.delivery_fee))
        tax_amount = _round_money(subtotal * TAX_RATE)
        total_amount = _round_money(subtotal + delivery_fee + tax_amount)

        estimated_delivery = now + timedelta(minutes=restaurant.estimated_prep_minutes + 15)

        order = Order(
            order_number=_generate_order_number(),
            customer_id=user.customer_profile.id,
            restaurant_id=restaurant.id,
            status=OrderStatus.PLACED,
            subtotal_amount=subtotal,
            delivery_fee=delivery_fee,
            tax_amount=tax_amount,
            total_amount=total_amount,
            delivery_address=payload.delivery_address.strip(),
            customer_notes=payload.customer_notes.strip() if payload.customer_notes else None,
            estimated_delivery_at=estimated_delivery,
            version=1,
            created_at=now,
            updated_at=now,
        )
        db.add(order)
        db.flush()

        for order_item in order_items:
            order_item.order_id = order.id
            db.add(order_item)

        db.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=None,
                to_status=OrderStatus.PLACED,
                changed_by_user_id=user.id,
                changed_by_role=user.role.value,
                note="Order placed by customer.",
                created_at=now,
            )
        )

        db.commit()
        hydrated = OrderRepository.get_by_id(db, order.id)
        assert hydrated is not None
        return cls.to_order_detail(hydrated, user.role)

    @classmethod
    def list_orders(
        cls,
        db: Session,
        user: User,
        *,
        status_filter: Optional[OrderStatus] = None,
    ) -> List[OrderRead]:
        if user.role == UserRole.CUSTOMER:
            if user.customer_profile is None:
                return []
            orders = OrderRepository.list_orders(
                db, customer_id=user.customer_profile.id, status_filter=status_filter
            )
        elif user.role == UserRole.RESTAURANT:
            if user.restaurant_profile is None:
                return []
            orders = OrderRepository.list_orders(
                db, restaurant_id=user.restaurant_profile.id, status_filter=status_filter
            )
        elif user.role == UserRole.ADMIN:
            orders = OrderRepository.list_orders(db, status_filter=status_filter)
        else:
            raise ForbiddenError("Unauthorized role.")

        return [cls.to_order_read(o, user.role) for o in orders]

    @classmethod
    def get_order_detail(cls, db: Session, user: User, order_id: int) -> OrderDetailRead:
        order = OrderRepository.get_by_id(db, order_id)
        if order is None:
            raise NotFoundError(f"Order {order_id} not found.", code="ORDER_NOT_FOUND")
        cls._ensure_order_access(order, user)
        return cls.to_order_detail(order, user.role)

    @classmethod
    def get_order_history(cls, db: Session, user: User, order_id: int) -> List[OrderStatusHistoryRead]:
        order = OrderRepository.get_by_id(db, order_id)
        if order is None:
            raise NotFoundError(f"Order {order_id} not found.", code="ORDER_NOT_FOUND")
        cls._ensure_order_access(order, user)
        history = OrderRepository.get_history(db, order_id)
        return [cls._to_history_read(h) for h in history]

    @classmethod
    def transition_order_status(
        cls,
        db: Session,
        user: User,
        order_id: int,
        payload: OrderStatusUpdateRequest,
    ) -> OrderDetailRead:
        """Validate and atomically execute an order status transition."""
        order = OrderRepository.get_for_transition(db, order_id)
        if order is None:
            raise NotFoundError(f"Order {order_id} not found.", code="ORDER_NOT_FOUND")

        cls._ensure_order_access(order, user)

        if payload.expected_version is not None and payload.expected_version != order.version:
            raise ConcurrentOrderUpdateError(order_id)

        current_status = order.status
        target_status = payload.status

        # Centralized state machine validation (raises 409 or 403)
        OrderStateMachine.validate_transition(
            current_status=current_status,
            target_status=target_status,
            actor_role=user.role,
        )

        now = datetime.now(timezone.utc)
        cancellation_reason = (
            payload.note.strip()
            if target_status == OrderStatus.CANCELLED and payload.note
            else None
        )

        updated = OrderRepository.atomic_update_status(
            db,
            order_id=order.id,
            expected_status=current_status,
            expected_version=order.version,
            target_status=target_status,
            updated_at=now,
            cancellation_reason=cancellation_reason,
        )
        if not updated:
            db.rollback()
            raise ConcurrentOrderUpdateError(order_id)

        default_note = f"Transitioned from {current_status.value} to {target_status.value}."
        db.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=current_status,
                to_status=target_status,
                changed_by_user_id=user.id,
                changed_by_role=user.role.value,
                note=payload.note.strip() if payload.note else default_note,
                created_at=now,
            )
        )
        db.commit()

        # Expire identity map so refreshed order reflects atomic SQL UPDATE
        db.expire_all()
        refreshed = OrderRepository.get_by_id(db, order_id)
        assert refreshed is not None
        return cls.to_order_detail(refreshed, user.role)

    @classmethod
    def cancel_order(
        cls,
        db: Session,
        user: User,
        order_id: int,
        payload: OrderCancelRequest,
    ) -> OrderDetailRead:
        note = payload.reason.strip() if payload.reason else "Order cancelled."
        return cls.transition_order_status(
            db,
            user,
            order_id,
            OrderStatusUpdateRequest(
                status=OrderStatus.CANCELLED,
                note=note,
                expected_version=payload.expected_version,
            ),
        )
