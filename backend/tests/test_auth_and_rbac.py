"""Tests for authentication, registration, and role-based access control."""

from fastapi.testclient import TestClient


def test_register_and_login_customer_flow(client: TestClient):
    reg_res = client.post(
        "/api/auth/register",
        json={
            "email": "newuser@example.com",
            "password": "StrongPassword123!",
            "full_name": "Jordan Lee",
            "phone": "555-0199",
            "role": "CUSTOMER",
            "default_address": "500 Howard St, San Francisco",
        },
    )
    assert reg_res.status_code == 201
    reg_data = reg_res.json()
    assert reg_data["access_token"]
    assert reg_data["user"]["role"] == "CUSTOMER"
    assert reg_data["user"]["customer_id"] is not None

    login_res = client.post(
        "/api/auth/login",
        json={"email": "newuser@example.com", "password": "StrongPassword123!"},
    )
    assert login_res.status_code == 200
    token = login_res.json()["access_token"]

    me_res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me_res.status_code == 200
    assert me_res.json()["email"] == "newuser@example.com"


def test_public_admin_registration_is_rejected(client: TestClient):
    res = client.post(
        "/api/auth/register",
        json={
            "email": "rogue@example.com",
            "password": "StrongPassword123!",
            "full_name": "Rogue Admin",
            "role": "ADMIN",
        },
    )
    assert res.status_code == 403


def test_unauthenticated_order_and_admin_access_rejected(client: TestClient):
    assert client.get("/api/orders").status_code == 401
    assert client.post("/api/orders", json={}).status_code == 401
    assert client.get("/api/admin/dashboard").status_code == 401


def test_rbac_cross_user_and_admin_isolation(client: TestClient, seeded_entities: dict):
    h = seeded_entities["headers"]
    item1 = seeded_entities["item1"]
    rest1 = seeded_entities["rest1"]

    # Customer 1 places an order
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

    # Customer 2 cannot view or cancel Customer 1's order
    assert client.get(f"/api/orders/{order_id}", headers=h["cust2"]).status_code == 403
    assert client.get(f"/api/orders/{order_id}/history", headers=h["cust2"]).status_code == 403
    assert client.post(f"/api/orders/{order_id}/cancel", headers=h["cust2"], json={}).status_code == 403

    # Restaurant 2 cannot view or update Restaurant 1's order
    assert client.get(f"/api/orders/{order_id}", headers=h["rest2"]).status_code == 403
    assert (
        client.patch(
            f"/api/orders/{order_id}/status",
            headers=h["rest2"],
            json={"status": "CONFIRMED"},
        ).status_code
        == 403
    )

    # Customer 1 cannot confirm their own order
    assert (
        client.patch(
            f"/api/orders/{order_id}/status",
            headers=h["cust1"],
            json={"status": "CONFIRMED"},
        ).status_code
        == 403
    )

    # Restaurant cannot place customer orders
    assert (
        client.post(
            "/api/orders",
            headers=h["rest1"],
            json={
                "restaurant_id": rest1.id,
                "delivery_address": "10 Bistro Way",
                "items": [{"menu_item_id": item1.id, "quantity": 1}],
            },
        ).status_code
        == 403
    )

    # Non-admin cannot access admin endpoints
    assert client.get("/api/admin/dashboard", headers=h["cust1"]).status_code == 403
    assert client.get("/api/admin/orders", headers=h["rest1"]).status_code == 403
    assert client.get("/api/admin/statistics", headers=h["cust1"]).status_code == 403
