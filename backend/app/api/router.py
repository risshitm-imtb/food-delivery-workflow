"""Root API router assembling all domain sub-routers."""

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api import admin, auth, orders, restaurants
from app.core.database import get_db

api_router = APIRouter(prefix="/api")
api_router.include_router(auth.router)
api_router.include_router(restaurants.router)
api_router.include_router(orders.router)
api_router.include_router(admin.router)


@api_router.get("/health", tags=["Health"])
def health_check(db: Session = Depends(get_db)) -> dict:
    """Verify API and database responsiveness."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
