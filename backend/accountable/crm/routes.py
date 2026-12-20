"""The CRM's API addresses.

Every change opens one transaction, calls a rule, and is saved before the reply is sent,
so the browser's next request always sees it.
"""

from typing import Annotated, Any

import sqlalchemy as sa
from fastapi import APIRouter, Depends, Path, Request, Response

from accountable.core.db import writing
from accountable.crm import activities, contacts, deals, organizations, schemas

router = APIRouter(prefix="/api")


def _engine(request: Request) -> sa.Engine:
    return request.app.state.engine


Engine = Annotated[sa.Engine, Depends(_engine)]
Id = Annotated[int, Path(ge=1, le=schemas.LARGEST_ID)]


def _sent(body: Any) -> dict[str, Any]:
    """Only the fields that were sent, so an edit leaves the others alone."""
    return body.model_dump(exclude_unset=True)


@router.get("/organizations", response_model=list[schemas.Organization])
def list_organizations(engine: Engine):
    with engine.connect() as connection:
        return organizations.list_all(connection)


@router.post("/organizations", response_model=schemas.Organization, status_code=201)
def add_organization(body: schemas.OrganizationNew, engine: Engine):
    with writing(engine) as connection:
        return organizations.add(connection, body.model_dump())


@router.patch("/organizations/{id}", response_model=schemas.Organization)
def edit_organization(id: Id, body: schemas.OrganizationPatch, engine: Engine):
    with writing(engine) as connection:
        return organizations.edit(connection, id, _sent(body))


@router.delete("/organizations/{id}", status_code=204, response_class=Response)
def delete_organization(id: Id, engine: Engine):
    with writing(engine) as connection:
        organizations.delete(connection, id)


@router.get("/contacts", response_model=list[schemas.Contact])
def list_contacts(engine: Engine):
    with engine.connect() as connection:
        return contacts.list_all(connection)


@router.post("/contacts", response_model=schemas.Contact, status_code=201)
def add_contact(body: schemas.ContactNew, engine: Engine):
    with writing(engine) as connection:
        return contacts.add(connection, body.model_dump())


@router.patch("/contacts/{id}", response_model=schemas.Contact)
def edit_contact(id: Id, body: schemas.ContactPatch, engine: Engine):
    with writing(engine) as connection:
        return contacts.edit(connection, id, _sent(body))


@router.delete("/contacts/{id}", status_code=204, response_class=Response)
def delete_contact(id: Id, engine: Engine):
    with writing(engine) as connection:
        contacts.delete(connection, id)


@router.get("/deals", response_model=list[schemas.Deal])
def list_deals(engine: Engine):
    with engine.connect() as connection:
        return deals.list_all(connection)


@router.post("/deals", response_model=schemas.SavedDeal, status_code=201)
def add_deal(body: schemas.DealNew, engine: Engine):
    with writing(engine) as connection:
        return deals.add(connection, body.model_dump(exclude_none=True))


@router.patch("/deals/{id}", response_model=schemas.SavedDeal)
def edit_deal(id: Id, body: schemas.DealPatch, engine: Engine):
    with writing(engine) as connection:
        return deals.edit(connection, id, _sent(body))


@router.post("/deals/{id}/move", response_model=schemas.SavedDeal)
def move_deal(id: Id, body: schemas.DealMove, engine: Engine):
    with writing(engine) as connection:
        return deals.move(connection, id, body.stage, body.index)


@router.delete("/deals/{id}", status_code=204, response_class=Response)
def delete_deal(id: Id, engine: Engine):
    with writing(engine) as connection:
        deals.delete(connection, id)


@router.get("/activities", response_model=list[schemas.Activity])
def list_activities(engine: Engine):
    with engine.connect() as connection:
        return activities.list_all(connection)


@router.post("/activities", response_model=schemas.Activity, status_code=201)
def log_activity(body: schemas.ActivityNew, engine: Engine):
    with writing(engine) as connection:
        return activities.log(connection, body.model_dump(exclude_none=True))


@router.patch("/activities/{id}", response_model=schemas.Activity)
def edit_activity(id: Id, body: schemas.ActivityPatch, engine: Engine):
    with writing(engine) as connection:
        return activities.edit(connection, id, _sent(body))


@router.delete("/activities/{id}", status_code=204, response_class=Response)
def delete_activity(id: Id, engine: Engine):
    with writing(engine) as connection:
        activities.delete(connection, id)
