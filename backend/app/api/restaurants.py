"""Restaurant discovery and menu endpoints."""

from typing import List, Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.schemas.restaurant import RestaurantMenuResponse, RestaurantSummary
from app.services.restaurant_service import RestaurantService

router = APIRouter(prefix="/restaurants", tags=["Restaurants"])


@router.get("", response_model=List[RestaurantSummary])
def list_restaurants(
    search: Optional[str] = Query(default=None, max_length=100),
    cuisine: Optional[str] = Query(default=None, max_length=80),
    only_open: bool = Query(default=False),
    db: Session = Depends(get_db),
) -> List[RestaurantSummary]:
    """List available restaurants with optional search, cuisine, and open-status filters."""
    return RestaurantService.list_restaurants(
        db, search=search, cuisine=cuisine, only_open=only_open
    )


@router.get("/{restaurant_id}", response_model=RestaurantSummary)
def get_restaurant(restaurant_id: int, db: Session = Depends(get_db)) -> RestaurantSummary:
    """Retrieve details for a specific restaurant."""
    return RestaurantService.get_restaurant(db, restaurant_id)


@router.get("/{restaurant_id}/menu", response_model=RestaurantMenuResponse)
def get_restaurant_menu(restaurant_id: int, db: Session = Depends(get_db)) -> RestaurantMenuResponse:
    """Retrieve categorized menu items and prices for a restaurant."""
    return RestaurantService.get_restaurant_menu(db, restaurant_id)
