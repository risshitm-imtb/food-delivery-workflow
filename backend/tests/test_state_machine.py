"""Comprehensive unit tests for the centralized OrderStateMachine."""

import pytest

from app.core.exceptions import ForbiddenError, InvalidOrderTransitionError
from app.models.enums import OrderStatus, UserRole
from app.services.order_state_machine import OrderStateMachine


def test_happy_path_workflow_sequence_transitions():
    sequence = OrderStateMachine.WORKFLOW_SEQUENCE
    for current, nxt in zip(sequence, sequence[1:]):
        OrderStateMachine.validate_transition(current, nxt, UserRole.RESTAURANT)
        OrderStateMachine.validate_transition(current, nxt, UserRole.ADMIN)


@pytest.mark.parametrize(
    "current,target",
    [
        (OrderStatus.PLACED, OrderStatus.PREPARING),
        (OrderStatus.PLACED, OrderStatus.READY_FOR_PICKUP),
        (OrderStatus.PLACED, OrderStatus.DELIVERED),
        (OrderStatus.CONFIRMED, OrderStatus.READY_FOR_PICKUP),
        (OrderStatus.CONFIRMED, OrderStatus.PICKED_UP),
        (OrderStatus.PREPARING, OrderStatus.CONFIRMED),
        (OrderStatus.PREPARING, OrderStatus.PICKED_UP),
        (OrderStatus.PREPARING, OrderStatus.DELIVERED),
        (OrderStatus.READY_FOR_PICKUP, OrderStatus.PREPARING),
        (OrderStatus.READY_FOR_PICKUP, OrderStatus.DELIVERED),
        (OrderStatus.PICKED_UP, OrderStatus.DELIVERED),
        (OrderStatus.OUT_FOR_DELIVERY, OrderStatus.PICKED_UP),
    ],
)
def test_invalid_transitions_raise_conflict(current: OrderStatus, target: OrderStatus):
    with pytest.raises(InvalidOrderTransitionError) as exc_info:
        OrderStateMachine.validate_transition(current, target, UserRole.ADMIN)
    assert exc_info.value.status_code == 409


@pytest.mark.parametrize("terminal_state", [OrderStatus.DELIVERED, OrderStatus.CANCELLED])
@pytest.mark.parametrize("target", list(OrderStatus))
def test_terminal_states_reject_all_transitions(terminal_state: OrderStatus, target: OrderStatus):
    assert OrderStateMachine.is_terminal(terminal_state) is True
    assert OrderStateMachine.get_allowed_next_statuses(terminal_state) == []
    with pytest.raises(InvalidOrderTransitionError) as exc_info:
        OrderStateMachine.validate_transition(terminal_state, target, UserRole.ADMIN)
    assert exc_info.value.status_code == 409


@pytest.mark.parametrize(
    "status,expected",
    [
        (OrderStatus.PLACED, True),
        (OrderStatus.CONFIRMED, True),
        (OrderStatus.PREPARING, False),
        (OrderStatus.READY_FOR_PICKUP, False),
        (OrderStatus.PICKED_UP, False),
        (OrderStatus.OUT_FOR_DELIVERY, False),
        (OrderStatus.DELIVERED, False),
        (OrderStatus.CANCELLED, False),
    ],
)
def test_cancellation_eligibility(status: OrderStatus, expected: bool):
    assert OrderStateMachine.can_cancel(status) is expected
    if expected:
        OrderStateMachine.validate_transition(status, OrderStatus.CANCELLED, UserRole.CUSTOMER)
    else:
        with pytest.raises(InvalidOrderTransitionError):
            OrderStateMachine.validate_transition(status, OrderStatus.CANCELLED, UserRole.CUSTOMER)


def test_customer_cannot_advance_kitchen_or_delivery_states():
    with pytest.raises(ForbiddenError) as exc_info:
        OrderStateMachine.validate_transition(
            OrderStatus.PLACED, OrderStatus.CONFIRMED, UserRole.CUSTOMER
        )
    assert exc_info.value.status_code == 403

    with pytest.raises(ForbiddenError):
        OrderStateMachine.validate_transition(
            OrderStatus.CONFIRMED, OrderStatus.PREPARING, UserRole.CUSTOMER
        )


def test_exhaustive_transition_matrix():
    """Verify every (current, target) pair either matches ALLOWED_TRANSITIONS or raises 409."""
    for current in OrderStatus:
        allowed = set(OrderStateMachine.ALLOWED_TRANSITIONS[current])
        for target in OrderStatus:
            if target in allowed:
                OrderStateMachine.validate_transition(current, target, UserRole.ADMIN)
            else:
                with pytest.raises(InvalidOrderTransitionError):
                    OrderStateMachine.validate_transition(current, target, UserRole.ADMIN)
