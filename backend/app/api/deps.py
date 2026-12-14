"""API authentication and role-based authorization dependencies."""

from typing import Callable

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
import jwt
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.models.enums import UserRole
from app.models.user import User
from app.repositories.user_repository import UserRepository

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    """Validate Bearer JWT token and return the authenticated active user."""
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Missing or invalid authorization header.")

    try:
        payload = decode_access_token(credentials.credentials)
        subject = payload.get("sub")
        if subject is None:
            raise UnauthorizedError("Invalid authentication token payload.")
        user_id = int(subject)
    except (jwt.InvalidTokenError, ValueError, TypeError) as exc:
        raise UnauthorizedError("Invalid or expired authentication token.") from exc

    user = UserRepository.get_by_id(db, user_id)
    if user is None:
        raise UnauthorizedError("User account no longer exists.")
    if not user.is_active:
        raise ForbiddenError("User account is inactive.")
    return user


def require_roles(*allowed_roles: UserRole) -> Callable[[User], User]:
    """Build a FastAPI dependency enforcing role membership."""

    def _role_guard(current_user: User = Depends(get_current_user)) -> User:
        if current_user.role not in allowed_roles:
            allowed_str = ", ".join(r.value for r in allowed_roles)
            raise ForbiddenError(
                f"Access restricted. Required role(s): {allowed_str}."
            )
        return current_user

    return _role_guard
