"""Domain exceptions and HTTP exception handlers."""

from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse


class AppError(Exception):
    """Base domain exception mapped to a consistent HTTP JSON error."""

    def __init__(
        self,
        message: str,
        status_code: int = status.HTTP_400_BAD_REQUEST,
        code: str = "APP_ERROR",
        details: dict | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.code = code
        self.details = details or {}


class UnauthorizedError(AppError):
    def __init__(self, message: str = "Authentication required.", code: str = "UNAUTHORIZED") -> None:
        super().__init__(message=message, status_code=status.HTTP_401_UNAUTHORIZED, code=code)


class ForbiddenError(AppError):
    def __init__(self, message: str = "You do not have permission to perform this action.", code: str = "FORBIDDEN") -> None:
        super().__init__(message=message, status_code=status.HTTP_403_FORBIDDEN, code=code)


class NotFoundError(AppError):
    def __init__(self, message: str = "Resource not found.", code: str = "NOT_FOUND") -> None:
        super().__init__(message=message, status_code=status.HTTP_404_NOT_FOUND, code=code)


class ConflictError(AppError):
    def __init__(
        self,
        message: str = "Resource conflict.",
        code: str = "CONFLICT",
        details: dict | None = None,
    ) -> None:
        super().__init__(message=message, status_code=status.HTTP_409_CONFLICT, code=code, details=details)


class InvalidOrderTransitionError(ConflictError):
    def __init__(
        self,
        current_status: str,
        target_status: str,
        allowed_statuses: list[str],
        reason: str | None = None,
    ) -> None:
        message = reason or (
            f"Invalid order status transition from '{current_status}' to '{target_status}'. "
            + (
                f"Allowed transitions: {', '.join(allowed_statuses)}."
                if allowed_statuses
                else f"'{current_status}' is a terminal state."
            )
        )
        super().__init__(
            message=message,
            code="INVALID_ORDER_TRANSITION",
            details={
                "current_status": current_status,
                "target_status": target_status,
                "allowed_transitions": allowed_statuses,
            },
        )


class ConcurrentOrderUpdateError(ConflictError):
    def __init__(self, order_id: int) -> None:
        super().__init__(
            message=f"Order {order_id} was concurrently modified by another request. Please refresh and retry.",
            code="CONCURRENT_ORDER_UPDATE",
            details={"order_id": order_id},
        )


class BadRequestError(AppError):
    def __init__(self, message: str, code: str = "BAD_REQUEST") -> None:
        super().__init__(message=message, status_code=status.HTTP_400_BAD_REQUEST, code=code)


def register_exception_handlers(app: FastAPI) -> None:
    """Attach domain exception handlers to the FastAPI app."""

    @app.exception_handler(AppError)
    async def handle_app_error(_request: Request, exc: AppError) -> JSONResponse:
        payload: dict = {"detail": exc.message, "code": exc.code}
        if exc.details:
            payload["details"] = exc.details
        headers = {"WWW-Authenticate": "Bearer"} if exc.status_code == status.HTTP_401_UNAUTHORIZED else None
        return JSONResponse(status_code=exc.status_code, content=payload, headers=headers)
