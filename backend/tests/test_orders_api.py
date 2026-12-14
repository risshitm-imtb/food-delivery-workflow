"""End-to-end tests for order creation, pricing, state machine API enforcement, and history."""

from decimal import Decimal

from fastapi.testclient import TestClient


def test_create_order_and_backend_price_calculation(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    rest1 = seeded_entities["rest1"]
    item1 = seeded_entities["item1"]  # $15.00
    item2 = seeded_entities["item2"]  # $20.00

    # Even if a client sends extra untrusted price fields, backend ignores them and computes from DB
    res = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St, Apt 2",
            "customer_notes": "No cutlery needed",
            "items": [
                {"menu_item_id": item1.id, "quantity": 2, "unit_price": 0.01},
                {"menu_item_id": item2.id, "quantity": 1, "total_amount": 1.00},
            ],
        },
    )
    assert res.status_code == 201
    data = res.json()

    # Expected: subtotal = (2 * 15.00) + (1 * 20.00) = 50.00
    # tax (8%) = 4.00, delivery_fee = 3.00 -> total = 57.00
    assert Decimal(str(data["subtotal_amount"])) == Decimal("50.00")
    assert Decimal(str(data["tax_amount"])) == Decimal("4.00")
    assert Decimal(str(data["delivery_fee"])) == Decimal("3.00")
    assert Decimal(str(data["total_amount"])) == Decimal("57.00")
    assert data["status"] == "PLACED"
    assert len(data["items"]) == 2
    assert len(data["status_history"]) == 1
    assert data["status_history"][0]["from_status"] is None
    assert data["status_history"][0]["to_status"] == "PLACED"


def test_unavailable_item_or_cross_restaurant_item_rejected(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    rest1 = seeded_entities["rest1"]

    res_unavailable = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": seeded_entities["item_unavailable"].id, "quantity": 1}],
        },
    )
    assert res_unavailable.status_code == 409

    res_wrong_rest = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": seeded_entities["item_other_rest"].id, "quantity": 1}],
        },
    )
    assert res_wrong_rest.status_code == 400


def test_full_valid_lifecycle_and_audit_history(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    rest1 = seeded_entities["rest1"]
    item1 = seeded_entities["item1"]

    create_res = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": item1.id, "quantity": 1}],
        },
    )
    assert create_res.status_code == 201
    order_id = create_res.json()["id"]

    transitions = [
        ("CONFIRMED", "Kitchen accepted order"),
        ("PREPARING", "In wood-fired oven"),
        ("READY_FOR_PICKUP", "Packed and ready"),
        ("PICKED_UP", "Courier picked up"),
        ("OUT_FOR_DELIVERY", "En route"),
        ("DELIVERED", "Left at front door"),
    ]

    for next_status, note in transitions:
        res = client.patch(
            f"/api/orders/{order_id}/status",
            headers=h["rest1"],
            json={"status": next_status, "note": note},
        )
        assert res.status_code == 200
        assert res.json()["status"] == next_status

    # Verify terminal state DELIVERED rejects further transitions with 409 Conflict
    invalid_after_delivered = client.patch(
        f"/api/orders/{order_id}/status",
        headers=h["admin"],
        json={"status": "CANCELLED"},
    )
    assert invalid_after_delivered.status_code == 409

    # Verify complete chronological status history
    history_res = client.get(f"/api/orders/{order_id}/history", headers=h["cust1"])
    assert history_res.status_code == 200
    history = history_res.json()
    assert [entry["to_status"] for entry in history] == [
        "PLACED",
        "CONFIRMED",
        "PREPARING",
        "READY_FOR_PICKUP",
        "PICKED_UP",
        "OUT_FOR_DELIVERY",
        "DELIVERED",
    ]
    assert history[0]["from_status"] is None
    assert history[1]["from_status"] == "PLACED"
    assert history[-1]["note"] == "Left at front door"


def test_invalid_transition_returns_409(client: TestClient, seeded_entities: dict):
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

    # Cannot skip CONFIRMED and go directly PLACED -> PREPARING
    res = client.patch(
        f"/api/orders/{order_id}/status",
        headers=h["rest1"],
        json={"status": "PREPARING"},
    )
    assert res.status_code == 409
    assert res.json()["code"] == "INVALID_ORDER_TRANSITION"


def test_cancellation_restrictions_and_terminal_enforcement(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    rest1 = seeded_entities["rest1"]
    item1 = seeded_entities["item1"]

    # Order A: cancel from CONFIRMED succeeds
    order_a = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": item1.id, "quantity": 1}],
        },
    ).json()
    client.patch(
        f"/api/orders/{order_a['id']}/status",
        headers=h["rest1"],
        json={"status": "CONFIRMED"},
    )
    cancel_res = client.post(
        f"/api/orders/{order_a['id']}/cancel",
        headers=h["cust1"],
        json={"reason": "Ordered wrong item"},
    )
    assert cancel_res.status_code == 200
    assert cancel_res.json()["status"] == "CANCELLED"
    assert cancel_res.json()["is_terminal"] is True

    # Cannot transition out of CANCELLED terminal state
    after_cancel = client.patch(
        f"/api/orders/{order_a['id']}/status",
        headers=h["rest1"],
        json={"status": "CONFIRMED"},
    )
    assert after_cancel.status_code == 409

    # Order B: once PREPARING, cancellation is rejected with 409
    order_b = client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": rest1.id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": item1.id, "quantity": 1}],
        },
    ).json()
    client.patch(
        f"/api/orders/{order_b['id']}/status",
        headers=h["rest1"],
        json={"status": "CONFIRMED"},
    )
    client.patch(
        f"/api/orders/{order_b['id']}/status",
        headers=h["rest1"],
        json={"status": "PREPARING"},
    )
    late_cancel = client.post(
        f"/api/orders/{order_b['id']}/cancel",
        headers=h["cust1"],
        json={"reason": "Too late"},
    )
    assert late_cancel.status_code == 409


def test_non_existent_order_returns_404(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    assert client.get("/api/orders/999999", headers=h["cust1"]).status_code == 404
    assert client.get("/api/orders/999999/history", headers=h["cust1"]).status_code == 404
    assert (
        client.patch(
            "/api/orders/999999/status",
            headers=h["rest1"],
            json={"status": "CONFIRMED"},
        ).status_code
        == 404
    )
    assert client.post("/api/orders/999999/cancel", headers=h["cust1"], json={}).status_code == 404


def test_admin_dashboard_and_statistics_reflect_real_orders(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    client.post(
        "/api/orders",
        headers=h["cust1"],
        json={
            "restaurant_id": seeded_entities["rest1"].id,
            "delivery_address": "100 Main St",
            "items": [{"menu_item_id": seeded_entities["item1"].id, "quantity": 2}],
        },
    )

    dash = client.get("/api/admin/dashboard", headers=h["admin"])
    assert dash.status_code == 200
    dash_data = dash.json()
    assert dash_data["total_orders"] == 1
    assert dash_data["active_orders"] == 1
    assert dash_data["total_customers"] == 2
    assert dash_data["total_restaurants"] == 2

    stats = client.get("/api/admin/statistics", headers=h["admin"])
    assert stats.status_code == 200
    assert len(stats.json()["restaurant_performance"]) == 1
