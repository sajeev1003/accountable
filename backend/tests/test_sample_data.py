"""The sample data must follow docs/spec.md, 1.7, whatever day it's seeded on."""

import re
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta

import pytest
import sqlalchemy as sa

from accountable.core.db import writing
from accountable.crm import sample_data
from accountable.crm.sample_data import LARGE, NORMAL
from accountable.crm.stages import OPEN_STAGES, STAGES, USUAL_PROBABILITY, is_open
from accountable.crm.tables import metadata

# An ordinary day, then the ones most likely to break something: the first and last days of a year,
# a leap day, the first of a month, and the day after a leap day a year earlier.
DAYS = [
    date(2026, 12, 18),
    date(2027, 1, 1),
    date(2028, 2, 29),
    date(2026, 6, 1),
    date(2026, 12, 31),
    date(2025, 3, 1),
]


class Sample:
    def __init__(self, engine: sa.Engine, today: date, now: datetime):
        self.today = today
        self.now = now
        with engine.connect() as connection:
            for table in metadata.sorted_tables:
                rows = [dict(row) for row in connection.execute(sa.select(table).order_by(table.c.id)).mappings()]
                setattr(self, table.name, rows)
        self.contact = {contact["id"]: contact for contact in self.contacts}
        self.won = [deal for deal in self.deals if deal["stage"] == "won"]
        self.lost = [deal for deal in self.deals if deal["stage"] == "lost"]
        self.open = [deal for deal in self.deals if is_open(deal["stage"])]
        self.logged = [activity for activity in self.activities if activity["type"] in ("note", "call", "email")]


@pytest.fixture(params=DAYS, ids=str)
def day(request, fixed_clock):
    fixed_clock.set_date(request.param)
    return request.param


@pytest.fixture(params=[NORMAL, LARGE], ids=["normal", "large"])
def size(request):
    return request.param


@pytest.fixture
def sample(engine, fixed_clock, day, size) -> Sample:
    with writing(engine) as connection:
        sample_data.fill(connection, size)
    return Sample(engine, day, fixed_clock.time)


def month_of(day: date) -> tuple[int, int]:
    return day.year, day.month


def last_12_months(today: date) -> list[tuple[int, int]]:
    months = [month_of(today)]
    while len(months) < 12:
        year, month = months[-1]
        months.append((year - 1, 12) if month == 1 else (year, month - 1))
    return months


def test_the_number_of_records(sample, size):
    expected = {"organizations": 24, "contacts": 90, "deals": 70, "won": 30, "lost": 12, "open": 28, "logged": 300}
    if size is LARGE:
        assert len(sample.organizations) == 250
        assert len(sample.contacts) == 1000
        assert len(sample.deals) == 500
        assert 4_800 <= len(sample.activities) <= 5_200
    else:
        assert {name: len(getattr(sample, name)) for name in expected} == expected


def test_organizations(sample):
    assert len({organization["industry"] for organization in sample.organizations}) == 8
    names = [organization["name"].casefold() for organization in sample.organizations]
    assert len(names) == len(set(names))


def test_contacts(sample):
    share = {status: count / len(sample.contacts) for status, count in Counter(c["status"] for c in sample.contacts).items()}
    assert share["lead"] == pytest.approx(0.40, abs=0.03)
    assert share["qualified"] == pytest.approx(0.25, abs=0.03)
    assert share["customer"] == pytest.approx(0.35, abs=0.03)
    assert all(contact["organization_id"] for contact in sample.contacts)
    assert all(sample.contact[deal["contact_id"]]["status"] == "customer" for deal in sample.won)


def test_deals_won_and_lost(sample):
    months = last_12_months(sample.today)
    assert {month_of(deal["close_date"]) for deal in sample.won} == set(months)
    assert {month_of(deal["close_date"]) for deal in sample.lost} <= set(months)
    assert all(deal["close_date"] <= sample.today for deal in sample.won + sample.lost)


def test_open_deals(sample, size):
    assert Counter(deal["stage"] for deal in sample.open).keys() == set(OPEN_STAGES)
    late = [deal for deal in sample.open if deal["close_date"] < sample.today]
    assert len(late) == size.late
    assert all(deal["close_date"] <= sample.today + timedelta(days=123) for deal in sample.open)


def test_every_deal(sample):
    for deal in sample.deals:
        assert sample.contact[deal["contact_id"]]["organization_id"] == deal["organization_id"]
        assert deal["probability"] == USUAL_PROBABILITY[deal["stage"]]
        assert 8_000 <= deal["value"] <= 350_000
    assert min(deal["value"] for deal in sample.deals) < 15_000
    assert max(deal["value"] for deal in sample.deals) > 250_000


def test_positions_run_from_the_top_of_each_column(sample):
    for stage in STAGES:
        positions = sorted(deal["position"] for deal in sample.deals if deal["stage"] == stage)
        assert positions == list(range(len(positions)))


def test_stage_history_walks_each_deal_to_its_stage_in_order_before_its_close_date(sample):
    changes = defaultdict(list)
    for activity in sample.activities:
        if activity["type"] == "stage_change":
            changes[activity["deal_id"]].append(activity)
    for deal in sample.deals:
        stage, when = "new", deal["created_at"]
        for change in changes[deal["id"]]:
            assert change["from_stage"] == stage
            assert change["occurred_at"] > when
            assert change["occurred_at"].astimezone().date() <= deal["close_date"]
            if change["to_stage"] != "lost":
                assert STAGES.index(change["to_stage"]) == STAGES.index(stage) + 1
            stage, when = change["to_stage"], change["occurred_at"]
        assert stage == deal["stage"]
        if not is_open(stage):
            assert when.astimezone().date() == deal["close_date"]


def test_each_contacts_first_win_has_one_status_entry_at_the_same_moment(sample):
    first_win = {}
    for activity in sample.activities:
        if activity["to_stage"] == "won":
            deal = next(deal for deal in sample.deals if deal["id"] == activity["deal_id"])
            first_win.setdefault(deal["contact_id"], (activity["occurred_at"], deal["name"]))
    entries = [activity for activity in sample.activities if activity["type"] == "status_change"]
    assert {entry["contact_id"]: (entry["occurred_at"], entry["description"]) for entry in entries} == {
        contact: (when, f"Became a customer when {name} was won") for contact, (when, name) in first_win.items()
    }
    assert len(entries) == len(first_win)


def test_logged_activities_are_spread_over_the_past_year(sample):
    days = [activity["occurred_at"].astimezone().date() for activity in sample.logged]
    assert min(days) >= sample.today - timedelta(days=366)
    assert {month_of(day) for day in days} >= set(last_12_months(sample.today)[1:])
    assert {activity["type"] for activity in sample.logged} == {"note", "call", "email"}


def test_nothing_is_dated_after_now(sample):
    assert all(activity["occurred_at"] <= sample.now for activity in sample.activities)
    assert all(deal["created_at"] <= sample.now for deal in sample.deals)


def test_follow_ups(sample, size):
    waiting = [activity["follow_up_date"] for activity in sample.logged if activity["follow_up_date"] and not activity["done"]]
    in_14_days = sample.today + timedelta(days=14)
    assert sum(day < sample.today for day in waiting) == len(size.overdue)
    assert sum(day == sample.today for day in waiting) == size.due_today
    assert sum(sample.today < day <= in_14_days for day in waiting) == len(size.upcoming)
    assert max(waiting) <= in_14_days
    if size is NORMAL:
        assert (len(size.overdue), size.due_today, len(size.upcoming)) == (6, 2, 8)

    done = [activity["follow_up_date"] for activity in sample.logged if activity["done"]]
    assert len(done) >= 10
    assert all(day and day < sample.today for day in done)


def test_nothing_points_at_a_real_business(sample):
    for organization in sample.organizations:
        assert re.fullmatch(r"https://[a-z0-9]+\.example", organization["website"])
    for contact in sample.contacts:
        assert contact["email"] is None or re.fullmatch(r"[a-z.]+@[a-z0-9]+\.example", contact["email"])
        assert contact["phone"] is None or re.fullmatch(r"\(\d{3}\) 555-01\d\d", contact["phone"])


@pytest.mark.parametrize("hour", [0, 6, 23])
def test_it_works_at_any_time_of_day(fixed_clock, day, size, hour):
    """Just after midnight on the first of a month, this month's win still has to be this month."""
    fixed_clock.time = datetime(day.year, day.month, day.day, hour, 0, 30).astimezone()

    rows = {table.name: rows for table, rows in sample_data.build(fixed_clock.time, size).items()}

    assert all(activity["occurred_at"] <= fixed_clock.time for activity in rows["activities"])
    for activity in rows["activities"]:
        if activity["to_stage"] in ("won", "lost"):
            deal = next(deal for deal in rows["deals"] if deal["id"] == activity["deal_id"])
            assert activity["occurred_at"].astimezone().date() == deal["close_date"]


def test_the_same_day_gives_the_same_data(day, size):
    """Only the times of today's own entries depend on the time of day."""
    night, morning, evening, again = (
        sample_data.build(datetime(day.year, day.month, day.day, hour).astimezone(), size) for hour in (1, 10, 16, 16)
    )
    assert evening == again

    def without_times(built):
        return [
            [{name: value for name, value in row.items() if not isinstance(value, datetime)} for row in rows]
            for rows in built.values()
        ]

    assert without_times(night) == without_times(morning) == without_times(evening)
