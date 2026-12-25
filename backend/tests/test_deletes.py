import pytest

from accountable.core.errors import NotFound
from accountable.crm import activities, contacts, deals, organizations


class Records:
    """Harbor Logistics with a contact and a deal, an activity on each, and another organization beside it."""

    def __init__(self, crm):
        self.harbor = crm.organization("Harbor Logistics")
        self.dana = crm.contact(self.harbor, "Dana Ruiz")
        self.solar = crm.deal(self.harbor, self.dana, "negotiation")
        self.dana_note = crm.note(contact_id=self.dana)
        self.solar_note = crm.note(deal_id=self.solar)
        self.copperline = crm.organization("Copperline Grocers")
        self.marcus = crm.contact(self.copperline, "Marcus Bell")
        self.marcus_note = crm.note(contact_id=self.marcus)


@pytest.fixture
def records(crm):
    return Records(crm)


def ids(crm, module) -> set[int]:
    return {record["id"] for record in crm.run(module.list_all)}


def test_deleting_an_organization_keeps_its_contacts_and_deals_with_no_organization(crm, records):
    crm.run(organizations.delete, records.harbor)

    assert ids(crm, organizations) == {records.copperline}
    assert crm.get_contact(records.dana)["organization_id"] is None
    assert crm.get_contact(records.marcus)["organization_id"] == records.copperline
    deal = crm.get_deal(records.solar)
    assert (deal["organization_id"], deal["contact_id"]) == (None, records.dana)
    assert ids(crm, activities) == {records.dana_note, records.solar_note, records.marcus_note}


def test_deleting_a_contact_removes_their_activities_and_keeps_their_deals(crm, records):
    # Winning adds a status change entry to the contact, and a stage change entry to the deal.
    crm.move(records.solar, "won")
    stage_change = crm.activities(deal_id=records.solar)[-1]["id"]

    crm.run(contacts.delete, records.dana)

    assert ids(crm, contacts) == {records.marcus}
    deal = crm.get_deal(records.solar)
    assert (deal["organization_id"], deal["contact_id"]) == (records.harbor, None)
    assert ids(crm, activities) == {records.solar_note, stage_change, records.marcus_note}


def test_deleting_a_deal_removes_its_activities_and_nothing_else(crm, records):
    crm.move(records.solar, "won")
    became_customer = crm.activities(contact_id=records.dana)[-1]["id"]

    crm.run(deals.delete, records.solar)

    assert ids(crm, deals) == set()
    assert ids(crm, organizations) == {records.harbor, records.copperline}
    assert ids(crm, contacts) == {records.dana, records.marcus}
    assert ids(crm, activities) == {records.dana_note, became_customer, records.marcus_note}


def test_deleting_an_activity_removes_only_that_activity(crm, records):
    crm.run(activities.delete, records.dana_note)

    assert ids(crm, activities) == {records.solar_note, records.marcus_note}
    assert ids(crm, contacts) == {records.dana, records.marcus}
    assert ids(crm, deals) == {records.solar}


@pytest.mark.parametrize("module", [organizations, contacts, deals, activities])
def test_deleting_a_record_that_doesnt_exist_says_so(crm, module):
    with pytest.raises(NotFound):
        crm.run(module.delete, 999)


@pytest.mark.parametrize("kind", ["organization", "contact", "deal", "activity"])
def test_a_deleted_records_id_is_never_used_again(crm, records, kind):
    """Each list's newest record is deleted, so the next one would take its number if numbers were reused."""
    newest, module, add_another = {
        "organization": (records.copperline, organizations, lambda: crm.organization("Alder Valley Schools")),
        "contact": (records.marcus, contacts, lambda: crm.contact(records.harbor, "Priya Shah")),
        "deal": (records.solar, deals, lambda: crm.deal(records.harbor, records.dana)),
        "activity": (records.marcus_note, activities, lambda: crm.note(contact_id=records.dana)),
    }[kind]

    crm.run(module.delete, newest)

    assert add_another() > newest
