"""Repository layer for User, Customer, and Restaurant profile queries."""

from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models.customer import Customer
from app.models.enums import UserRole
from app.models.user import User


class UserRepository:
    """Data access helpers for user accounts."""

    @staticmethod
    def get_by_id(db: Session, user_id: int) -> Optional[User]:
        stmt = (
            select(User)
            .options(joinedload(User.customer_profile), joinedload(User.restaurant_profile))
            .where(User.id == user_id)
        )
        return db.scalar(stmt)

    @staticmethod
    def get_by_email(db: Session, email: str) -> Optional[User]:
        stmt = (
            select(User)
            .options(joinedload(User.customer_profile), joinedload(User.restaurant_profile))
            .where(func.lower(User.email) == email.strip().lower())
        )
        return db.scalar(stmt)

    @staticmethod
    def count_customers(db: Session) -> int:
        return db.scalar(select(func.count(Customer.id))) or 0

    @staticmethod
    def create_user(
        db: Session,
        *,
        email: str,
        hashed_password: str,
        full_name: str,
        phone: Optional[str],
        role: UserRole,
    ) -> User:
        user = User(
            email=email.strip().lower(),
            hashed_password=hashed_password,
            full_name=full_name.strip(),
            phone=phone,
            role=role,
            is_active=True,
        )
        db.add(user)
        db.flush()
        return user
