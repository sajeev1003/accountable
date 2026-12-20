"""What can be done with organizations."""

import unicodedata
from typing import Any

import sqlalchemy as sa

from accountable.core import clock
from accountable.core.errors import FieldErrors, NotFound
from accountable.crm.tables import organizations


def list_all(connection: sa.Connection) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(sa.select(organizations).order_by(organizations.c.id)).mappings()]


def get(connection: sa.Connection, organization_id: int) -> dict[str, Any]:
    row = connection.execute(sa.select(organizations).where(organizations.c.id == organization_id)).mappings().first()
    if row is None:
        raise NotFound
    return dict(row)


def exists(connection: sa.Connection, organization_id: int) -> bool:
    return connection.scalar(sa.select(organizations.c.id).where(organizations.c.id == organization_id)) is not None


def add(connection: sa.Connection, values: dict[str, Any]) -> dict[str, Any]:
    _check_name_is_free(connection, values["name"])
    now = clock.now()
    result = connection.execute(organizations.insert().values(**values, created_at=now, updated_at=now))
    return get(connection, result.inserted_primary_key.id)


def edit(connection: sa.Connection, organization_id: int, changes: dict[str, Any]) -> dict[str, Any]:
    get(connection, organization_id)
    if "name" in changes:
        _check_name_is_free(connection, changes["name"], except_id=organization_id)
    connection.execute(
        organizations.update()
        .where(organizations.c.id == organization_id)
        .values(**changes, updated_at=clock.now())
    )
    return get(connection, organization_id)


def delete(connection: sa.Connection, organization_id: int) -> None:
    """Its contacts and deals are kept, and the database sets their organization to None."""
    if connection.execute(organizations.delete().where(organizations.c.id == organization_id)).rowcount == 0:
        raise NotFound


def _same(name: str) -> str:
    return unicodedata.normalize("NFKC", name).casefold()


def _check_name_is_free(connection: sa.Connection, name: str, except_id: int | None = None) -> None:
    # Compared here as well as by the database, which ignores case only for unaccented letters.
    for other in connection.execute(sa.select(organizations.c.id, organizations.c.name)):
        if other.id != except_id and _same(other.name) == _same(name):
            raise FieldErrors(name="That organization already exists")
