from datetime import timedelta

import pytest

from accountable.crm import activities, contacts
from accountable.crm.stages import STAGES, USUAL_PROBABILITY


@pytest.fixture
def organization(crm):
    return crm.organization()


@pytest.fixture
def contact(crm, organization):
    return crm.contact(organization)


def test_each_stage_has_its_usual_probability():
    assert USUAL_PROBABILITY == {
        "new": 5,
        "qualified": 20,
        "proposal": 40,
        "negotiation": 70,
        "won": 100,
        "lost": 0,
    }


@pytest.mark.parametrize("stage", STAGES)
def test_a_new_deal_takes_its_stages_usual_probability(crm, organization, contact, stage):
    deal = crm.deal(organization, contact, stage)

    assert crm.get_deal(deal)["probability"] == USUAL_PROBABILITY[stage]


@pytest.mark.parametrize("change", ["edit", "move"])
@pytest.mark.parametrize("stage", STAGES[1:])
def test_a_deal_takes_its_new_stages_usual_probability(crm, organization, contact, change, stage):
    deal = crm.deal(organization, contact, "new", probability=33)

    crm.edit_deal(deal, stage=stage) if change == "edit" else crm.move(deal, stage)

    assert crm.get_deal(deal)["stage"] == stage
    assert crm.get_deal(deal)["probability"] == USUAL_PROBABILITY[stage]


def test_a_probability_set_by_hand_is_kept_until_the_stage_changes(crm, organization, contact):
    deal = crm.deal(organization, contact, "proposal")

    crm.edit_deal(deal, probability=55)
    crm.edit_deal(deal, name="Rooftop solar 200 kW", value=170_000)
    crm.move(deal, "proposal", 0)
    assert crm.get_deal(deal)["probability"] == 55

    crm.move(deal, "negotiation")
    assert crm.get_deal(deal)["probability"] == 70


def test_a_probability_sent_with_a_new_open_stage_is_kept(crm, organization, contact):
    deal = crm.deal(organization, contact, "new")

    assert crm.edit_deal(deal, stage="proposal", probability=60)["probability"] == 60


@pytest.mark.parametrize(("stage", "fixed"), [("won", 100), ("lost", 0)])
def test_won_and_lost_probabilities_are_fixed_whatever_is_sent(crm, organization, contact, stage, fixed):
    added = crm.deal(organization, contact, stage, probability=50)
    moved = crm.deal(organization, contact, "proposal")

    assert crm.get_deal(added)["probability"] == fixed
    assert crm.edit_deal(added, probability=50)["probability"] == fixed
    assert crm.edit_deal(moved, stage=stage, probability=50)["probability"] == fixed


@pytest.mark.parametrize("change", ["edit", "move"])
def test_a_stage_change_adds_an_entry(crm, fixed_clock, organization, contact, change):
    deal = crm.deal(organization, contact, "proposal")
    fixed_clock.forward(days=3)

    crm.edit_deal(deal, stage="negotiation") if change == "edit" else crm.move(deal, "negotiation")

    [entry] = crm.activities(deal_id=deal)
    assert entry["type"] == "stage_change"
    assert entry["description"] == "Moved from Proposal to Negotiation"
    assert (entry["from_stage"], entry["to_stage"]) == ("proposal", "negotiation")
    assert entry["occurred_at"] == fixed_clock.time


def test_an_edit_that_keeps_the_stage_adds_no_entry(crm, organization, contact):
    deal = crm.deal(organization, contact, "proposal")

    crm.edit_deal(deal, stage="proposal", name="Rooftop solar 200 kW")

    assert crm.activities(deal_id=deal) == []


@pytest.mark.parametrize("stage", ["won", "lost"])
def test_the_close_date_becomes_today_on_won_and_lost(crm, fixed_clock, organization, contact, stage):
    later = fixed_clock.today + timedelta(days=90)
    moved = crm.deal(organization, contact, "proposal", close_date=later)
    edited = crm.deal(organization, contact, "proposal", close_date=later)

    assert crm.move(moved, stage)["close_date"] == fixed_clock.today
    assert crm.edit_deal(edited, stage=stage, close_date=later)["close_date"] == fixed_clock.today


def test_the_close_date_can_be_edited_after_a_deal_is_won(crm, fixed_clock, organization, contact):
    deal = crm.deal(organization, contact, "won")
    earlier = fixed_clock.today - timedelta(days=10)

    assert crm.edit_deal(deal, close_date=earlier)["close_date"] == earlier


@pytest.mark.parametrize("closed", ["won", "lost"])
def test_reopening_keeps_the_close_date(crm, fixed_clock, organization, contact, closed):
    deal = crm.deal(organization, contact, "proposal")
    closed_on = crm.move(deal, closed)["close_date"]
    fixed_clock.forward(days=5)

    reopened = crm.move(deal, "negotiation")

    assert reopened["close_date"] == closed_on
    assert reopened["probability"] == 70


def test_moving_between_won_and_lost_sets_the_close_date_again(crm, fixed_clock, organization, contact):
    deal = crm.deal(organization, contact, "won")
    fixed_clock.forward(days=5)

    assert crm.move(deal, "lost")["close_date"] == fixed_clock.today


@pytest.mark.parametrize("status", ["lead", "qualified"])
def test_winning_makes_the_main_contact_a_customer_with_one_entry(crm, organization, status):
    contact = crm.contact(organization, "Dana Ruiz", status)
    deal = crm.deal(organization, contact, "negotiation")

    saved = crm.move(deal, "won")

    assert saved["new_customer"] == {"id": contact, "name": "Dana Ruiz"}
    assert crm.get_contact(contact)["status"] == "customer"
    [entry] = crm.activities(contact_id=contact)
    assert entry["type"] == "status_change"
    assert entry["description"] == "Became a customer when Rooftop solar 180 kW was won"


def test_winning_again_adds_no_second_entry(crm, organization, contact):
    deal = crm.deal(organization, contact, "negotiation")
    crm.move(deal, "won")
    crm.move(deal, "negotiation")

    assert crm.move(deal, "won")["new_customer"] is None
    assert len(crm.activities(contact_id=contact)) == 1


def test_reopening_keeps_the_contact_a_customer(crm, organization, contact):
    deal = crm.deal(organization, contact, "negotiation")
    crm.move(deal, "won")

    crm.move(deal, "negotiation")

    assert crm.get_contact(contact)["status"] == "customer"


def test_losing_a_deal_changes_nobodys_status(crm, organization, contact):
    deal = crm.deal(organization, contact, "negotiation")

    assert crm.move(deal, "lost")["new_customer"] is None
    assert crm.get_contact(contact)["status"] == "lead"


def test_winning_with_no_main_contact_changes_nobody(crm, organization, contact):
    deal = crm.deal(organization, contact, "negotiation")
    crm.run(contacts.delete, contact)

    saved = crm.move(deal, "won")

    assert saved["stage"] == "won"
    assert saved["new_customer"] is None
    assert [entry["type"] for entry in crm.activities()] == ["stage_change"]


def test_a_deal_added_at_won_makes_a_customer_and_has_no_stage_change_entry(crm, organization, contact):
    deal = crm.deal(organization, contact, "won")

    assert crm.get_contact(contact)["status"] == "customer"
    assert [entry["type"] for entry in crm.activities(contact_id=contact)] == ["status_change"]
    assert crm.activities(deal_id=deal) == []


def test_an_edit_that_wins_a_deal_uses_its_new_name_and_new_contact(crm, organization, contact):
    new_contact = crm.contact(organization, "Marcus Bell")
    deal = crm.deal(organization, contact, "negotiation")

    saved = crm.edit_deal(deal, stage="won", name="Solar carport 90 kW", contact_id=new_contact)

    assert saved["new_customer"] == {"id": new_contact, "name": "Marcus Bell"}
    assert crm.get_contact(contact)["status"] == "lead"
    [entry] = crm.activities(contact_id=new_contact)
    assert entry["description"] == "Became a customer when Solar carport 90 kW was won"


def test_if_any_part_of_a_win_fails_nothing_is_saved(crm, monkeypatch, organization, contact):
    crm.deal(organization, crm.contact(organization, "Marcus Bell"), "won")
    deal = crm.deal(organization, contact, "negotiation")

    def everything():
        return (crm.column("won"), crm.get_deal(deal), crm.get_contact(contact), crm.activities())

    def fail(*_):
        raise RuntimeError("The disk is full")

    before = everything()
    monkeypatch.setattr(activities, "write_became_customer", fail)
    with pytest.raises(RuntimeError):
        crm.move(deal, "won")

    assert everything() == before
