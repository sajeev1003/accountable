"""A web page on another site can't read or change the data, though the browser it runs in is on this computer.

These go through every address the app has, so one added later is checked too.
"""

import json
from typing import Any

import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from accountable.core.settings import Settings
from accountable.main import create_app

LISTS = ("organizations", "contacts", "deals", "activities")
ANOTHER_SITE = "https://attacker.example"
OTHER_NAMES = ["attacker.example", "attacker.example:8000", "localhost.attacker.example", "192.168.1.20"]


@pytest.fixture
def app(db_path):
    """Accountable with the sample data, and with the address the end-to-end tests use to remove everything."""
    app = create_app(Settings(db_path=db_path, testing=True))
    yield app
    app.state.engine.dispose()


@pytest.fixture
def client(app):
    with TestClient(app, base_url="http://localhost") as client:
        yield client


def operations(app: FastAPI) -> list[tuple[str, str]]:
    """Every address of the API, with its method, such as ("PATCH", "/api/deals/{id}")."""
    found = [(method.upper(), path) for path, methods in app.openapi()["paths"].items() for method in methods]
    assert ("POST", "/api/test/reset") in found
    return found


def addresses(app: FastAPI) -> list[tuple[str, str]]:
    """Every address the app answers, with its method. An id in one is 1, a record the sample data has."""
    found = [(method, path.replace("{id}", "1")) for method, path in operations(app)]
    return [*found, ("GET", "/docs"), ("GET", "/openapi.json")]


def everything(client: TestClient) -> dict[str, list[dict[str, Any]]]:
    return {kind: client.get(f"/api/{kind}").json() for kind in LISTS}


def changes_it_accepts(client: TestClient) -> dict[tuple[str, str], tuple[str, dict[str, Any]]]:
    """
    For each address that takes a body, such as ("PATCH", "/api/deals/{id}"), a change it saves when that's sent as
    JSON the way the app sends it: the address with an id in it, and the body.
    """
    contact = client.get("/api/contacts").json()[0]
    note = next(activity for activity in client.get("/api/activities").json() if activity["type"] == "note")
    works_at = contact["organization_id"]
    return {
        ("POST", "/api/organizations"): ("/api/organizations", {"name": "Planted Ltd"}),
        ("PATCH", "/api/organizations/{id}"): ("/api/organizations/1", {"name": "Renamed Ltd"}),
        ("POST", "/api/contacts"): ("/api/contacts", {"name": "Planted Person", "organization_id": works_at}),
        ("PATCH", "/api/contacts/{id}"): ("/api/contacts/1", {"name": "Renamed Person"}),
        ("POST", "/api/deals"): (
            "/api/deals",
            {"name": "Planted deal", "value": 1, "stage": "new", "organization_id": works_at, "contact_id": contact["id"]},
        ),
        ("PATCH", "/api/deals/{id}"): ("/api/deals/1", {"name": "Renamed deal"}),
        ("POST", "/api/deals/{id}/move"): ("/api/deals/1/move", {"stage": "won", "index": 0}),
        ("POST", "/api/activities"): (
            "/api/activities",
            {"type": "note", "description": "Planted note", "contact_id": contact["id"]},
        ),
        ("PATCH", "/api/activities/{id}"): (f"/api/activities/{note['id']}", {"description": "Renamed note"}),
        # Last, because it replaces everything.
        ("POST", "/api/test/reset"): ("/api/test/reset", {"data": "empty"}),
    }


@pytest.mark.parametrize("name", ["localhost:5173", "127.0.0.1:8000", "LOCALHOST"])
def test_requests_sent_to_this_computer_are_answered(client, name):
    assert client.get("/api/organizations", headers={"host": name}).status_code == 200


@pytest.mark.parametrize("name", OTHER_NAMES)
def test_every_address_refuses_requests_sent_to_any_other_name(app, client, name):
    """A web page that points its own name at 127.0.0.1 (DNS rebinding) can't read or change the data."""
    before = everything(client)

    answers = {
        (method, path): client.request(method, path, json={}, headers={"host": name}).status_code
        for method, path in addresses(app)
    }

    assert {address: status for address, status in answers.items() if status != 400} == {}
    assert everything(client) == before


@pytest.mark.parametrize(
    "content_type",
    [None, "text/plain", "application/x-www-form-urlencoded", "multipart/form-data; boundary=x"],
)
def test_a_change_sent_the_way_any_site_can_send_one_is_refused(app, client, content_type):
    """
    A page on another site can make the browser send these without asking first. The data is safe because the backend
    only takes JSON that says it's JSON, which can't be sent that way.
    """
    accepted = changes_it_accepts(client)
    assert set(accepted) == {(method, path) for method, path in operations(app) if method in ("POST", "PATCH")}
    before = everything(client)
    headers = {"origin": ANOTHER_SITE} | ({"content-type": content_type} if content_type else {})

    answers = {
        path: client.request(method, path, content=json.dumps(body), headers=headers).status_code
        for (method, _), (path, body) in accepted.items()
    }

    assert {path: status for path, status in answers.items() if status != 422} == {}
    assert everything(client) == before


def test_the_same_changes_sent_as_json_are_saved(client):
    """Shows that each change above was refused for the way it was sent, and not for what was in it."""
    for (method, _), (path, body) in changes_it_accepts(client).items():
        response = client.request(method, path, json=body, headers={"origin": "http://localhost:5173"})
        assert response.status_code < 300, (path, response.text)


def test_other_sites_are_never_allowed_to_read_answers_or_send_other_requests(app, client):
    """
    For anything else, such as a delete, the browser asks first. The backend never says yes, and never says that
    another site may read what it sends back.
    """
    allowed = {}
    for method, path in addresses(app):
        asking = client.options(
            path,
            headers={
                "origin": ANOTHER_SITE,
                "access-control-request-method": method,
                "access-control-request-headers": "content-type",
            },
        )
        answer = client.request(method, path, headers={"origin": ANOTHER_SITE}) if method == "GET" else asking
        for response in (asking, answer):
            permission = {key: value for key, value in response.headers.items() if key.startswith("access-control-")}
            if permission:
                allowed[(method, path)] = permission

    assert allowed == {}
