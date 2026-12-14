"""Idempotent demonstration data seeder for local evaluation and onboarding."""

from datetime import datetime, timedelta, timezone
from decimal import Decimal
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.customer import Customer
from app.models.enums import OrderStatus, UserRole
from app.models.menu import MenuCategory, MenuItem
from app.models.order import Order, OrderItem, OrderStatusHistory
from app.models.restaurant import Restaurant
from app.models.user import User

logger = logging.getLogger(__name__)


def _build_order(
    *,
    order_number: str,
    customer: Customer,
    customer_user: User,
    restaurant: Restaurant,
    restaurant_user: User,
    items_spec: list[tuple[MenuItem, int]],
    delivery_address: str,
    customer_notes: str | None,
    status_steps: list[tuple[OrderStatus, User, str]],
    created_offset_minutes: int,
    cancellation_reason: str | None = None,
) -> Order:
    base_time = datetime.now(timezone.utc) - timedelta(minutes=created_offset_minutes)
    subtotal = Decimal("0.00")
    order_items: list[OrderItem] = []

    for menu_item, qty in items_spec:
        line_total = (Decimal(menu_item.price) * qty).quantize(Decimal("0.01"))
        subtotal += line_total
        order_items.append(
            OrderItem(
                menu_item_id=menu_item.id,
                item_name_snapshot=menu_item.name,
                unit_price_snapshot=Decimal(menu_item.price),
                quantity=qty,
                line_total=line_total,
            )
        )

    delivery_fee = Decimal(restaurant.delivery_fee)
    tax_amount = (subtotal * Decimal("0.08")).quantize(Decimal("0.01"))
    total_amount = (subtotal + delivery_fee + tax_amount).quantize(Decimal("0.01"))

    final_status = status_steps[-1][0]
    last_updated = base_time + timedelta(minutes=(len(status_steps) - 1) * 6)

    order = Order(
        order_number=order_number,
        customer_id=customer.id,
        restaurant_id=restaurant.id,
        status=final_status,
        subtotal_amount=subtotal,
        delivery_fee=delivery_fee,
        tax_amount=tax_amount,
        total_amount=total_amount,
        delivery_address=delivery_address,
        customer_notes=customer_notes,
        cancellation_reason=cancellation_reason,
        estimated_delivery_at=base_time + timedelta(minutes=restaurant.estimated_prep_minutes + 15),
        version=len(status_steps),
        created_at=base_time,
        updated_at=last_updated,
        items=order_items,
    )

    prev_status = None
    for idx, (step_status, actor, note) in enumerate(status_steps):
        step_time = base_time + timedelta(minutes=idx * 6)
        order.status_history.append(
            OrderStatusHistory(
                from_status=prev_status,
                to_status=step_status,
                changed_by_user_id=actor.id,
                changed_by_role=actor.role.value,
                note=note,
                created_at=step_time,
            )
        )
        prev_status = step_status

    return order


def ensure_dedicated_demo_accounts(db: Session) -> None:
    """Idempotently ensure the three dedicated demonstration accounts exist (non-production only)."""
    from app.core.config import get_settings

    if get_settings().APP_ENV.lower() == "production":
        logger.info("Skipping dedicated demo account seeding in production environment.")
        return

    # 1. Dedicated Demo Customer
    demo_customer_user = db.scalar(
        select(User).where(User.email == "customer@pulsebite.demo")
    )
    if demo_customer_user is None:
        demo_customer_user = User(
            email="customer@pulsebite.demo",
            hashed_password=hash_password("PulseCustomer@2026"),
            full_name="Demo Customer",
            phone="+1-555-0190",
            role=UserRole.CUSTOMER,
        )
        db.add(demo_customer_user)
        db.flush()
        db.add(
            Customer(
                user_id=demo_customer_user.id,
                default_address="742 Evergreen Terrace, Apt 4B, San Francisco, CA 94107",
            )
        )
        logger.info("Created dedicated demo customer account: customer@pulsebite.demo")

    # 2. Dedicated Demo Restaurant
    demo_restaurant_user = db.scalar(
        select(User).where(User.email == "restaurant@pulsebite.demo")
    )
    if demo_restaurant_user is None:
        demo_restaurant_user = User(
            email="restaurant@pulsebite.demo",
            hashed_password=hash_password("PulseRestaurant@2026"),
            full_name="Demo Restaurant Operator",
            phone="+1-555-0290",
            role=UserRole.RESTAURANT,
        )
        db.add(demo_restaurant_user)
        db.flush()

        demo_rest = Restaurant(
            owner_user_id=demo_restaurant_user.id,
            name="PulseBite Demo Kitchen",
            description="Dedicated demonstration kitchen for live order workflow evaluation.",
            cuisine_type="Modern American",
            address="500 Howard St, San Francisco, CA",
            phone="+1-555-0290",
            image_url="https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=900&q=80",
            rating=Decimal("4.85"),
            estimated_prep_minutes=18,
            delivery_fee=Decimal("2.99"),
            is_open=True,
        )
        db.add(demo_rest)
        db.flush()

        demo_cat = MenuCategory(
            restaurant_id=demo_rest.id,
            name="Chef's Specials",
            display_order=1,
        )
        db.add(demo_cat)
        db.flush()

        db.add_all(
            [
                MenuItem(
                    restaurant_id=demo_rest.id,
                    category_id=demo_cat.id,
                    name="Truffle Smash Burger",
                    description="Double dry-aged beef patty, aged cheddar, black truffle aioli, brioche bun.",
                    price=Decimal("16.50"),
                    is_available=True,
                    is_vegetarian=False,
                ),
                MenuItem(
                    restaurant_id=demo_rest.id,
                    category_id=demo_cat.id,
                    name="Crispy Harvest Bowl",
                    description="Roasted sweet potato, farro, avocado, charred broccolini, tahini-lemon dressing.",
                    price=Decimal("14.50"),
                    is_available=True,
                    is_vegetarian=True,
                ),
            ]
        )
        logger.info("Created dedicated demo restaurant account: restaurant@pulsebite.demo")

    # 3. Dedicated Demo Admin
    demo_admin_user = db.scalar(
        select(User).where(User.email == "admin@pulsebite.demo")
    )
    if demo_admin_user is None:
        demo_admin_user = User(
            email="admin@pulsebite.demo",
            hashed_password=hash_password("PulseAdmin@2026"),
            full_name="Demo Administrator",
            phone="+1-555-0390",
            role=UserRole.ADMIN,
        )
        db.add(demo_admin_user)
        logger.info("Created dedicated demo admin account: admin@pulsebite.demo")

    db.commit()


def seed_demo_data(db: Session) -> None:
    """Populate realistic restaurants, menus, users, and orders if the database is empty."""
    ensure_dedicated_demo_accounts(db)
    existing_restaurant = db.scalar(select(Restaurant.id).where(Restaurant.name == "Ember & Hearth").limit(1))
    if existing_restaurant is not None:
        return

    logger.info("Seeding demonstration data into database...")

    # 1. Users
    admin_user = User(
        email="admin@pulsebite.io",
        hashed_password=hash_password("Admin123!"),
        full_name="Elena Vance",
        phone="+1-555-0100",
        role=UserRole.ADMIN,
    )
    customer1_user = User(
        email="alex@customer.io",
        hashed_password=hash_password("Customer123!"),
        full_name="Alex Rivera",
        phone="+1-555-0142",
        role=UserRole.CUSTOMER,
    )
    customer2_user = User(
        email="maya@customer.io",
        hashed_password=hash_password("Customer123!"),
        full_name="Maya Chen",
        phone="+1-555-0188",
        role=UserRole.CUSTOMER,
    )
    owner1_user = User(
        email="owner@emberhearth.io",
        hashed_password=hash_password("Restaurant123!"),
        full_name="Marco Rossi",
        phone="+1-555-0210",
        role=UserRole.RESTAURANT,
    )
    owner2_user = User(
        email="owner@kuroramen.io",
        hashed_password=hash_password("Restaurant123!"),
        full_name="Kenji Takahashi",
        phone="+1-555-0220",
        role=UserRole.RESTAURANT,
    )
    owner3_user = User(
        email="owner@saffronsalt.io",
        hashed_password=hash_password("Restaurant123!"),
        full_name="Priya Kapoor",
        phone="+1-555-0230",
        role=UserRole.RESTAURANT,
    )
    db.add_all(
        [
            admin_user,
            customer1_user,
            customer2_user,
            owner1_user,
            owner2_user,
            owner3_user,
        ]
    )
    db.flush()

    customer1 = Customer(
        user_id=customer1_user.id,
        default_address="742 Evergreen Terrace, Apt 4B, San Francisco, CA 94107",
    )
    customer2 = Customer(
        user_id=customer2_user.id,
        default_address="215 Market Street, Suite 12, San Francisco, CA 94105",
    )
    db.add_all([customer1, customer2])
    db.flush()

    # 2. Restaurants
    r1 = Restaurant(
        owner_user_id=owner1_user.id,
        name="Ember & Hearth",
        description="Wood-fired Neapolitan sourdough pizzas, house-made pastas, and charred seasonal vegetables.",
        cuisine_type="Italian",
        address="418 Valencia St, San Francisco, CA",
        phone="+1-555-0210",
        image_url="https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=80",
        rating=Decimal("4.85"),
        estimated_prep_minutes=22,
        delivery_fee=Decimal("2.99"),
        is_open=True,
    )
    r2 = Restaurant(
        owner_user_id=owner2_user.id,
        name="Kuro Ramen House",
        description="18-hour tonkotsu broths, hand-pulled alkaline noodles, crisp gyoza, and Japanese small plates.",
        cuisine_type="Japanese",
        address="890 Clement St, San Francisco, CA",
        phone="+1-555-0220",
        image_url="https://images.unsplash.com/photo-1569718212165-3a8278d5f624?auto=format&fit=crop&w=900&q=80",
        rating=Decimal("4.78"),
        estimated_prep_minutes=18,
        delivery_fee=Decimal("3.49"),
        is_open=True,
    )
    r3 = Restaurant(
        owner_user_id=owner3_user.id,
        name="Saffron & Salt",
        description="Contemporary regional Indian kitchen featuring slow-simmered curries, tandoor skewers, and garlic naan.",
        cuisine_type="Indian",
        address="1204 Polk St, San Francisco, CA",
        phone="+1-555-0230",
        image_url="https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80",
        rating=Decimal("4.90"),
        estimated_prep_minutes=25,
        delivery_fee=Decimal("2.49"),
        is_open=True,
    )
    db.add_all([r1, r2, r3])
    db.flush()

    # 3. Categories & Menu Items
    r1_c1 = MenuCategory(restaurant_id=r1.id, name="Wood-Fired Pizzas", display_order=1)
    r1_c2 = MenuCategory(restaurant_id=r1.id, name="Handmade Pastas", display_order=2)
    r1_c3 = MenuCategory(restaurant_id=r1.id, name="Sides & Desserts", display_order=3)

    r2_c1 = MenuCategory(restaurant_id=r2.id, name="Signature Ramen", display_order=1)
    r2_c2 = MenuCategory(restaurant_id=r2.id, name="Izakaya Starters", display_order=2)
    r2_c3 = MenuCategory(restaurant_id=r2.id, name="Beverages", display_order=3)

    r3_c1 = MenuCategory(restaurant_id=r3.id, name="Chef's Curries", display_order=1)
    r3_c2 = MenuCategory(restaurant_id=r3.id, name="Tandoor & Breads", display_order=2)
    r3_c3 = MenuCategory(restaurant_id=r3.id, name="Accompaniments", display_order=3)

    db.add_all([r1_c1, r1_c2, r1_c3, r2_c1, r2_c2, r2_c3, r3_c1, r3_c2, r3_c3])
    db.flush()

    r1_items = [
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c1.id,
            name="Margherita Bufala",
            description="San Marzano DOP tomato, fior di latte mozzarella, fresh basil, and cold-pressed olive oil.",
            price=Decimal("16.50"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c1.id,
            name="Hot Honey Diavola",
            description="Crispy cup-and-char pepperoni, Calabrian chili oil, aged provolone, wildflower hot honey.",
            price=Decimal("19.00"),
            is_available=True,
            is_vegetarian=False,
        ),
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c2.id,
            name="Truffle Cacio e Pepe",
            description="Bronze-die tonnarelli tossed with 24-month Parmigiano, cracked Sarawak pepper, and black truffle.",
            price=Decimal("21.00"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c2.id,
            name="Short Rib Ragù Rigatoni",
            description="10-hour braised beef short rib in Barolo tomato reduction over fresh rigatoni.",
            price=Decimal("23.50"),
            is_available=True,
            is_vegetarian=False,
        ),
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c3.id,
            name="Roasted Garlic Focaccia",
            description="Sea-salt rosemary sourdough focaccia served warm with whipped ricotta.",
            price=Decimal("8.50"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r1.id,
            category_id=r1_c3.id,
            name="Pistachio Tiramisu",
            description="Espresso-soaked savoiardi layered with mascarpone cream and roasted Bronte pistachios.",
            price=Decimal("10.00"),
            is_available=False,
            is_vegetarian=True,
        ),
    ]

    r2_items = [
        MenuItem(
            restaurant_id=r2.id,
            category_id=r2_c1.id,
            name="Black Garlic Tonkotsu",
            description="Rich pork bone broth, charred chashu belly, ajitama egg, wood ear mushrooms, mayu oil.",
            price=Decimal("18.50"),
            is_available=True,
            is_vegetarian=False,
        ),
        MenuItem(
            restaurant_id=r2.id,
            category_id=r2_c1.id,
            name="Spicy Miso Tare Ramen",
            description="Red & white Hokkaido miso, chili rayu, sweet corn, bamboo shoots, scallions.",
            price=Decimal("17.50"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r2.id,
            category_id=r2_c2.id,
            name="Crispy Pork Gyoza (6 pcs)",
            description="Pan-seared dumplings with ginger-soy dipping tare.",
            price=Decimal("9.50"),
            is_available=True,
            is_vegetarian=False,
        ),
        MenuItem(
            restaurant_id=r2.id,
            category_id=r2_c2.id,
            name="Togarashi Edamame",
            description="Steamed soybeans tossed in smoked sea salt and seven-spice citrus chili.",
            price=Decimal("6.50"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r2.id,
            category_id=r2_c3.id,
            name="Yuzu Sparkling Lemonade",
            description="Cold-pressed Japanese yuzu citrus with sparkling mineral water.",
            price=Decimal("5.50"),
            is_available=True,
            is_vegetarian=True,
        ),
    ]

    r3_items = [
        MenuItem(
            restaurant_id=r3.id,
            category_id=r3_c1.id,
            name="Smoked Butter Chicken",
            description="Charred tandoori chicken simmered in velvety spiced tomato-fenugreek gravy.",
            price=Decimal("19.50"),
            is_available=True,
            is_vegetarian=False,
        ),
        MenuItem(
            restaurant_id=r3.id,
            category_id=r3_c1.id,
            name="Palak Paneer",
            description="House-pressed paneer cubes folded into slow-cooked spinach, garlic, and roasted cumin.",
            price=Decimal("17.00"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r3.id,
            category_id=r3_c2.id,
            name="Garlic Chili Naan",
            description="Blistered clay-oven flatbread brushed with cultured butter, roasted garlic, and cilantro.",
            price=Decimal("4.75"),
            is_available=True,
            is_vegetarian=True,
        ),
        MenuItem(
            restaurant_id=r3.id,
            category_id=r3_c3.id,
            name="Saffron Basmati Rice",
            description="Aged long-grain basmati steamed with Kashmir saffron threads and whole cardamom.",
            price=Decimal("5.00"),
            is_available=True,
            is_vegetarian=True,
        ),
    ]

    db.add_all(r1_items + r2_items + r3_items)
    db.flush()

    # 4. Realistic Orders across workflow lifecycle
    orders = [
        # Active PLACED order for Alex at Ember & Hearth
        _build_order(
            order_number="ORD-20261214-A101",
            customer=customer1,
            customer_user=customer1_user,
            restaurant=r1,
            restaurant_user=owner1_user,
            items_spec=[(r1_items[1], 1), (r1_items[4], 1)],
            delivery_address=customer1.default_address or "742 Evergreen Terrace, SF",
            customer_notes="Please ring doorbell twice.",
            status_steps=[
                (OrderStatus.PLACED, customer1_user, "Order placed by customer."),
            ],
            created_offset_minutes=8,
        ),
        # Active PREPARING order for Alex at Kuro Ramen House
        _build_order(
            order_number="ORD-20261214-B204",
            customer=customer1,
            customer_user=customer1_user,
            restaurant=r2,
            restaurant_user=owner2_user,
            items_spec=[(r2_items[0], 1), (r2_items[2], 1), (r2_items[4], 1)],
            delivery_address=customer1.default_address or "742 Evergreen Terrace, SF",
            customer_notes="Extra chili oil on the side.",
            status_steps=[
                (OrderStatus.PLACED, customer1_user, "Order placed by customer."),
                (OrderStatus.CONFIRMED, owner2_user, "Accepted by kitchen."),
                (OrderStatus.PREPARING, owner2_user, "Broth and noodles on the line."),
            ],
            created_offset_minutes=22,
        ),
        # Active READY_FOR_PICKUP order for Maya at Ember & Hearth
        _build_order(
            order_number="ORD-20261214-C309",
            customer=customer2,
            customer_user=customer2_user,
            restaurant=r1,
            restaurant_user=owner1_user,
            items_spec=[(r1_items[0], 2), (r1_items[2], 1)],
            delivery_address=customer2.default_address or "215 Market St, SF",
            customer_notes=None,
            status_steps=[
                (OrderStatus.PLACED, customer2_user, "Order placed by customer."),
                (OrderStatus.CONFIRMED, owner1_user, "Confirmed by Ember & Hearth."),
                (OrderStatus.PREPARING, owner1_user, "Wood-fired oven baking."),
                (OrderStatus.READY_FOR_PICKUP, owner1_user, "Boxed and waiting at pass."),
            ],
            created_offset_minutes=35,
        ),
        # Active OUT_FOR_DELIVERY order for Maya at Saffron & Salt
        _build_order(
            order_number="ORD-20261214-D412",
            customer=customer2,
            customer_user=customer2_user,
            restaurant=r3,
            restaurant_user=owner3_user,
            items_spec=[(r3_items[0], 1), (r3_items[2], 2), (r3_items[3], 1)],
            delivery_address=customer2.default_address or "215 Market St, SF",
            customer_notes="Leave with lobby concierge.",
            status_steps=[
                (OrderStatus.PLACED, customer2_user, "Order placed by customer."),
                (OrderStatus.CONFIRMED, owner3_user, "Order accepted."),
                (OrderStatus.PREPARING, owner3_user, "Preparing curry and fresh naan."),
                (OrderStatus.READY_FOR_PICKUP, owner3_user, "Packed for courier."),
                (OrderStatus.PICKED_UP, owner3_user, "Handed off to courier."),
                (OrderStatus.OUT_FOR_DELIVERY, owner3_user, "Courier en route to Market St."),
            ],
            created_offset_minutes=48,
        ),
        # Completed DELIVERED order for Alex at Ember & Hearth
        _build_order(
            order_number="ORD-20261213-E501",
            customer=customer1,
            customer_user=customer1_user,
            restaurant=r1,
            restaurant_user=owner1_user,
            items_spec=[(r1_items[3], 1), (r1_items[4], 1)],
            delivery_address=customer1.default_address or "742 Evergreen Terrace, SF",
            customer_notes=None,
            status_steps=[
                (OrderStatus.PLACED, customer1_user, "Order placed by customer."),
                (OrderStatus.CONFIRMED, owner1_user, "Accepted by kitchen."),
                (OrderStatus.PREPARING, owner1_user, "Cooking pasta."),
                (OrderStatus.READY_FOR_PICKUP, owner1_user, "Ready at counter."),
                (OrderStatus.PICKED_UP, owner1_user, "Picked up by courier."),
                (OrderStatus.OUT_FOR_DELIVERY, owner1_user, "On the way."),
                (OrderStatus.DELIVERED, owner1_user, "Delivered to customer."),
            ],
            created_offset_minutes=1440,
        ),
        # Completed DELIVERED order for Maya at Kuro Ramen House
        _build_order(
            order_number="ORD-20261213-F618",
            customer=customer2,
            customer_user=customer2_user,
            restaurant=r2,
            restaurant_user=owner2_user,
            items_spec=[(r2_items[1], 2), (r2_items[3], 1)],
            delivery_address=customer2.default_address or "215 Market St, SF",
            customer_notes=None,
            status_steps=[
                (OrderStatus.PLACED, customer2_user, "Order placed by customer."),
                (OrderStatus.CONFIRMED, owner2_user, "Confirmed."),
                (OrderStatus.PREPARING, owner2_user, "Cooking ramen."),
                (OrderStatus.READY_FOR_PICKUP, owner2_user, "Packed."),
                (OrderStatus.PICKED_UP, owner2_user, "Courier picked up."),
                (OrderStatus.OUT_FOR_DELIVERY, owner2_user, "Out for delivery."),
                (OrderStatus.DELIVERED, owner2_user, "Delivered."),
            ],
            created_offset_minutes=1680,
        ),
        # Cancelled order for Alex at Saffron & Salt
        _build_order(
            order_number="ORD-20261212-G777",
            customer=customer1,
            customer_user=customer1_user,
            restaurant=r3,
            restaurant_user=owner3_user,
            items_spec=[(r3_items[1], 1), (r3_items[2], 1)],
            delivery_address=customer1.default_address or "742 Evergreen Terrace, SF",
            customer_notes=None,
            status_steps=[
                (OrderStatus.PLACED, customer1_user, "Order placed by customer."),
                (OrderStatus.CANCELLED, customer1_user, "Changed dinner plans."),
            ],
            created_offset_minutes=2880,
            cancellation_reason="Changed dinner plans.",
        ),
    ]

    db.add_all(orders)
    db.commit()
    logger.info("Seeded %d restaurants and %d demonstration orders.", 3, len(orders))


if __name__ == "__main__":
    from app.core.database import Base, SessionLocal, engine
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
    session = SessionLocal()
    try:
        seed_demo_data(session)
        print("Database initialized and demonstration accounts seeded.")
    finally:
        session.close()
