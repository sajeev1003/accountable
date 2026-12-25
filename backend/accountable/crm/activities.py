"""What can be done with activities, and the entries Accountable writes by itself."""

from datetime import date
from typing import Any

import sqlalchemy as sa

from accountable.core import clock
from accountable.core.errors import Blocked, FieldErrors, NotFound
from accountable.crm.stages import STAGE_NAMES, Stage
from accountable.crm.tables import AUTOMATIC_TYPES, activities, contacts, deals


def list_all(connection: sa.Connection) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(sa.select(activities).order_by(activities.c.id)).mappings()]


def get(connection: sa.Connection, activity_id: int) -> dict[str, Any]:
    row = connection.execute(sa.select(activities).where(activities.c.id == activity_id)).mappings().first()
    if row is None:
        raise NotFound
    return dict(row)


def log(connection: sa.Connection, values: dict[str, Any]) -> dict[str, Any]:
    """Logs a note, call or email on a contact or a deal. It happened now, unless a time is given."""
    _check_link(connection, values.get("contact_id"), values.get("deal_id"))
    values = _done_only_with_a_date(values, values.get("follow_up_date"))
    return _insert(connection, **{"occurred_at": clock.now(), **values})


def edit(connection: sa.Connection, activity_id: int, changes: dict[str, Any]) -> dict[str, Any]:
    activity = get(connection, activity_id)
    _check_not_automatic(activity, "edited")
    changes = _done_only_with_a_date(changes, changes.get("follow_up_date", activity["follow_up_date"]))
    connection.execute(
        activities.update().where(activities.c.id == activity_id).values(**changes, updated_at=clock.now())
    )
    return get(connection, activity_id)


def delete(connection: sa.Connection, activity_id: int) -> None:
    _check_not_automatic(get(connection, activity_id), "deleted")
    connection.execute(activities.delete().where(activities.c.id == activity_id))


def write_stage_change(connection: sa.Connection, deal_id: int, from_stage: Stage, to_stage: Stage) -> None:
    _insert(
        connection,
        type="stage_change",
        deal_id=deal_id,
        description=stage_change_description(from_stage, to_stage),
        occurred_at=clock.now(),
        from_stage=from_stage,
        to_stage=to_stage,
    )


def write_became_customer(connection: sa.Connection, contact_id: int, deal_name: str) -> None:
    _insert(
        connection,
        type="status_change",
        contact_id=contact_id,
        description=became_customer_description(deal_name),
        occurred_at=clock.now(),
    )


def stage_change_description(from_stage: Stage, to_stage: Stage) -> str:
    return f"Moved from {STAGE_NAMES[from_stage]} to {STAGE_NAMES[to_stage]}"


def became_customer_description(deal_name: str) -> str:
    return f"Became a customer when {deal_name} was won"


def _insert(connection: sa.Connection, **values: Any) -> dict[str, Any]:
    now = clock.now()
    result = connection.execute(
        activities.insert().values(**{"done": False, "created_at": now, "updated_at": now, **values})
    )
    return get(connection, result.inserted_primary_key.id)


def _done_only_with_a_date(values: dict[str, Any], follow_up_date: date | None) -> dict[str, Any]:
    """Done only means something with a follow-up date, so a date added later starts as not done."""
    return values if follow_up_date is not None else {**values, "done": False}


def _check_not_automatic(activity: dict[str, Any], action: str) -> None:
    if activity["type"] in AUTOMATIC_TYPES:
        kind = activity["type"].replace("_", " ").capitalize()
        raise Blocked(f"{kind} entries can't be {action}.")


def _check_link(connection: sa.Connection, contact_id: int | None, deal_id: int | None) -> None:
    if (contact_id is None) == (deal_id is None):
        raise FieldErrors(contact_id="Choose either a contact or a deal")
    if contact_id is not None and not _exists(connection, contacts, contact_id):
        raise FieldErrors(contact_id="Choose a contact")
    if deal_id is not None and not _exists(connection, deals, deal_id):
        raise FieldErrors(deal_id="Choose a deal")


def _exists(connection: sa.Connection, table: sa.Table, record_id: int) -> bool:
    return connection.scalar(sa.select(table.c.id).where(table.c.id == record_id)) is not None
