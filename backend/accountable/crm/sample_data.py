"""The sample data: a made-up business that sells and installs commercial solar, battery storage, LED lighting
and EV charging (docs/spec.md, 1.7).

The same day always gives the same data, with every date relative to that day. The normal and the large set
come from the same code. Companies and people are invented, web and email addresses end in .example, and phone
numbers are from the 555-01xx range, so nothing points at anyone real.
"""

import random
from collections import defaultdict
from collections.abc import Iterator
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from typing import Any

import sqlalchemy as sa

from accountable.core import clock
from accountable.crm.activities import became_customer_description, stage_change_description
from accountable.crm.stages import OPEN_STAGES, USUAL_PROBABILITY, Stage, is_open
from accountable.crm.tables import activities, contacts, deals, metadata, organizations

SEED = 2026


@dataclass(frozen=True)
class Size:
    organizations: int
    contacts: int
    won: tuple[int, ...]  # How many deals were won in each of the last 12 months, oldest first
    lost: tuple[int, ...]
    open: dict[Stage, int]
    late: int  # How many of the open deals are past their close date
    logged: int  # Notes, calls and emails, follow-ups included
    overdue: tuple[int, ...]  # How many days ago each overdue follow-up was due
    due_today: int
    upcoming: tuple[int, ...]  # In how many days each upcoming follow-up is due


NORMAL = Size(
    organizations=24,
    contacts=90,
    won=(2, 2, 3, 2, 3, 2, 3, 2, 3, 3, 3, 2),
    lost=(1, 0, 1, 2, 1, 1, 0, 2, 1, 1, 1, 1),
    open={"new": 8, "qualified": 7, "proposal": 7, "negotiation": 6},
    late=5,
    logged=300,
    overdue=(12, 9, 6, 4, 3, 1),
    due_today=2,
    upcoming=(2, 3, 5, 6, 8, 9, 12, 14),
)

LARGE = Size(
    organizations=250,
    contacts=1000,
    won=(18, 17, 24, 18, 26, 19, 25, 18, 26, 24, 27, 18),
    lost=(8, 6, 9, 12, 8, 8, 6, 12, 8, 8, 8, 7),
    open={"new": 40, "qualified": 35, "proposal": 35, "negotiation": 30},
    late=25,
    logged=3250,
    overdue=tuple(1 + day % 20 for day in range(30)),
    due_today=8,
    upcoming=tuple(1 + day % 14 for day in range(42)),
)

ORGANIZATIONS = [
    ("Harbor Logistics", "Logistics"),
    ("Copperline Grocers", "Retail"),
    ("Alder Valley Schools", "Education"),
    ("Northgate Medical", "Healthcare"),
    ("Pinecrest Hotels", "Hospitality"),
    ("Stonebridge Fabrication", "Manufacturing"),
    ("Fairview Dairy", "Agriculture"),
    ("Riverside Property Group", "Property"),
    ("Granite Peak Brewing", "Manufacturing"),
    ("Lakeshore Clinic", "Healthcare"),
    ("Fernhill Library Trust", "Education"),
    ("Summit Self Storage", "Property"),
    ("Bluewater Marina", "Hospitality"),
    ("Marlow Bakery Co.", "Retail"),
    ("Redwood Freight", "Logistics"),
    ("Cedar Hollow Farms", "Agriculture"),
    ("Ironwood Machining", "Manufacturing"),
    ("Brightwater College", "Education"),
    ("Sunfield Orchards", "Agriculture"),
    ("Maple Street Dental", "Healthcare"),
    ("Old Mill Outfitters", "Retail"),
    ("Cascade Cold Storage", "Logistics"),
    ("Meridian Office Parks", "Property"),
    ("Juniper Lodge", "Hospitality"),
]

# More organizations for the large set: a place, then what they do.
PLACES = [
    "Amber Ridge", "Ashford", "Bayview", "Birchwood", "Canyon Creek", "Clearwater", "Cobalt Bay", "Cottonwood",
    "Dunmore", "Eastgate", "Elm Grove", "Foxglove", "Glenmoor", "Hawthorn", "Highland", "Kestrel", "Larkspur",
    "Millbrook", "Oakhurst", "Prairie View", "Quarry Hill", "Rosewood", "Silver Lake", "Thornbury", "Willow Bend",
]  # fmt: skip
TRADES = {
    "Logistics": ["Freight", "Distribution"],
    "Manufacturing": ["Metalworks", "Packaging"],
    "Hospitality": ["Hotel", "Event Center"],
    "Retail": ["Market", "Home Supply"],
    "Education": ["Academy", "Community College"],
    "Healthcare": ["Family Clinic", "Veterinary Hospital"],
    "Agriculture": ["Growers", "Creamery"],
    "Property": ["Realty", "Business Park"],
}

FIRST_NAMES = [
    "Dana", "Marcus", "Hana", "Theo", "Luis", "Priya", "Grace", "Owen", "Amara", "Felix", "Noor", "Victor", "Leah",
    "Samir", "Ingrid", "Caleb", "Yuki", "Rosa", "Dmitri", "Beth", "Kwame", "Elena", "Tomas", "Aisha", "Wesley",
    "Mei", "Patrick", "Lucia", "Arjun", "Nadia", "Colin", "Fatima", "Hugo", "Simone", "Ravi", "Greta", "Andre",
    "Keiko", "Miles", "Zara",
]  # fmt: skip
LAST_NAMES = [
    "Ruiz", "Bell", "Okafor", "Lindqvist", "Ortega", "Raman", "Whitfield", "Novak", "Mensah", "Castellano", "Haddad",
    "Pruitt", "Sorensen", "Kapoor", "Delgado", "Friedman", "Tanaka", "Oyelaran", "Brandt", "Callahan", "Moreau",
    "Iyer", "Vasquez", "Thornton", "Petrov", "Nakamura", "Osei", "Larsen", "Quintero", "Abbott", "Rahman", "Sinclair",
    "Keller", "Duarte", "Fontaine", "Holloway", "Mbeki", "Reyes", "Stavros", "Winslow",
]  # fmt: skip
JOB_TITLES = [
    "Facilities manager", "Operations director", "Owner", "Finance manager", "Sustainability lead", "Office manager",
    "General manager", "Head of maintenance", "Procurement manager", "Site manager", "Chief financial officer",
]  # fmt: skip
AREA_CODES = ["206", "303", "312", "415", "503", "512", "602", "617", "704", "919"]

ORGANIZATION_NOTES = [
    "Prefers to hear from us by email. Invoices go to the finance team.",
    "Lease on the main building runs for nine more years.",
    "Wants every quote to show the payback period.",
    "The board meets on the first Tuesday of each month and signs off anything over $50,000.",
    "Electricity contract comes up for renewal next summer.",
    "Found us through a local trade show.",
    "Two sites so far, and planning a third.",
    "Roof was replaced three years ago and is still under warranty.",
    "Asks for references from businesses of a similar size.",
    "Deliveries start at 5 in the morning, so site visits are best after 10.",
]

# What each product is called, how big it comes, and roughly what it costs for each unit.
PRODUCTS = {
    "solar": ("Rooftop solar {n} kW", (45, 60, 75, 90, 110, 140, 160, 180, 220, 260, 300), (980, 1160)),
    "carport": ("Solar carport {n} kW", (40, 60, 80, 90, 120), (1250, 1450)),
    "battery": ("Battery storage {n} kWh", (40, 60, 80, 100, 150, 200, 250), (620, 760)),
    "chargers": ("EV chargers ×{n}", (4, 6, 8, 10, 12, 16, 20), (5600, 6800)),
    "audit": ("Energy audit, {n} sites", (4, 5, 6, 8), (2000, 2300)),
    "lighting": ("LED retrofit, {place}", None, (16_000, 58_000)),
}
# How often each product is sold.
PRODUCT_WEIGHTS = {"solar": 28, "carport": 12, "battery": 18, "chargers": 18, "audit": 6, "lighting": 18}
LIGHTING_PLACES = {
    "Logistics": ["warehouse", "depot", "loading bays"],
    "Manufacturing": ["workshop", "main plant", "warehouse"],
    "Hospitality": ["2 hotels", "guest floors", "grounds"],
    "Retail": ["3 stores", "flagship store", "stockroom"],
    "Education": ["campus", "sports hall", "library"],
    "Healthcare": ["4 floors", "main building", "parking lot"],
    "Agriculture": ["packing shed", "barns", "cold store"],
    "Property": ["2 sites", "common areas", "parking levels"],
}

# Things said on any deal, then on deals for one product.
ON_ANY_DEAL = {
    "note": [
        "Decision sits with the finance team. They want a payback under seven years.",
        "They have a quote from another installer, and ours is a little higher. Service plan is the difference.",
        "Budget is approved for this year if we can start before the summer.",
        "Board meeting moved back two weeks. Decision after that.",
        "They asked for a phased install so the site can stay open.",
        "Site visit went well. Access is easy and there's room for our trucks.",
        "Landlord has agreed in principle. Waiting for it in writing.",
        "Legal is reading the contract. No big comments so far.",
    ],
    "call": [
        "Went through the quote line by line. Happy with the price, and asked about the warranty.",
        "Talked through the rebate timeline. Wants numbers by Monday.",
        "Checked in on the decision. Still waiting on sign-off from the owner.",
        "Discussed financing. They prefer to spread the cost over five years.",
        "Agreed the next steps and who needs to be in the room.",
        "Answered questions about downtime during the install.",
    ],
    "email": [
        "Sent the revised quote with the 10-year warranty",
        "Sent the proposal and a summary for their board",
        "Shared two references from similar businesses",
        "Sent the contract for review",
        "Confirmed the site visit and who will attend",
        "Sent the payback figures they asked for",
    ],
}
ON_PRODUCT = {
    "solar": {
        "note": ["Roof survey done. South side is clear, and the north side has some shade after 3pm."],
        "call": ["Explained how the panels are fixed without drilling through the membrane."],
        "email": ["Shared site photos and the panel layout"],
    },
    "carport": {
        "note": ["Staff lot has room for two rows. Drainage needs a closer look."],
        "call": ["Went over the canopy height. Delivery vans need to fit underneath."],
        "email": ["Sent drawings of the canopy with the parking spaces marked"],
    },
    "battery": {
        "note": ["Electrical room has space for the cabinets, but the door is narrow."],
        "call": ["Talked about using the battery to cut their peak charges."],
        "email": ["Sent the battery sizing based on last year's bills"],
    },
    "chargers": {
        "note": ["Panel upgrade needed before the chargers can go in."],
        "call": ["Discussed charging for staff and for visitors, and how each would pay."],
        "email": ["Sent the charger locations for approval"],
    },
    "audit": {
        "note": ["Collected twelve months of bills for every site."],
        "call": ["Agreed the order of site visits for the audit."],
        "email": ["Sent the checklist for the site visits"],
    },
    "lighting": {
        "note": ["Counted the fittings. About a third are already LED."],
        "call": ["Talked through motion sensors for the quieter areas."],
        "email": ["Sent samples of the three light levels"],
    },
}
WITH_CONTACT = {
    "note": [
        "Met at the trade show. Looking at ways to bring down energy costs.",
        "Best reached in the mornings.",
        "Has used solar at a previous company and knows the basics.",
        "Interested, but nothing will happen before the new budget year.",
        "Introduced by one of our customers.",
        "Looks after three buildings and wants the same setup in each.",
    ],
    "call": [
        "Intro call. Interested in a canopy for the staff parking lot.",
        "Left a voicemail about the site visit.",
        "Caught up on their plans for next year. Asked us to call again in a month.",
        "Asked about rebates. Explained what's available in their state.",
        "Short call. Happy with how the last project went.",
    ],
    "email": [
        "Sent an overview of what we do, with prices for typical sites",
        "Shared a case study from a business like theirs",
        "Sent a thank-you after the meeting",
        "Answered their questions about maintenance",
        "Sent the dates we could visit",
    ],
}

# Follow-ups that aren't done: the type, what to do, and whether it's logged on a deal or a contact.
OVERDUE = [
    ("email", "Send the revised quote", "deal"),
    ("call", "Call back about the rebate paperwork", "contact"),
    ("email", "Chase the signed proposal", "deal"),
    ("email", "Send the financing options", "deal"),
    ("call", "Find out who signs off the budget", "contact"),
    ("email", "Reply about the warranty terms", "deal"),
]
DUE_TODAY = [
    ("call", "Book the site visit", "deal"),
    ("email", "Email the updated quote", "contact"),
]
UPCOMING = [
    ("call", "Kick-off call for the install schedule", "won"),
    ("email", "Send the case study from a similar site", "contact"),
    ("call", "Check the financing approval", "deal"),
    ("email", "Send the permit documents", "deal"),
    ("call", "Ask about their other sites", "contact"),
    ("note", "Go through the contract comments", "deal"),
    ("call", "Check in after the board meeting", "contact"),
    ("email", "Confirm the delivery dates", "deal"),
]


def count_everything(connection: sa.Connection) -> dict[str, int]:
    """How many of each kind of record there are."""
    return {
        table.name: connection.scalar(sa.select(sa.func.count()).select_from(table))
        for table in (organizations, contacts, deals, activities)
    }


def remove_everything(connection: sa.Connection) -> None:
    for table in reversed(metadata.sorted_tables):
        connection.execute(table.delete())


def fill(connection: sa.Connection, size: Size = NORMAL) -> None:
    """Adds the sample data to a database with no records."""
    for table, rows in build(clock.now(), size).items():
        connection.execute(table.insert(), rows)


@dataclass
class _Deal:
    """A deal being built, with what the other records need to know about it."""

    row: dict[str, Any]
    product: str
    started: datetime
    history: list[tuple[Stage, Stage, datetime]] = field(default_factory=list)

    @property
    def last_change(self) -> datetime:
        return self.history[-1][2] if self.history else self.started


def build(now: datetime, size: Size) -> dict[sa.Table, list[dict[str, Any]]]:
    """The rows for each table, in an order that can be inserted."""
    chance = random.Random(SEED)
    today = now.astimezone().date()
    start_of_today = datetime.combine(today, time()).astimezone()
    # The two newest entries: a win 3 hours ago, then another deal moving forward 1 hour ago.
    # Early in the morning they're closer together, so that both are still today.
    so_far = now - start_of_today
    newest_win = now.astimezone() - min(timedelta(hours=3), so_far / 2)
    newest_move = now.astimezone() - min(timedelta(hours=1), so_far / 4)

    def at(day: date, part_of_day: float | None = None) -> datetime:
        """A moment in that day's working hours. Today's all come before the newest win."""
        part = chance.random() if part_of_day is None else part_of_day
        start, end = (datetime.combine(day, time(hour)).astimezone() for hour in (9, 17))
        if day == today:
            end = newest_win
            start = start if start < end else start_of_today
        return start + (end - start) * part

    organization_rows = _build_organizations(chance, size, at(today - timedelta(days=700)))
    contact_rows = _build_contacts(chance, size, organization_rows, at(today - timedelta(days=690)))
    deal_list = _build_deals(chance, size, organization_rows, contact_rows, today, at, newest_win, newest_move)
    _set_statuses(chance, contact_rows, deal_list)
    activity_rows = _automatic_entries(deal_list) + _build_logged(chance, size, contact_rows, deal_list, today, at)

    # Saved in the order they happened. The sort keeps a win ahead of the new customer it made.
    activity_rows.sort(key=lambda activity: activity["occurred_at"])
    for number, activity in enumerate(activity_rows, start=1):
        activity |= {"id": number, "created_at": activity["occurred_at"], "updated_at": activity["occurred_at"]}

    return {
        organizations: organization_rows,
        contacts: contact_rows,
        deals: [deal.row for deal in deal_list],
        activities: activity_rows,
    }


def _build_organizations(chance: random.Random, size: Size, added: datetime) -> list[dict[str, Any]]:
    invented = [
        (f"{place} {trade}", industry) for place in PLACES for industry, trades in TRADES.items() for trade in trades
    ]
    chance.shuffle(invented)
    return [
        {
            "id": number,
            "name": name,
            "website": f"https://{_domain(name)}",
            "industry": industry,
            "notes": chance.choice(ORGANIZATION_NOTES) if chance.random() < 0.7 else None,
            "created_at": added,
            "updated_at": added,
        }
        for number, (name, industry) in enumerate((ORGANIZATIONS + invented)[: size.organizations], start=1)
    ]


def _domain(name: str) -> str:
    return "".join(letter for letter in name.removesuffix(" Co.").lower() if letter.isalnum()) + ".example"


def _build_contacts(
    chance: random.Random, size: Size, organization_rows: list[dict[str, Any]], added: datetime
) -> list[dict[str, Any]]:
    names = [f"{first} {last}" for first in FIRST_NAMES for last in LAST_NAMES]
    chance.shuffle(names)
    phones = [f"({area}) 555-01{line:02}" for area in AREA_CODES for line in range(100)]
    chance.shuffle(phones)
    rows = []
    for number in range(size.contacts):
        # Every organization has at least two people, and some have more.
        if number < 2 * len(organization_rows):
            organization = organization_rows[number % len(organization_rows)]
        else:
            organization = chance.choice(organization_rows)
        email = f"{names[number].lower().replace(' ', '.')}@{_domain(organization['name'])}"
        rows.append(
            {
                "id": number + 1,
                "name": names[number],
                "email": email if chance.random() < 0.95 else None,
                "phone": phones[number] if chance.random() < 0.9 else None,
                "job_title": chance.choice(JOB_TITLES),
                "organization_id": organization["id"],
                "status": "lead",
                "created_at": added,
                "updated_at": added,
            }
        )
    return rows


def _build_deals(
    chance: random.Random,
    size: Size,
    organization_rows: list[dict[str, Any]],
    contact_rows: list[dict[str, Any]],
    today: date,
    at: Any,
    newest_win: datetime,
    newest_move: datetime,
) -> list[_Deal]:
    industries = {organization["id"]: organization["industry"] for organization in organization_rows}
    used_names: set[tuple[int, str]] = set()
    built: list[_Deal] = []

    def add(contact: dict[str, Any], stage: Stage, close_date: date, started: date, changes: list) -> _Deal:
        organization_id = contact["organization_id"]
        while True:
            product, name, value = _pick_product(chance, industries[organization_id])
            if (organization_id, name) not in used_names:
                break
        used_names.add((organization_id, name))
        deal = _Deal(
            row={
                "name": name,
                "organization_id": organization_id,
                "contact_id": contact["id"],
                "stage": stage,
                "value": value,
                "probability": USUAL_PROBABILITY[stage],
                "close_date": close_date,
            },
            product=product,
            started=at(started),
            history=changes,
        )
        built.append(deal)
        return deal

    # Won deals go to a group of regular buyers at two in three organizations, so some have bought more than once.
    buyers = _buyers(chance, contact_rows, len(organization_rows) * 2 // 3, count=round(sum(size.won) * 0.7))
    winners = buyers + chance.choices(buyers, k=sum(size.won) - len(buyers))
    chance.shuffle(winners)
    # The newest win is always today's, and a first one, so the dashboard opens on a new customer.
    newest = next(contact for contact in winners if winners.count(contact) == 1)
    winners.remove(newest)
    winners.append(newest)
    won_days = list(_days_in_months(chance, size.won, today))
    won_days[-1] = today
    for contact, day in zip(winners, won_days, strict=True):
        started, changes = _walk(chance, ["new", "qualified", "proposal", "negotiation", "won"], day, at)
        add(contact, "won", day, started, changes)
    _set_last_change(built[-1], newest_win)

    # Lost deals fall out at every open stage, most often in the middle.
    lost_from = ["proposal", "qualified", "negotiation", "qualified", "new", "proposal"]
    for number, day in enumerate(_days_in_months(chance, size.lost, today)):
        furthest = OPEN_STAGES.index(lost_from[number % len(lost_from)])
        started, changes = _walk(chance, [*OPEN_STAGES[: furthest + 1], "lost"], day, at)
        add(chance.choice(contact_rows), "lost", day, started, changes)

    # The late ones are past New, because a deal that has just started has time left.
    late_stages = ["proposal", "negotiation", "qualified"]
    late_count = {stage: 0 for stage in OPEN_STAGES}
    for number in range(size.late):
        late_count[late_stages[number % len(late_stages)]] += 1
    for stage, count in size.open.items():
        for number in range(count):
            if number < late_count[stage]:
                close_date = today - timedelta(days=chance.randint(2, 16))
                last_change = close_date - timedelta(days=chance.randint(5, 20))
            else:
                close_date = today + timedelta(days=chance.randint(4, 115))
                last_change = today - timedelta(days=chance.randint(2, 24))
            started, changes = _walk(chance, list(OPEN_STAGES[: OPEN_STAGES.index(stage) + 1]), last_change, at)
            add(chance.choice(contact_rows), stage, close_date, started, changes)
    _set_last_change(built[-1], newest_move)

    # Numbered by when they started. In each column, the one that changed last is at the top.
    built.sort(key=lambda deal: deal.started)
    for number, deal in enumerate(built, start=1):
        deal.row |= {"id": number, "created_at": deal.started, "updated_at": deal.last_change}
    places: dict[Stage, int] = defaultdict(int)
    for deal in sorted(built, key=lambda deal: deal.last_change, reverse=True):
        deal.row["position"] = places[deal.row["stage"]]
        places[deal.row["stage"]] += 1
    return built


def _set_last_change(deal: _Deal, when: datetime) -> None:
    *earlier, (before, after, _) = deal.history
    deal.history = [*earlier, (before, after, when)]


def _pick_product(chance: random.Random, industry: str) -> tuple[str, str, int]:
    product = chance.choices(list(PRODUCT_WEIGHTS), weights=list(PRODUCT_WEIGHTS.values()))[0]
    name, sizes, (low, high) = PRODUCTS[product]
    if sizes is None:
        amount = chance.randint(low, high)
        name = name.format(place=chance.choice(LIGHTING_PLACES[industry]))
    else:
        n = chance.choice(sizes)
        amount = n * chance.randint(low, high)
        name = name.format(n=n)
    return product, name, round(amount / 500) * 500


def _buyers(
    chance: random.Random, contact_rows: list[dict[str, Any]], organization_count: int, count: int
) -> list[dict[str, Any]]:
    """The people who have bought before: one or two at each of some organizations."""
    people = defaultdict(list)
    for contact in contact_rows:
        people[contact["organization_id"]].append(contact)
    customers = chance.sample(sorted(people), organization_count)
    by_turn = [people[organization][turn] for turn in range(2) for organization in customers]
    return by_turn[:count]


def _days_in_months(chance: random.Random, counts: tuple[int, ...], today: date) -> Iterator[date]:
    """Days in each of the last 12 months, oldest first, and none after today."""
    for months_ago, count in zip(range(len(counts) - 1, -1, -1), counts, strict=True):
        year, month = divmod(today.year * 12 + today.month - 1 - months_ago, 12)
        first = date(year, month + 1, 1)
        next_month = (first + timedelta(days=32)).replace(day=1)
        last = min(next_month - timedelta(days=1), today)
        yield from sorted(first + timedelta(days=chance.randint(0, (last - first).days)) for _ in range(count))


def _walk(
    chance: random.Random, stages: list[Stage], last_day: date, at: Any
) -> tuple[date, list[tuple[Stage, Stage, datetime]]]:
    """Walks a deal through its stages, a few weeks apart, reaching the last one on `last_day`."""
    changes = []
    day = last_day
    for before, after in reversed(list(zip(stages, stages[1:], strict=False))):
        changes.insert(0, (before, after, at(day)))
        day -= timedelta(days=chance.randint(12, 32))
    return day, changes


def _set_statuses(chance: random.Random, contact_rows: list[dict[str, Any]], deal_list: list[_Deal]) -> None:
    """About 35% customers, everyone who has bought included, 25% qualified and 40% leads."""
    by_id = {contact["id"]: contact for contact in contact_rows}
    in_order = chance.sample(contact_rows, len(contact_rows))

    def give(status: str, share: float, first: list[int]) -> None:
        wanted = round(share * len(contact_rows))
        candidates = [by_id[contact_id] for contact_id in dict.fromkeys(first)] + in_order
        for contact in candidates:
            if sum(other["status"] == status for other in contact_rows) >= wanted:
                return
            if contact["status"] == "lead":
                contact["status"] = status

    give("customer", 0.35, [deal.row["contact_id"] for deal in deal_list if deal.row["stage"] == "won"])
    give(
        "qualified",
        0.25,
        [deal.row["contact_id"] for deal in deal_list if is_open(deal.row["stage"]) and deal.row["stage"] != "new"],
    )


def _automatic_entries(deal_list: list[_Deal]) -> list[dict[str, Any]]:
    """Every stage change, and an entry for each contact the first time one of their deals was won."""
    entries = []
    customers = set()
    for deal in sorted(deal_list, key=lambda deal: deal.last_change):
        for before, after, when in deal.history:
            entries.append(
                _activity(
                    "stage_change",
                    stage_change_description(before, after),
                    when,
                    deal_id=deal.row["id"],
                    from_stage=before,
                    to_stage=after,
                )
            )
        contact_id = deal.row["contact_id"]
        if deal.row["stage"] == "won" and contact_id not in customers:
            customers.add(contact_id)
            description = became_customer_description(deal.row["name"])
            entries.append(_activity("status_change", description, deal.last_change, contact_id=contact_id))
    return entries


def _activity(type: str, description: str, occurred_at: datetime, **values: Any) -> dict[str, Any]:
    blank = {
        "contact_id": None,
        "deal_id": None,
        "follow_up_date": None,
        "done": False,
        "from_stage": None,
        "to_stage": None,
    }
    return {"type": type, "description": description, "occurred_at": occurred_at, **blank, **values}


def _build_logged(
    chance: random.Random,
    size: Size,
    contact_rows: list[dict[str, Any]],
    deal_list: list[_Deal],
    today: date,
    at: Any,
) -> list[dict[str, Any]]:
    """Notes, calls and emails over the past year, with follow-ups that are done, overdue, due today and upcoming."""
    by_id = {contact["id"]: contact for contact in contact_rows}
    open_deals = [deal for deal in deal_list if is_open(deal.row["stage"]) and deal.row["stage"] != "new"]
    recent_win = max(
        (deal for deal in deal_list if deal.row["stage"] == "won" and deal.row["close_date"] < today),
        key=lambda deal: deal.last_change,
    )
    busy_contacts = [by_id[deal.row["contact_id"]] for deal in open_deals]
    chance.shuffle(open_deals)
    chance.shuffle(busy_contacts)

    def days_ago(days: int) -> date:
        return today - timedelta(days=days)

    logged = []

    # Follow-ups that aren't done.
    def add_follow_up(number: int, follow_ups: list[tuple[str, str, str]], due: date) -> None:
        type, description, kind = follow_ups[number % len(follow_ups)]
        place = len(logged)
        day = min(due, today) - timedelta(days=chance.randint(2, 8))
        if kind == "contact":
            link = {"contact_id": busy_contacts[place % len(busy_contacts)]["id"]}
        elif kind == "won":
            link = {"deal_id": recent_win.row["id"]}
            day = max(day, recent_win.row["close_date"])
        else:
            link = {"deal_id": open_deals[place % len(open_deals)].row["id"]}
        logged.append(_activity(type, description, at(day), follow_up_date=due, **link))

    for number, days in enumerate(size.overdue):
        add_follow_up(number, OVERDUE, days_ago(days))
    for number in range(size.due_today):
        add_follow_up(number, DUE_TODAY, today)
    for number, days in enumerate(size.upcoming):
        add_follow_up(number, UPCOMING, today + timedelta(days=days))

    # Yesterday's work, so recent activity isn't only what Accountable wrote itself.
    caller, writer = busy_contacts[-1], busy_contacts[-2]
    logged.append(
        _activity(
            "call",
            "Caught up after the site visit. They want to go ahead once the board agrees.",
            at(days_ago(1), 0.8),
            contact_id=caller["id"],
        )
    )
    logged.append(
        _activity(
            "email", "Sent the updated quote with a longer service plan", at(days_ago(1), 0.3), contact_id=writer["id"]
        )
    )

    # The rest of the year.
    while len(logged) < size.logged:
        type = chance.choice(["note", "call", "email"])
        if chance.random() < 0.6:
            deal = chance.choice(deal_list)
            first = max(deal.started.date(), days_ago(360))
            last = days_ago(2) if is_open(deal.row["stage"]) else min(deal.row["close_date"], days_ago(2))
            if last < first:
                continue
            day = first + timedelta(days=chance.randint(0, (last - first).days))
            description = chance.choice(ON_ANY_DEAL[type] + ON_PRODUCT[deal.product][type])
            link = {"deal_id": deal.row["id"]}
        else:
            day = days_ago(chance.randint(2, 360))
            description = chance.choice(WITH_CONTACT[type])
            link = {"contact_id": chance.choice(contact_rows)["id"]}
        activity = _activity(type, description, at(day), **link)
        if chance.random() < 0.1 and day < days_ago(15):
            activity |= {"follow_up_date": day + timedelta(days=chance.randint(2, 10)), "done": True}
        logged.append(activity)
    return logged
