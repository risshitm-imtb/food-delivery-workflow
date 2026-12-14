"""Pytest fixtures for isolated API and database integration tests."""

from decimal import Decimal
import os
from typing import Generator

# Configure test environment before importing application modules
os.environ.setdefault("DATABASE_URL", "sqlite:///./test_suite.db")
os.environ.setdefault("SEED_DEMO_DATA", "false")
os.environ.setdefault("SECRET_KEY", "test-only-ephemeral-secret-key-0123456789abcdef0123456789abcdef")

from fastapi.testclient import TestClient
import pytest
from sqlalchemy import create_engine, event
from sqlalchemy.orm import Session, sessionmaker

from app.core.database import Base, get_db
from app.core.security import create_access_token, hash_password
from app.main import app
from app.models.customer import Customer
from app.models.enums import UserRole
from app.models.menu import MenuCategory, MenuItem
from app.models.restaurant import Restaurant
from app.models.user import User


@pytest.fixture()
def db_engine(tmp_path):
    """Create a fresh file-backed SQLite database per test so multithreaded concurrency tests share state."""
    db_file = tmp_path / "test_food_delivery.db"
    engine = create_engine(
        f"sqlite:///{db_file}",
        connect_args={"check_same_thread": False},
    )

    @event.listens_for(engine, "connect")
    def _enable_fks(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    Base.metadata.create_all(bind=engine)
    yield engine
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


@pytest.fixture()
def session_factory(db_engine):
    return sessionmaker(bind=db_engine, autoflush=False, autocommit=False, expire_on_commit=False)


@pytest.fixture()
def db(session_factory) -> Generator[Session, None, None]:
    session = session_factory()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture()
def client(session_factory) -> Generator[TestClient, None, None]:
    def _override_get_db() -> Generator[Session, None, None]:
        session = session_factory()
        try:
            yield session
        finally:
            session.close()

    app.dependency_overrides[get_db] = _override_get_db
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def seeded_entities(db: Session) -> dict:
    """Create baseline users, customers, restaurants, and menu items for tests."""
    admin = User(
        email="admin@test.io",
        hashed_password=hash_password("AdminPass123!"),
        full_name="Test Admin",
        role=UserRole.ADMIN,
    )
    cust1_user = User(
        email="cust1@test.io",
        hashed_password=hash_password("CustPass123!"),
        full_name="Customer One",
        role=UserRole.CUSTOMER,
    )
    cust2_user = User(
        email="cust2@test.io",
        hashed_password=hash_password("CustPass123!"),
        full_name="Customer Two",
        role=UserRole.CUSTOMER,
    )
    rest1_user = User(
        email="rest1@test.io",
        hashed_password=hash_password("RestPass123!"),
        full_name="Chef One",
        role=UserRole.RESTAURANT,
    )
    rest2_user = User(
        email="rest2@test.io",
        hashed_password=hash_password("RestPass123!"),
        full_name="Chef Two",
        role=UserRole.RESTAURANT,
    )
    db.add_all([admin, cust1_user, cust2_user, rest1_user, rest2_user])
    db.flush()

    cust1 = Customer(user_id=cust1_user.id, default_address="100 Main St")
    cust2 = Customer(user_id=cust2_user.id, default_address="200 Oak Ave")
    db.add_all([cust1, cust2])
    db.flush()

    rest1 = Restaurant(
        owner_user_id=rest1_user.id,
        name="Test Bistro",
        cuisine_type="Italian",
        address="10 Bistro Way",
        estimated_prep_minutes=20,
        delivery_fee=Decimal("3.00"),
        is_open=True,
    )
    rest2 = Restaurant(
        owner_user_id=rest2_user.id,
        name="Other Kitchen",
        cuisine_type="Japanese",
        address="20 Sushi Blvd",
        estimated_prep_minutes=15,
        delivery_fee=Decimal("2.50"),
        is_open=True,
    )
    db.add_all([rest1, rest2])
    db.flush()

    cat1 = MenuCategory(restaurant_id=rest1.id, name="Mains", display_order=1)
    db.add(cat1)
    db.flush()

    item1 = MenuItem(
        restaurant_id=rest1.id,
        category_id=cat1.id,
        name="Margherita Pizza",
        price=Decimal("15.00"),
        is_available=True,
        is_vegetarian=True,
    )
    item2 = MenuItem(
        restaurant_id=rest1.id,
        category_id=cat1.id,
        name="Truffle Pasta",
        price=Decimal("20.00"),
        is_available=True,
        is_vegetarian=True,
    )
    item_unavailable = MenuItem(
        restaurant_id=rest1.id,
        category_id=cat1.id,
        name="Sold Out Tart",
        price=Decimal("9.00"),
        is_available=False,
        is_vegetarian=True,
    )
    item_other_rest = MenuItem(
        restaurant_id=rest2.id,
        name="Other Ramen",
        price=Decimal("14.00"),
        is_available=True,
        is_vegetarian=False,
    )
    db.add_all([item1, item2, item_unavailable, item_other_rest])
    db.commit()

    return {
        "admin": admin,
        "cust1_user": cust1_user,
        "cust2_user": cust2_user,
        "rest1_user": rest1_user,
        "rest2_user": rest2_user,
        "cust1": cust1,
        "cust2": cust2,
        "rest1": rest1,
        "rest2": rest2,
        "item1": item1,
        "item2": item2,
        "item_unavailable": item_unavailable,
        "item_other_rest": item_other_rest,
        "headers": {
            "admin": {"Authorization": f"Bearer {create_access_token(str(admin.id), admin.role.value)}"},
            "cust1": {"Authorization": f"Bearer {create_access_token(str(cust1_user.id), cust1_user.role.value)}"},
            "cust2": {"Authorization": f"Bearer {create_access_token(str(cust2_user.id), cust2_user.role.value)}"},
            "rest1": {"Authorization": f"Bearer {create_access_token(str(rest1_user.id), rest1_user.role.value)}"},
            "rest2": {"Authorization": f"Bearer {create_access_token(str(rest2_user.id), rest2_user.role.value)}"},
        },
    }
