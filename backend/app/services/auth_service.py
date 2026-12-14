"""Authentication and registration business logic."""

from sqlalchemy.orm import Session

from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models.customer import Customer
from app.models.enums import UserRole
from app.models.restaurant import Restaurant
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse, UserRead


class AuthService:
    """Handles user registration, credential verification, and token issuance."""

    @staticmethod
    def to_user_read(user: User) -> UserRead:
        return UserRead(
            id=user.id,
            email=user.email,
            full_name=user.full_name,
            phone=user.phone,
            role=user.role,
            is_active=user.is_active,
            customer_id=user.customer_profile.id if user.customer_profile else None,
            default_address=user.customer_profile.default_address if user.customer_profile else None,
            restaurant_id=user.restaurant_profile.id if user.restaurant_profile else None,
            restaurant_name=user.restaurant_profile.name if user.restaurant_profile else None,
            created_at=user.created_at,
        )

    @classmethod
    def register(cls, db: Session, payload: RegisterRequest) -> TokenResponse:
        if payload.role == UserRole.ADMIN:
            raise ForbiddenError("Administrator accounts cannot be created via public registration.")

        existing = UserRepository.get_by_email(db, payload.email)
        if existing is not None:
            raise ConflictError("An account with this email already exists.", code="EMAIL_EXISTS")

        if payload.role == UserRole.RESTAURANT and not (payload.restaurant_name and payload.restaurant_address):
            raise BadRequestError(
                "Restaurant registration requires 'restaurant_name' and 'restaurant_address'."
            )

        user = UserRepository.create_user(
            db,
            email=payload.email,
            hashed_password=hash_password(payload.password),
            full_name=payload.full_name,
            phone=payload.phone,
            role=payload.role,
        )

        if payload.role == UserRole.CUSTOMER:
            db.add(
                Customer(
                    user_id=user.id,
                    default_address=payload.default_address,
                )
            )
        elif payload.role == UserRole.RESTAURANT:
            db.add(
                Restaurant(
                    owner_user_id=user.id,
                    name=payload.restaurant_name.strip(),  # type: ignore[union-attr]
                    cuisine_type=(payload.restaurant_cuisine or "Modern Kitchen").strip(),
                    address=payload.restaurant_address.strip(),  # type: ignore[union-attr]
                    phone=payload.phone,
                )
            )

        db.commit()
        hydrated = UserRepository.get_by_id(db, user.id)
        assert hydrated is not None
        token = create_access_token(subject=str(hydrated.id), role=hydrated.role.value)
        return TokenResponse(access_token=token, user=cls.to_user_read(hydrated))

    @classmethod
    def login(cls, db: Session, payload: LoginRequest) -> TokenResponse:
        user = UserRepository.get_by_email(db, payload.email)
        if user is None or not verify_password(payload.password, user.hashed_password):
            raise UnauthorizedError("Invalid email or password.", code="INVALID_CREDENTIALS")
        if not user.is_active:
            raise ForbiddenError("This account has been deactivated.")

        token = create_access_token(subject=str(user.id), role=user.role.value)
        return TokenResponse(access_token=token, user=cls.to_user_read(user))
