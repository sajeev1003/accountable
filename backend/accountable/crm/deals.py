"""What can be done with deals: the stage rules, the link rules and moving cards (docs/spec.md, 1.2 and 1.3)."""

from datetime import timedelta
from typing import Any

import sqlalchemy as sa

from accountable.core import clock
from accountable.core.errors import FieldErrors, NotFound
from accountable.crm import activities, contacts, organizations
from accountable.crm.stages import USUAL_PROBABILITY, Stage, is_open
from accountable.crm.tables import contacts as contacts_table
from accountable.crm.tables import deals

USUAL_DAYS_TO_CLOSE = 30


def list_all(connection: sa.Connection) -> list[dict[str, Any]]:
    return [dict(row) for row in connection.execute(sa.select(deals).order_by(deals.c.id)).mappings()]


def get(connection: sa.Connection, deal_id: int) -> dict[str, Any]:
    row = connection.execute(sa.select(deals).where(deals.c.id == deal_id)).mappings().first()
    if row is None:
        raise NotFound
    return dict(row)


def add(connection: sa.Connection, values: dict[str, Any]) -> dict[str, Any]:
    """Adds a deal at the top of its column. Added at Won, it makes its main contact a customer."""
    _check_links(connection, values.get("organization_id"), values.get("contact_id"))
    stage = values["stage"]
    days = USUAL_DAYS_TO_CLOSE if is_open(stage) else 0
    values = {"close_date": clock.today() + timedelta(days=days), **values}
    values["probability"] = _probability(stage, values.get("probability"))
    now = clock.now()
    result = connection.execute(deals.insert().values(**values, position=0, created_at=now, updated_at=now))
    deal_id = result.inserted_primary_key.id
    _place(connection, deal_id, stage, index=0)
    return _saved(connection, deal_id, _win(connection, deal_id) if stage == "won" else None)


def edit(connection: sa.Connection, deal_id: int, changes: dict[str, Any]) -> dict[str, Any]:
    """Changes only the fields it's given. A change of stage follows the stage rules."""
    deal = get(connection, deal_id)
    _check_changed_links(connection, deal, changes)
    changes = dict(changes)
    stage = changes.pop("stage", deal["stage"])
    if stage != deal["stage"]:
        new_customer = _change_stage(connection, deal, stage, changes, index=0)
    else:
        if "probability" in changes:
            changes["probability"] = _probability(stage, changes["probability"])
        _update(connection, deal_id, changes)
        new_customer = None
    return _saved(connection, deal_id, new_customer)


def move(connection: sa.Connection, deal_id: int, stage: Stage, index: int) -> dict[str, Any]:
    """Puts a card at a place in a column. `index` counts the column's cards without this one, from 0."""
    deal = get(connection, deal_id)
    new_customer = None
    if stage == deal["stage"]:
        _place(connection, deal_id, stage, index)
    else:
        new_customer = _change_stage(connection, deal, stage, {}, index)
    return _saved(connection, deal_id, new_customer)


def delete(connection: sa.Connection, deal_id: int) -> None:
    """The database deletes its activities too."""
    if connection.execute(deals.delete().where(deals.c.id == deal_id)).rowcount == 0:
        raise NotFound


def _change_stage(
    connection: sa.Connection, deal: dict[str, Any], stage: Stage, changes: dict[str, Any], index: int
) -> dict[str, Any] | None:
    """The stage rules, with any other changes made at the same time. Returns who became a customer, if anyone."""
    changes = {**changes, "stage": stage, "probability": _probability(stage, changes.get("probability"))}
    if not is_open(stage):
        changes["close_date"] = clock.today()
    _update(connection, deal["id"], changes)
    _place(connection, deal["id"], stage, index)
    _renumber(connection, _column(connection, deal["stage"]))
    activities.write_stage_change(connection, deal["id"], deal["stage"], stage)
    return _win(connection, deal["id"]) if stage == "won" else None


def _win(connection: sa.Connection, deal_id: int) -> dict[str, Any] | None:
    """Makes the main contact a customer, if there is one and they aren't already."""
    deal = get(connection, deal_id)
    contact = contacts.find(connection, deal["contact_id"]) if deal["contact_id"] else None
    if contact is None or contact["status"] == "customer":
        return None
    connection.execute(
        contacts_table.update()
        .where(contacts_table.c.id == contact["id"])
        .values(status="customer", updated_at=clock.now())
    )
    activities.write_became_customer(connection, contact["id"], deal["name"])
    return {"id": contact["id"], "name": contact["name"]}


def _probability(stage: Stage, by_hand: int | None) -> int:
    """The stage's usual probability, unless one is set by hand. Won and Lost are fixed."""
    return by_hand if by_hand is not None and is_open(stage) else USUAL_PROBABILITY[stage]


def _update(connection: sa.Connection, deal_id: int, changes: dict[str, Any]) -> None:
    connection.execute(deals.update().where(deals.c.id == deal_id).values(**changes, updated_at=clock.now()))


def _saved(connection: sa.Connection, deal_id: int, new_customer: dict[str, Any] | None) -> dict[str, Any]:
    return {**get(connection, deal_id), "new_customer": new_customer}


def _column(connection: sa.Connection, stage: Stage) -> list[sa.Row]:
    """A column's cards from top to bottom, with each one's id and position."""
    return list(
        connection.execute(
            sa.select(deals.c.id, deals.c.position)
            .where(deals.c.stage == stage)
            .order_by(deals.c.position, deals.c.id)
        )
    )


def _place(connection: sa.Connection, deal_id: int, stage: Stage, index: int) -> None:
    """Puts a deal that's already in this stage at a place in its column. Past the end means last."""
    column = _column(connection, stage)
    others = [card for card in column if card.id != deal_id]
    card = next(card for card in column if card.id == deal_id)
    others.insert(index, card)
    _renumber(connection, others)


def _renumber(connection: sa.Connection, cards: list[sa.Row]) -> None:
    for position, card in enumerate(cards):
        if card.position != position:
            connection.execute(deals.update().where(deals.c.id == card.id).values(position=position))


def _check_links(connection: sa.Connection, organization_id: int | None, contact_id: int | None) -> None:
    """A new deal needs an organization, and a main contact who works there."""
    errors = {}
    if organization_id is None or not organizations.exists(connection, organization_id):
        errors["organization_id"] = "Choose an organization"
    contact = contacts.find(connection, contact_id) if contact_id is not None else None
    if contact is None:
        errors["contact_id"] = "Choose a main contact"
    elif not errors and contact["organization_id"] != organization_id:
        errors["contact_id"] = "Choose a contact who works at this organization"
    if errors:
        raise FieldErrors(**errors)


def _check_changed_links(connection: sa.Connection, deal: dict[str, Any], changes: dict[str, Any]) -> None:
    """Checks the links only when one changes, so a deal whose contact has moved on can still be saved."""
    organization_id = changes.get("organization_id", deal["organization_id"])
    contact_id = changes.get("contact_id", deal["contact_id"])
    organization_changed = organization_id != deal["organization_id"]
    contact_changed = contact_id != deal["contact_id"]

    if organization_changed and (organization_id is None or not organizations.exists(connection, organization_id)):
        raise FieldErrors(organization_id="Choose an organization")
    if contact_changed and contact_id is None:
        raise FieldErrors(contact_id="Choose a main contact")
    if contact_changed and organization_id is None:
        raise FieldErrors(contact_id="Choose an organization first")
    if (organization_changed or contact_changed) and contact_id is not None:
        contact = contacts.find(connection, contact_id)
        if contact is None:
            raise FieldErrors(contact_id="Choose a main contact")
        if contact["organization_id"] != organization_id:
            raise FieldErrors(contact_id="Choose a contact who works at this organization")
