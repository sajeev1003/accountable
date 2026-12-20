import pytest

from accountable.core.errors import FieldErrors
from accountable.crm import contacts, deals, organizations

MISMATCH = {"contact_id": "Choose a contact who works at this organization"}


@pytest.fixture
def harbor(crm):
    return crm.organization("Harbor Logistics")


@pytest.fixture
def copperline(crm):
    return crm.organization("Copperline Grocers")


@pytest.fixture
def dana(crm, harbor):
    return crm.contact(harbor, "Dana Ruiz")


@pytest.fixture
def marcus(crm, copperline):
    return crm.contact(copperline, "Marcus Bell")


def errors_from(call) -> dict[str, str]:
    with pytest.raises(FieldErrors) as raised:
        call()
    return raised.value.errors


@pytest.mark.parametrize("organization_id", [None, 999])
def test_a_new_contact_needs_an_organization(crm, organization_id):
    values = {"name": "Dana Ruiz", "status": "lead", "organization_id": organization_id}

    assert errors_from(lambda: crm.run(contacts.add, values)) == {"organization_id": "Choose an organization"}


def test_a_new_deal_needs_an_organization_and_a_main_contact(crm, harbor, dana):
    both = {"organization_id": "Choose an organization", "contact_id": "Choose a main contact"}

    assert errors_from(lambda: crm.deal(None, None)) == both
    assert errors_from(lambda: crm.deal(999, 999)) == both
    assert errors_from(lambda: crm.deal(harbor, None)) == {"contact_id": "Choose a main contact"}
    assert errors_from(lambda: crm.deal(None, dana)) == {"organization_id": "Choose an organization"}
    assert crm.run(deals.list_all) == []


def test_a_new_deals_contact_must_work_at_its_organization(crm, harbor, marcus):
    assert errors_from(lambda: crm.deal(harbor, marcus)) == MISMATCH


def test_a_contacts_organization_can_be_changed_but_not_cleared(crm, dana, copperline):
    assert errors_from(lambda: crm.run(contacts.edit, dana, {"organization_id": None})) == {
        "organization_id": "Choose an organization"
    }
    assert crm.run(contacts.edit, dana, {"organization_id": copperline})["organization_id"] == copperline


def test_a_contact_with_no_organization_can_be_saved_with_it_still_blank(crm, harbor, dana):
    crm.run(organizations.delete, harbor)

    saved = crm.run(contacts.edit, dana, {"organization_id": None, "job_title": "Facilities manager"})

    assert (saved["organization_id"], saved["job_title"]) == (None, "Facilities manager")


def test_a_deals_links_cant_be_cleared(crm, harbor, dana):
    deal = crm.deal(harbor, dana)

    assert errors_from(lambda: crm.edit_deal(deal, organization_id=None)) == {
        "organization_id": "Choose an organization"
    }
    assert errors_from(lambda: crm.edit_deal(deal, contact_id=None)) == {"contact_id": "Choose a main contact"}


def test_a_deal_with_blank_links_can_be_saved_with_them_still_blank(crm, harbor, dana):
    deal = crm.deal(harbor, dana)
    crm.run(contacts.delete, dana)
    crm.run(organizations.delete, harbor)

    saved = crm.edit_deal(deal, organization_id=None, contact_id=None, value=90_000)

    assert (saved["organization_id"], saved["contact_id"], saved["value"]) == (None, None, 90_000)


def test_changing_the_organization_or_the_contact_checks_they_match(crm, harbor, copperline, dana, marcus):
    deal = crm.deal(harbor, dana)

    assert errors_from(lambda: crm.edit_deal(deal, organization_id=copperline)) == MISMATCH
    assert errors_from(lambda: crm.edit_deal(deal, contact_id=marcus)) == MISMATCH

    saved = crm.edit_deal(deal, organization_id=copperline, contact_id=marcus)
    assert (saved["organization_id"], saved["contact_id"]) == (copperline, marcus)


def test_a_link_to_a_record_that_doesnt_exist_is_refused(crm, harbor, dana):
    deal = crm.deal(harbor, dana)

    assert errors_from(lambda: crm.edit_deal(deal, organization_id=999)) == {
        "organization_id": "Choose an organization"
    }
    assert errors_from(lambda: crm.edit_deal(deal, contact_id=999)) == {"contact_id": "Choose a main contact"}


def test_a_deal_whose_contact_moved_to_another_company_can_still_be_saved(crm, harbor, copperline, dana):
    deal = crm.deal(harbor, dana)
    crm.run(contacts.edit, dana, {"organization_id": copperline})

    # Both links are sent, unchanged, the way a form might.
    saved = crm.edit_deal(deal, organization_id=harbor, contact_id=dana, value=90_000)

    assert (saved["organization_id"], saved["contact_id"], saved["value"]) == (harbor, dana, 90_000)
    assert crm.move(deal, "won")["new_customer"] == {"id": dana, "name": "Dana Ruiz"}


def test_the_contact_cant_be_changed_while_the_organization_is_none(crm, harbor, copperline, dana, marcus):
    deal = crm.deal(harbor, dana)
    crm.run(organizations.delete, harbor)

    assert errors_from(lambda: crm.edit_deal(deal, contact_id=marcus)) == {
        "contact_id": "Choose an organization first"
    }
    assert crm.edit_deal(deal, contact_id=dana, value=90_000)["value"] == 90_000
    assert crm.edit_deal(deal, organization_id=copperline, contact_id=marcus)["contact_id"] == marcus


def test_a_deal_with_no_main_contact_can_change_organization(crm, harbor, copperline, dana):
    deal = crm.deal(harbor, dana)
    crm.run(contacts.delete, dana)

    assert crm.edit_deal(deal, organization_id=copperline, contact_id=None)["organization_id"] == copperline
