"""Centralized Order Workflow State Machine.

All order status transition rules, terminal state guards, cancellation eligibility,
and role-level transition permissions live exclusively in this module.
"""

from typing import Dict, FrozenSet, List, Optional, Tuple

from app.core.exceptions import ForbiddenError, InvalidOrderTransitionError
from app.models.enums import OrderStatus, UserRole


class OrderStateMachine:
    """Single source of truth for food delivery order lifecycle transitions."""

    WORKFLOW_SEQUENCE: Tuple[OrderStatus, ...] = (
        OrderStatus.PLACED,
        OrderStatus.CONFIRMED,
        OrderStatus.PREPARING,
        OrderStatus.READY_FOR_PICKUP,
        OrderStatus.PICKED_UP,
        OrderStatus.OUT_FOR_DELIVERY,
        OrderStatus.DELIVERED,
    )

    ALLOWED_TRANSITIONS: Dict[OrderStatus, Tuple[OrderStatus, ...]] = {
        OrderStatus.PLACED: (OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
        OrderStatus.CONFIRMED: (OrderStatus.PREPARING, OrderStatus.CANCELLED),
        OrderStatus.PREPARING: (OrderStatus.READY_FOR_PICKUP,),
        OrderStatus.READY_FOR_PICKUP: (OrderStatus.PICKED_UP,),
        OrderStatus.PICKED_UP: (OrderStatus.OUT_FOR_DELIVERY,),
        OrderStatus.OUT_FOR_DELIVERY: (OrderStatus.DELIVERED,),
        OrderStatus.DELIVERED: (),
        OrderStatus.CANCELLED: (),
    }

    TERMINAL_STATES: FrozenSet[OrderStatus] = frozenset(
        {OrderStatus.DELIVERED, OrderStatus.CANCELLED}
    )

    CANCELLABLE_STATES: FrozenSet[OrderStatus] = frozenset(
        {OrderStatus.PLACED, OrderStatus.CONFIRMED}
    )

    ROLE_ALLOWED_TRANSITIONS: Dict[UserRole, FrozenSet[Tuple[OrderStatus, OrderStatus]]] = {
        UserRole.CUSTOMER: frozenset(
            {
                (OrderStatus.PLACED, OrderStatus.CANCELLED),
                (OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
            }
        ),
        UserRole.RESTAURANT: frozenset(
            {
                (OrderStatus.PLACED, OrderStatus.CONFIRMED),
                (OrderStatus.PLACED, OrderStatus.CANCELLED),
                (OrderStatus.CONFIRMED, OrderStatus.PREPARING),
                (OrderStatus.CONFIRMED, OrderStatus.CANCELLED),
                (OrderStatus.PREPARING, OrderStatus.READY_FOR_PICKUP),
                (OrderStatus.READY_FOR_PICKUP, OrderStatus.PICKED_UP),
                (OrderStatus.PICKED_UP, OrderStatus.OUT_FOR_DELIVERY),
                (OrderStatus.OUT_FOR_DELIVERY, OrderStatus.DELIVERED),
            }
        ),
        UserRole.ADMIN: frozenset(
            (current, target)
            for current, targets in ALLOWED_TRANSITIONS.items()
            for target in targets
        ),
    }

    @classmethod
    def is_terminal(cls, status: OrderStatus) -> bool:
        """Return True if the order status is terminal (no outgoing transitions)."""
        return status in cls.TERMINAL_STATES

    @classmethod
    def can_cancel(cls, status: OrderStatus) -> bool:
        """Return True if an order in this status is eligible for cancellation."""
        return status in cls.CANCELLABLE_STATES

    @classmethod
    def get_allowed_next_statuses(
        cls,
        current_status: OrderStatus,
        actor_role: Optional[UserRole] = None,
    ) -> List[OrderStatus]:
        """Return valid next statuses, optionally filtered by actor role permissions."""
        valid_targets = cls.ALLOWED_TRANSITIONS.get(current_status, ())
        if actor_role is None:
            return list(valid_targets)
        role_pairs = cls.ROLE_ALLOWED_TRANSITIONS.get(actor_role, frozenset())
        return [target for target in valid_targets if (current_status, target) in role_pairs]

    @classmethod
    def validate_transition(
        cls,
        current_status: OrderStatus,
        target_status: OrderStatus,
        actor_role: UserRole,
    ) -> None:
        """Validate state-machine transition and role authorization.

        Raises:
            InvalidOrderTransitionError: HTTP 409 when the transition violates workflow rules.
            ForbiddenError: HTTP 403 when the workflow transition exists but the role cannot perform it.
        """
        allowed_from_current = [s.value for s in cls.ALLOWED_TRANSITIONS.get(current_status, ())]

        if cls.is_terminal(current_status):
            raise InvalidOrderTransitionError(
                current_status=current_status.value,
                target_status=target_status.value,
                allowed_statuses=[],
                reason=(
                    f"Order is in terminal state '{current_status.value}' and cannot "
                    f"transition to '{target_status.value}'."
                ),
            )

        if target_status not in cls.ALLOWED_TRANSITIONS.get(current_status, ()):
            raise InvalidOrderTransitionError(
                current_status=current_status.value,
                target_status=target_status.value,
                allowed_statuses=allowed_from_current,
            )

        role_pairs = cls.ROLE_ALLOWED_TRANSITIONS.get(actor_role, frozenset())
        if (current_status, target_status) not in role_pairs:
            raise ForbiddenError(
                message=(
                    f"Role '{actor_role.value}' is not authorized to transition an order "
                    f"from '{current_status.value}' to '{target_status.value}'."
                ),
                code="ROLE_TRANSITION_FORBIDDEN",
            )
