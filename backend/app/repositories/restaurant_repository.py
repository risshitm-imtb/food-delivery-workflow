"""Repository layer for restaurants and menus."""

from typing import List, Optional, Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.menu import MenuCategory, MenuItem
from app.models.restaurant import Restaurant


class RestaurantRepository:
    """Data access helpers for restaurants, menu categories, and menu items."""

    @staticmethod
    def list_restaurants(
        db: Session,
        *,
        search: Optional[str] = None,
        cuisine: Optional[str] = None,
        only_open: bool = False,
    ) -> List[Restaurant]:
        stmt = select(Restaurant).order_by(Restaurant.is_open.desc(), Restaurant.rating.desc(), Restaurant.id.asc())
        if only_open:
            stmt = stmt.where(Restaurant.is_open.is_(True))
        if cuisine:
            stmt = stmt.where(func.lower(Restaurant.cuisine_type) == cuisine.strip().lower())
        if search:
            term = f"%{search.strip().lower()}%"
            stmt = stmt.where(
                func.lower(Restaurant.name).like(term)
                | func.lower(Restaurant.cuisine_type).like(term)
                | func.lower(Restaurant.description).like(term)
            )
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_by_id(db: Session, restaurant_id: int) -> Optional[Restaurant]:
        return db.scalar(select(Restaurant).where(Restaurant.id == restaurant_id))

    @staticmethod
    def get_by_owner_user_id(db: Session, user_id: int) -> Optional[Restaurant]:
        return db.scalar(select(Restaurant).where(Restaurant.owner_user_id == user_id))

    @staticmethod
    def count_restaurants(db: Session) -> int:
        return db.scalar(select(func.count(Restaurant.id))) or 0

    @staticmethod
    def get_menu_categories(db: Session, restaurant_id: int) -> List[MenuCategory]:
        stmt = (
            select(MenuCategory)
            .where(MenuCategory.restaurant_id == restaurant_id)
            .order_by(MenuCategory.display_order.asc(), MenuCategory.id.asc())
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_menu_items(db: Session, restaurant_id: int) -> List[MenuItem]:
        stmt = (
            select(MenuItem)
            .options(joinedload(MenuItem.category))
            .where(MenuItem.restaurant_id == restaurant_id)
            .order_by(MenuItem.category_id.asc(), MenuItem.id.asc())
        )
        return list(db.scalars(stmt).all())

    @staticmethod
    def get_menu_items_by_ids(
        db: Session, restaurant_id: int, item_ids: Sequence[int]
    ) -> List[MenuItem]:
        stmt = select(MenuItem).where(
            MenuItem.restaurant_id == restaurant_id,
            MenuItem.id.in_(list(item_ids)),
        )
        return list(db.scalars(stmt).all())
