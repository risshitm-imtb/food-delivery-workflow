"""Restaurant catalog and menu browsing service."""

from typing import List, Optional

from sqlalchemy.orm import Session

from app.core.exceptions import NotFoundError
from app.repositories.restaurant_repository import RestaurantRepository
from app.schemas.restaurant import (
    MenuCategoryRead,
    MenuItemRead,
    RestaurantMenuResponse,
    RestaurantSummary,
)


class RestaurantService:
    """Handles restaurant discovery and menu retrieval."""

    @staticmethod
    def list_restaurants(
        db: Session,
        *,
        search: Optional[str] = None,
        cuisine: Optional[str] = None,
        only_open: bool = False,
    ) -> List[RestaurantSummary]:
        restaurants = RestaurantRepository.list_restaurants(
            db, search=search, cuisine=cuisine, only_open=only_open
        )
        return [RestaurantSummary.model_validate(r) for r in restaurants]

    @staticmethod
    def get_restaurant(db: Session, restaurant_id: int) -> RestaurantSummary:
        restaurant = RestaurantRepository.get_by_id(db, restaurant_id)
        if restaurant is None:
            raise NotFoundError(f"Restaurant {restaurant_id} not found.", code="RESTAURANT_NOT_FOUND")
        return RestaurantSummary.model_validate(restaurant)

    @staticmethod
    def get_restaurant_menu(db: Session, restaurant_id: int) -> RestaurantMenuResponse:
        restaurant = RestaurantRepository.get_by_id(db, restaurant_id)
        if restaurant is None:
            raise NotFoundError(f"Restaurant {restaurant_id} not found.", code="RESTAURANT_NOT_FOUND")

        categories = RestaurantRepository.get_menu_categories(db, restaurant_id)
        items = RestaurantRepository.get_menu_items(db, restaurant_id)

        item_reads: List[MenuItemRead] = []
        items_by_category: dict[Optional[int], List[MenuItemRead]] = {}

        for item in items:
            item_schema = MenuItemRead(
                id=item.id,
                restaurant_id=item.restaurant_id,
                category_id=item.category_id,
                category_name=item.category.name if item.category else None,
                name=item.name,
                description=item.description,
                price=item.price,
                image_url=item.image_url,
                is_available=item.is_available,
                is_vegetarian=item.is_vegetarian,
            )
            item_reads.append(item_schema)
            items_by_category.setdefault(item.category_id, []).append(item_schema)

        category_reads = [
            MenuCategoryRead(
                id=cat.id,
                name=cat.name,
                display_order=cat.display_order,
                items=items_by_category.get(cat.id, []),
            )
            for cat in categories
        ]

        return RestaurantMenuResponse(
            restaurant=RestaurantSummary.model_validate(restaurant),
            categories=category_reads,
            items=item_reads,
        )
