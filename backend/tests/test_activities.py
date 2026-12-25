from datetime import UTC, date, datetime

import pytest


@pytest.fixture
def contact(crm):
    return crm.contact(crm.organization())


@pytest.fixture
def deal(crm, contact):
    return crm.deal(crm.get_contact(contact)["organization_id"], contact, "negotiation")


@pytest.mark.parametrize("type", ["note", "call", "email"])
def test_a_note_call_or_email_can_be_logged_on_a_contact_or_a_deal(client, fixed_clock, contact, deal, type):
    for link in ({"contact_id": contact}, {"deal_id": deal}):
        response = client.post("/api/activities", json={"type": type, "description": " Talked it through ", **link})

        assert response.status_code == 201
        activity = response.json()
        assert activity["type"] == type
        assert activity["description"] == "Talked it through"
        assert activity["occurred_at"] == "2026-12-18T15:00:00Z"
        assert (activity["follow_up_date"], activity["done"]) == (None, False)


def test_a_time_is_kept_as_the_same_moment_and_needs_its_time_zone(client, contact):
    body = {"type": "call", "description": "Intro call", "contact_id": contact}

    activity = client.post("/api/activities", json={**body, "occurred_at": "2026-03-01T22:30:00-08:00"}).json()
    assert datetime.fromisoformat(activity["occurred_at"]) == datetime(2026, 3, 2, 6, 30, tzinfo=UTC)

    response = client.post("/api/activities", json={**body, "occurred_at": "2026-03-01T22:30:00"})
    assert response.json() == {"errors": {"occurred_at": "Enter the date and time it happened"}}


@pytest.mark.parametrize("type", ["stage_change", "status_change", "meeting", None])
def test_no_other_type_can_be_logged(client, contact, type):
    response = client.post("/api/activities", json={"type": type, "description": "Hello", "contact_id": contact})

    assert response.status_code == 422
    assert response.json() == {"errors": {"type": "Choose note, call or email"}}


def test_an_activity_belongs_to_exactly_one_contact_or_deal(client, contact, deal):
    def errors(**links):
        response = client.post("/api/activities", json={"type": "note", "description": "Hello", **links})
        assert response.status_code == 422
        return response.json()["errors"]

    assert errors() == {"contact_id": "Choose either a contact or a deal"}
    assert errors(contact_id=contact, deal_id=deal) == {"contact_id": "Choose either a contact or a deal"}
    assert errors(contact_id=999) == {"contact_id": "Choose a contact"}
    assert errors(deal_id=999) == {"deal_id": "Choose a deal"}


def test_a_description_is_required_and_up_to_2000_characters(client, contact):
    def log(description):
        return client.post("/api/activities", json={"type": "note", "description": description, "contact_id": contact})

    assert log("  ").json() == {"errors": {"description": "Enter a description"}}
    assert log("x" * 2000).status_code == 201
    assert log("x" * 2001).json() == {"errors": {"description": "Keep it to 2,000 characters or fewer"}}


def test_a_logged_activity_can_be_edited_and_deleted(client, crm, contact):
    note = crm.note(contact_id=contact)
    changes = {"type": "call", "description": "Called back", "occurred_at": "2026-01-05T09:00:00Z"}

    edited = client.patch(f"/api/activities/{note}", json=changes)

    assert edited.status_code == 200
    assert changes.items() <= edited.json().items()
    assert client.delete(f"/api/activities/{note}").status_code == 204
    assert client.get("/api/activities").json() == []


def test_automatic_entries_cant_be_edited_or_deleted(client, crm, contact, deal):
    crm.move(deal, "won")
    [stage_change] = crm.activities(deal_id=deal)
    [status_change] = crm.activities(contact_id=contact)

    for entry, name in ((stage_change, "Stage change"), (status_change, "Status change")):
        edited = client.patch(f"/api/activities/{entry['id']}", json={"description": "Something else"})
        assert (edited.status_code, edited.json()) == (409, {"message": f"{name} entries can't be edited."})
        deleted = client.delete(f"/api/activities/{entry['id']}")
        assert (deleted.status_code, deleted.json()) == (409, {"message": f"{name} entries can't be deleted."})
    assert len(client.get("/api/activities").json()) == 2


def test_a_follow_up_can_be_marked_done_and_not_done_again(client, contact):
    body = {"type": "call", "description": "Intro", "contact_id": contact, "follow_up_date": "2026-12-21"}
    activity = client.post("/api/activities", json=body).json()
    assert (activity["follow_up_date"], activity["done"]) == ("2026-12-21", False)

    for done in (True, False):
        assert client.patch(f"/api/activities/{activity['id']}", json={"done": done}).json()["done"] is done


def test_done_is_only_kept_with_a_follow_up_date(client, contact):
    body = {"type": "call", "description": "Intro", "contact_id": contact, "done": True}

    logged = client.post("/api/activities", json=body).json()
    assert (logged["follow_up_date"], logged["done"]) == (None, False)
    edited = client.patch(f"/api/activities/{logged['id']}", json={"done": True}).json()
    assert (edited["follow_up_date"], edited["done"]) == (None, False)

    # So a follow-up date added later starts as not done, and shows on the dashboard.
    dated = client.patch(f"/api/activities/{logged['id']}", json={"follow_up_date": "2026-12-21"}).json()
    assert (dated["follow_up_date"], dated["done"]) == ("2026-12-21", False)

    with_a_date = client.post("/api/activities", json={**body, "follow_up_date": "2026-12-21"}).json()
    assert (with_a_date["follow_up_date"], with_a_date["done"]) == ("2026-12-21", True)


def test_taking_away_a_follow_up_date_clears_done(client, crm, contact):
    note = crm.note(contact_id=contact, follow_up_date=date(2026, 12, 21), done=True)

    cleared = client.patch(f"/api/activities/{note}", json={"follow_up_date": None}).json()

    assert (cleared["follow_up_date"], cleared["done"]) == (None, False)
