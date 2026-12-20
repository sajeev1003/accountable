"""What can be done with contacts."""

from typing import Any

import sqlalchemy as sa

from accountable.core import clock
from accountable.core.errors import FieldErrors, NotFound
from accountable.crm import organizations
from accountable.crm.tables import contacts


def list_all(connection: sa.Connection) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(sa.select(contacts).order_by(contacts.c.id)).mappings()]


def find(connection: sa.Connection, contact_id: int) -> dict[str, Any] | None:
    row = connection.execute(sa.select(contacts).where(contacts.c.id == contact_id)).mappings().first()
    return dict(row) if row else None


def get(connection: sa.Connection, contact_id: int) -> dict[str, Any]:
    contact = find(connection, contact_id)
    if contact is None:
        raise NotFound
    return contact


def add(connection: sa.Connection, values: dict[str, Any]) -> dict[str, Any]:
    _check_organization(connection, values.get("organization_id"))
    now = clock.now()
    result = connection.execute(contacts.insert().values(**values, created_at=now, updated_at=now))
    return get(connection, result.inserted_primary_key.id)


def edit(connection: sa.Connection, contact_id: int, changes: dict[str, Any]) -> dict[str, Any]:
    contact = get(connection, contact_id)
    # A blank left by a deleted organization can stay blank, but a link can't be cleared.
    if changes.get("organization_id", contact["organization_id"]) != contact["organization_id"]:
        _check_organization(connection, changes["organization_id"])
    connection.execute(
        contacts.update().where(contacts.c.id == contact_id).values(**changes, updated_at=clock.now())
    )
    return get(connection, contact_id)


def delete(connection: sa.Connection, contact_id: int) -> None:
    """The database deletes their activities, and keeps their deals with no main contact."""
    if connection.execute(contacts.delete().where(contacts.c.id == contact_id)).rowcount == 0:
        raise NotFound


def _check_organization(connection: sa.Connection, organization_id: int | None) -> None:
    if organization_id is None or not organizations.exists(connection, organization_id):
        raise FieldErrors(organization_id="Choose an organization")
