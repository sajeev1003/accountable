import json
from pathlib import Path

import pytest

from accountable.crm import organizations

# Groups of names that count as the same, which the browser's tests check too.
SAME_NAMES = Path(__file__).parents[2] / "frontend" / "src" / "lib" / "sameNames.json"


@pytest.fixture
def organization(crm):
    return crm.organization("Harbor Logistics")


@pytest.fixture
def contact(crm, organization):
    return crm.contact(organization)


@pytest.fixture
def new_deal(organization, contact):
    return {
        "name": "EV chargers ×12",
        "organization_id": organization,
        "contact_id": contact,
        "stage": "proposal",
        "value": 78_000,
    }


def errors(response) -> dict[str, str]:
    assert response.status_code == 422
    assert list(response.json()) == ["errors"]
    return response.json()["errors"]


@pytest.mark.parametrize("name", ["Harbor Logistics", "HARBOR logistics", "  harbor logistics  "])
def test_organization_names_are_unique_whatever_the_case(client, organization, name):
    assert errors(client.post("/api/organizations", json={"name": name})) == {
        "name": "That organization already exists"
    }


def test_organization_names_are_unique_with_accents_too(client, crm):
    crm.organization("École Primaire")

    assert "name" in errors(client.post("/api/organizations", json={"name": "ÉCOLE PRIMAIRE"}))
    # The same letters, with the accent stored as a separate character.
    assert "name" in errors(client.post("/api/organizations", json={"name": "E\u0301cole Primaire"}))
    assert client.post("/api/organizations", json={"name": "Ecole Primaire"}).status_code == 201


def test_organization_names_count_as_the_same_as_the_browser_counts_them(client):
    """The browser's tests check the same groups of names, so its duplicate check and this one always agree."""
    groups = json.loads(SAME_NAMES.read_text(encoding="utf-8"))

    for first, *others in groups:
        # Each group's first name is added, so it differs from every group added before it.
        assert client.post("/api/organizations", json={"name": first}).status_code == 201, first
        for name in others:
            assert "name" in errors(client.post("/api/organizations", json={"name": name})), name


def test_an_organization_can_change_the_case_of_its_own_name_but_not_take_anothers(client, crm, organization):
    crm.organization("Copperline Grocers")
    address = f"/api/organizations/{organization}"

    assert client.patch(address, json={"name": "HARBOR Logistics"}).json()["name"] == "HARBOR Logistics"
    assert "name" in errors(client.patch(address, json={"name": "copperline grocers"}))


def test_the_name_of_a_deleted_organization_can_be_used_again(client, crm, organization):
    crm.run(organizations.delete, organization)

    assert client.post("/api/organizations", json={"name": "Harbor Logistics"}).status_code == 201


@pytest.mark.parametrize("address", ["/api/organizations", "/api/contacts", "/api/deals"])
@pytest.mark.parametrize("body", [{}, {"name": None}, {"name": "   "}, {"name": 7}])
def test_names_are_required(client, address, body):
    assert errors(client.post(address, json=body))["name"] == "Enter a name"


def test_a_name_cant_be_cleared(client, organization):
    assert errors(client.patch(f"/api/organizations/{organization}", json={"name": ""})) == {"name": "Enter a name"}


def test_text_is_trimmed_and_blank_text_is_left_out(client):
    body = {"name": "  Pinecrest Hotels ", "industry": "  Hospitality ", "website": "  ", "notes": ""}

    added = client.post("/api/organizations", json=body).json()

    assert added["name"] == "Pinecrest Hotels"
    assert (added["industry"], added["website"], added["notes"]) == ("Hospitality", None, None)


@pytest.mark.parametrize(
    ("typed", "saved"),
    [
        ("harborlogistics.example", "https://harborlogistics.example"),
        ("  www.harborlogistics.example/about-us ", "https://www.harborlogistics.example/about-us"),
        ("http://harborlogistics.example", "http://harborlogistics.example"),
        ("HTTPS://harborlogistics.example:8443/?q=1", "HTTPS://harborlogistics.example:8443/?q=1"),
    ],
)
def test_https_is_added_to_a_website_that_has_none(client, typed, saved):
    assert client.post("/api/organizations", json={"name": "Harbor", "website": typed}).json()["website"] == saved


@pytest.mark.parametrize(
    "website",
    [
        "javascript:alert(1)",
        "javascript://x.example/%0aalert(1)",
        "ftp://files.example",
        "mailto:dana@harbor.example",
        "data:text/html,hello",
        "not a website",
        "harbor",
        "https://",
        "//harbor.example",
    ],
)
def test_other_kinds_of_address_are_refused(client, website):
    assert errors(client.post("/api/organizations", json={"name": "Harbor", "website": website})) == {
        "website": "Enter a web address, such as harborlogistics.example"
    }


@pytest.mark.parametrize(
    "email",
    [
        "dana",
        "dana@",
        "@harbor.example",
        "dana@harbor",
        "da na@harbor.example",
        "dana@harbor.example, sam@harbor.example",
        "dana@harbor..example",
    ],
)
def test_an_email_must_look_like_one(client, organization, email):
    body = {"name": "Dana Ruiz", "organization_id": organization, "email": email}

    assert errors(client.post("/api/contacts", json=body)) == {
        "email": "Enter an email address, such as dana@harborlogistics.example"
    }


def test_a_new_contact_is_a_lead_unless_told_otherwise(client, organization):
    body = {"name": "Dana Ruiz", "organization_id": organization, "email": " dana@harbor.example "}

    added = client.post("/api/contacts", json=body).json()
    assert (added["status"], added["email"]) == ("lead", "dana@harbor.example")
    assert client.post("/api/contacts", json={**body, "status": "qualified"}).json()["status"] == "qualified"
    assert errors(client.post("/api/contacts", json={**body, "status": "friend"})) == {"status": "Choose a status"}


@pytest.mark.parametrize("value", [0, 1, 100_000_000])
def test_a_deals_value_can_be_anything_from_nothing_to_a_hundred_million(client, new_deal, value):
    assert client.post("/api/deals", json={**new_deal, "value": value}).json()["value"] == value


@pytest.mark.parametrize("value", [-1, 100_000_001, 99.5, "lots", None, True])
def test_any_other_value_is_refused(client, new_deal, value):
    assert errors(client.post("/api/deals", json={**new_deal, "value": value})) == {
        "value": "Enter whole dollars, from $0 to $100,000,000"
    }


@pytest.mark.parametrize("probability", [-1, 101, 33.3])
def test_a_probability_is_a_whole_number_from_0_to_100(client, new_deal, probability):
    assert errors(client.post("/api/deals", json={**new_deal, "probability": probability})) == {
        "probability": "Enter a whole number from 0 to 100"
    }


def test_every_missing_field_gets_its_own_message(client):
    assert errors(client.post("/api/deals", json={})) == {
        "name": "Enter a name",
        "stage": "Choose a stage",
        "value": "Enter whole dollars, from $0 to $100,000,000",
    }


def test_a_new_deal_closes_in_30_days_or_today_at_won_or_lost(client, fixed_clock, new_deal):
    def close_date(**values):
        return client.post("/api/deals", json={**new_deal, **values}).json()["close_date"]

    assert close_date() == "2027-01-17"
    assert close_date(stage="won") == "2026-12-18"
    assert close_date(stage="lost") == "2026-12-18"
    assert close_date(close_date="2027-03-01") == "2027-03-01"
    assert close_date(stage="won", close_date="2026-11-30") == "2026-11-30"


def test_a_patch_changes_only_the_fields_it_is_sent(client, new_deal):
    deal = client.post("/api/deals", json=new_deal).json()

    changed = client.patch(f"/api/deals/{deal['id']}", json={"value": 80_000}).json()

    assert {**changed, "updated_at": None} == {**deal, "value": 80_000, "updated_at": None}


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals", "activities"])
@pytest.mark.parametrize("id", ["999", "0", "99999999999999999999", "abc"])
def test_a_record_that_doesnt_exist_is_404(client, kind, id):
    for response in (client.patch(f"/api/{kind}/{id}", json={}), client.delete(f"/api/{kind}/{id}")):
        assert response.status_code == 404
        assert response.json() == {"message": "That record doesn't exist. It may have been deleted."}


def test_moving_a_deal_that_doesnt_exist_is_404(client):
    assert client.post("/api/deals/999/move", json={"stage": "won", "index": 0}).status_code == 404


def test_a_move_needs_a_stage_and_a_place(client, new_deal):
    deal = client.post("/api/deals", json=new_deal).json()

    assert errors(client.post(f"/api/deals/{deal['id']}/move", json={"stage": "sold", "index": -1})) == {
        "stage": "Choose a stage",
        "index": "Choose a place in the column",
    }
