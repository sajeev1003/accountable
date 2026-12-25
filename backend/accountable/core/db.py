"""The database: connecting, migrating, and building a new one. Everything particular to SQLite is here."""

import os
from collections.abc import Callable
from contextlib import AbstractContextManager
from datetime import UTC, datetime
from pathlib import Path

import sqlalchemy as sa
from alembic import command
from alembic.config import Config

BACKEND = Path(__file__).resolve().parents[2]


class UtcDateTime(sa.TypeDecorator[datetime]):
    """A date and time, stored in UTC. It goes in and comes out with its time zone, so it can't be misread."""

    impl = sa.DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect: sa.Dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("A date and time needs its time zone")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect: sa.Dialect) -> datetime | None:
        return value if value is None else value.replace(tzinfo=UTC)


def connect(path: Path) -> sa.Engine:
    engine = sa.create_engine(f"sqlite:///{path}")

    @sa.event.listens_for(engine, "connect")
    def on_connect(connection, _) -> None:
        # Python's driver leaves changes to tables out of its transactions. This turns its own handling
        # off, and on_begin starts every transaction instead, so a failed migration changes nothing.
        connection.isolation_level = None
        connection.execute("PRAGMA foreign_keys = ON")
        connection.execute("PRAGMA busy_timeout = 5000")

    @sa.event.listens_for(engine, "begin")
    def on_begin(connection: sa.Connection) -> None:
        kind = connection.get_execution_options().get("sqlite_begin", "DEFERRED")
        connection.exec_driver_sql(f"BEGIN {kind}")

    return engine


def writing(engine: sa.Engine) -> AbstractContextManager[sa.Connection]:
    """One transaction for a change: saved whole at the end, or not at all if anything fails.

    It takes SQLite's write lock at the start, so two changes at once wait for each other.
    """
    return engine.execution_options(sqlite_begin="IMMEDIATE").begin()


def migration_config() -> Config:
    return Config(BACKEND / "alembic.ini")


def check_links(connection: sa.Connection) -> None:
    """Foreign keys are off during a migration, so this makes sure none were broken by it."""
    broken = connection.exec_driver_sql("PRAGMA foreign_key_check").fetchall()
    if broken:
        links = "link" if len(broken) == 1 else "links"
        raise RuntimeError(f"The migration broke {len(broken):,} {links} between records, so it was undone.")


def migrate(engine: sa.Engine) -> None:
    """Applies any migrations not yet applied, each in its own transaction (see migrations/env.py).

    SQLite changes a table by copying it and dropping the old one. With foreign keys on, dropping a table
    also deletes the rows that link to it, so they're off until the migrations are done.
    """
    config = migration_config()
    with engine.connect() as connection:
        driver = connection.connection.driver_connection
        driver.execute("PRAGMA foreign_keys = OFF")
        try:
            config.attributes["connection"] = connection
            command.upgrade(config, "head")
        finally:
            connection.rollback()
            driver.execute("PRAGMA foreign_keys = ON")


def open_database(path: Path, fill: Callable[[sa.Connection], None]) -> sa.Engine:
    """Opens the database and brings it up to date. A new one is built first, and filled by `fill`."""
    if not path.exists():
        _build(path, fill)
    engine = connect(path)
    migrate(engine)
    return engine


def _build(path: Path, fill: Callable[[sa.Connection], None]) -> None:
    """Builds a new database under another name and renames it once it's complete.

    If this is interrupted, the next start begins again, and never finds a half-filled database.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    unfinished = path.with_name(f"{path.stem}.new{path.suffix}")
    for leftover in (unfinished, unfinished.with_name(f"{unfinished.name}-journal")):
        leftover.unlink(missing_ok=True)
    engine = connect(unfinished)
    try:
        migrate(engine)
        with writing(engine) as connection:
            fill(connection)
    finally:
        engine.dispose()
    os.replace(unfinished, path)
