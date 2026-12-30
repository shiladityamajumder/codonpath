"""Application errors and how they become HTTP responses.

Services raise the error classes below. Clients always receive Problem Details (RFC 9457) with a
stable `code`, and never see internal details such as SQL or stack traces.
"""

from http import HTTPStatus

import structlog
from fastapi import FastAPI, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import InterfaceError, OperationalError
from starlette.exceptions import HTTPException

from app.core.schemas import APIModel

logger = structlog.get_logger(__name__)


class Problem(APIModel):
    """What every failed request returns."""

    type: str = "about:blank"
    title: str
    status: int
    code: str
    detail: str
    request_id: str | None


class AppError(Exception):
    """Base class for failures we expect and can explain to the user."""

    status = HTTPStatus.INTERNAL_SERVER_ERROR
    code = "internal_error"

    def __init__(self, message: str, *, code: str | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.code = code or self.code


class InvalidInputError(AppError):
    status = HTTPStatus.UNPROCESSABLE_ENTITY
    code = "invalid_input"


class NotFoundError(AppError):
    status = HTTPStatus.NOT_FOUND
    code = "not_found"


class TooManyRequestsError(AppError):
    status = HTTPStatus.TOO_MANY_REQUESTS
    code = "too_many_requests"


class SourceUnavailableError(AppError):
    """A public database we depend on failed or returned something unusable."""

    status = HTTPStatus.BAD_GATEWAY
    code = "source_unavailable"


class SourceTimeoutError(SourceUnavailableError):
    status = HTTPStatus.GATEWAY_TIMEOUT
    code = "source_timeout"


class NotModifiedError(Exception):
    """Not a failure: the browser already has the newest answer, so we send no body."""

    def __init__(self, tag: str, cache_control: str) -> None:
        super().__init__(tag)
        self.headers = {"ETag": tag, "Cache-Control": cache_control}


def _problem(request: Request, status: int, code: str, detail: str) -> JSONResponse:
    problem = Problem(
        title=HTTPStatus(status).phrase,
        status=status,
        code=code,
        detail=detail,
        request_id=getattr(request.state, "request_id", None),
    )
    return JSONResponse(
        status_code=status,
        media_type="application/problem+json",
        content=problem.model_dump(by_alias=True),
    )


async def _handle_not_modified(_: Request, error: NotModifiedError) -> Response:
    return Response(status_code=HTTPStatus.NOT_MODIFIED, headers=error.headers)


def problem_response(request: Request, error: AppError) -> JSONResponse:
    return _problem(request, error.status, error.code, error.message)


async def _handle_app_error(request: Request, error: AppError) -> JSONResponse:
    if error.status >= HTTPStatus.INTERNAL_SERVER_ERROR:
        logger.error("request_failed", code=error.code, exc_info=error)
    return problem_response(request, error)


async def _handle_validation_error(request: Request, error: RequestValidationError) -> JSONResponse:
    problems = "; ".join(f"{e['loc'][-1]}: {e['msg']}" for e in error.errors())
    return _problem(request, HTTPStatus.UNPROCESSABLE_ENTITY, "invalid_input", problems)


async def _handle_http_error(request: Request, error: HTTPException) -> JSONResponse:
    code = HTTPStatus(error.status_code).name.lower()
    return _problem(request, error.status_code, code, str(error.detail))


async def _handle_database_error(request: Request, error: Exception) -> JSONResponse:
    logger.error("database_unavailable", exc_info=error)
    return _problem(
        request,
        HTTPStatus.SERVICE_UNAVAILABLE,
        "database_unavailable",
        "Our database is not available right now. Please try again in a minute.",
    )


async def _handle_unexpected_error(request: Request, error: Exception) -> JSONResponse:
    logger.error("unexpected_error", exc_info=error)
    return _problem(
        request,
        HTTPStatus.INTERNAL_SERVER_ERROR,
        "internal_error",
        "Something went wrong on our side. Please try again.",
    )


def register_error_handlers(app: FastAPI) -> None:
    app.exception_handler(AppError)(_handle_app_error)
    app.exception_handler(NotModifiedError)(_handle_not_modified)
    app.exception_handler(RequestValidationError)(_handle_validation_error)
    app.exception_handler(HTTPException)(_handle_http_error)
    for database_error in (OperationalError, InterfaceError, ConnectionError, TimeoutError):
        app.exception_handler(database_error)(_handle_database_error)
    app.exception_handler(Exception)(_handle_unexpected_error)
