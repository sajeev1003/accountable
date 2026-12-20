"""The errors a rule can raise, and how each one is sent to the browser."""

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class FieldErrors(Exception):
    """Something is wrong with what was entered: a plain message for each field."""

    def __init__(self, **errors: str):
        super().__init__(errors)
        self.errors = errors


class NotFound(Exception):
    """The record doesn't exist."""


class Blocked(Exception):
    """A rule doesn't allow this change, whatever is entered."""


def _field_errors(errors: dict[str, str]) -> JSONResponse:
    return JSONResponse({"errors": errors}, status_code=422)


def _not_found() -> JSONResponse:
    return JSONResponse({"message": "That record doesn't exist. It may have been deleted."}, status_code=404)


def add_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(FieldErrors)
    def field_errors(_: Request, error: FieldErrors) -> JSONResponse:
        return _field_errors(error.errors)

    @app.exception_handler(RequestValidationError)
    def invalid_input(_: Request, error: RequestValidationError) -> JSONResponse:
        problems = error.errors()
        # An id in the address that could never be a record's is simply a record that doesn't exist.
        if any(problem["loc"][0] == "path" for problem in problems):
            return _not_found()
        errors: dict[str, str] = {}
        for problem in problems:
            field = str(problem["loc"][1]) if len(problem["loc"]) > 1 else "form"
            errors.setdefault(field, problem["msg"])
        return _field_errors(errors)

    @app.exception_handler(NotFound)
    def not_found(_: Request, __: NotFound) -> JSONResponse:
        return _not_found()

    @app.exception_handler(Blocked)
    def blocked(_: Request, error: Blocked) -> JSONResponse:
        return JSONResponse({"message": str(error)}, status_code=409)
