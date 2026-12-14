"""FastAPI application entry point with database initialization and OpenAPI configuration."""

from contextlib import asynccontextmanager
import logging

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.router import api_router
from app.core.config import get_settings
from app.core.database import Base, SessionLocal, engine, get_db
from app.core.exceptions import register_exception_handlers
from app.core.seed import seed_demo_data
import app.models  # noqa: F401  Ensure all ORM models are registered on Base.metadata

logging.basicConfig(level=logging.INFO)
settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialize schema and optional demonstration seed data on startup."""
    Base.metadata.create_all(bind=engine)
    if settings.SEED_DEMO_DATA:
        db = SessionLocal()
        try:
            seed_demo_data(db)
        finally:
            db.close()
    yield


app = FastAPI(
    title=settings.APP_NAME,
    version="1.0.0",
    description=(
        "RESTful API for managing food delivery orders from placement to delivery "
        "with strict state-machine validation, optimistic/pessimistic concurrency control, "
        "role-based access control, and immutable audit history."
    ),
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

register_exception_handlers(app)
app.include_router(api_router)


@app.get("/", tags=["Root"])
def root() -> dict:
    return {
        "name": settings.APP_NAME,
        "docs": "/docs",
        "health": "/health",
        "api_health": "/api/health",
    }


@app.get("/health", tags=["Health"])
def root_health_check(db: Session = Depends(get_db)) -> dict:
    """Verify API and database responsiveness at root /health."""
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
