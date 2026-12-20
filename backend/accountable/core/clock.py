"""The time and the date, in one place so tests can fix them."""

from datetime import UTC, date, datetime


def now() -> datetime:
    return datetime.now(UTC)


def today() -> date:
    """The date on this computer, in its own time zone."""
    return now().astimezone().date()
