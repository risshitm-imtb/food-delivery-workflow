"""Tests for concurrent order status updates and optimistic version protection."""

from concurrent.futures import ThreadPoolExecutor
import threading

from fastapi.testclient import TestClient

from app.models.enums import OrderStatus
from app.schemas.order import OrderStatusUpdateRequest
from app.services.order_service import OrderService


def test_stale_expected_version_returns_409_conflict(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    create_res = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": seeded_entities["rest1"].id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": seeded_entities["item1"].id, "quantity": 1}],
        },
    )
    order = create_res.json()
    order_id = order["id"]
    initial_version = order["version"]
    assert initial_version == 1

    # Restaurant confirms using version 1 -> succeeds and bumps version to 2
    confirm_res = client.patch(
        f"/api/orders/{order_id}/status",
        headers=h["rest1"],
        json={"status": "CONFIRMED", "expected_version": initial_version},
    )
    assert confirm_res.status_code == 200
    assert confirm_res.json()["version"] == 2

    # Customer tries to cancel with stale version 1 -> rejected with 409 Conflict
    stale_cancel = client.post(
        f"/api/orders/{order_id}/cancel",
        headers=h["cust1"],
        json={"reason": "Cancel race", "expected_version": initial_version},
    )
    assert stale_cancel.status_code == 409
    assert stale_cancel.json()["code"] == "CONCURRENT_ORDER_UPDATE"


def test_concurrent_competing_transitions_only_one_succeeds(
    client: TestClient, session_factory, seeded_entities: dict
):
    """Simulate two simultaneous transitions (CONFIRMED vs CANCELLED) from PLACED."""
    h = seeded_entities["headers"]
    create_res = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": seeded_entities["rest1"].id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": seeded_entities["item1"].id, "quantity": 1}],
        },
    )
    order_id = create_res.json()["id"]

    rest_user_id = seeded_entities["rest1_user"].id
    cust_user_id = seeded_entities["cust1_user"].id
    barrier = threading.Barrier(2)

    def _run_transition(user_id: int, target: OrderStatus) -> tuple[bool, int | None]:
        from app.repositories.user_repository import UserRepository

        local_db = session_factory()
        try:
            actor = UserRepository.get_by_id(local_db, user_id)
            assert actor is not None
            barrier.wait(timeout=5)
            OrderService.transition_order_status(
                local_db,
                actor,
                order_id,
                OrderStatusUpdateRequest(status=target, expected_version=1),
            )
            return (True, 200)
        except Exception as exc:  # noqa: BLE001
            status_code = getattr(exc, "status_code", None)
            return (False, status_code)
        finally:
            local_db.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        f1 = pool.submit(_run_transition, rest_user_id, OrderStatus.CONFIRMED)
        f2 = pool.submit(_run_transition, cust_user_id, OrderStatus.CANCELLED)
        res1 = f1.result()
        res2 = f2.result()

    outcomes = [res1, res2]
    successes = [o for o in outcomes if o[0] is True]
    conflicts = [o for o in outcomes if o[0] is False and o[1] == 409]

    assert len(successes) == 1
    assert len(conflicts) == 1
