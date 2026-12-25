import os
from dataclasses import dataclass
from datetime import UTC, date, datetime, timedelta
from typing import Any

import pytest
import sqlalchemy as sa
from alembic.script import ScriptDirectory
from fastapi.testclient import TestClient

from accountable.core import clock, db
from accountable.core.db import open_database, writing
from accountable.core.settings import Settings
from accountable.crm import activities, contacts, deals, organizations
from accountable.crm.stages import Stage
from accountable.main import create_app


@dataclass
class FixedClock:
    """Stands in for the real clock, so a test says what time it is."""

    time: datetime = datetime(2026, 12, 18, 15, 0, tzinfo=UTC)

    @property
    def today(self) -> date:
        return self.time.astimezone().date()

    def set_date(self, day: date) -> None:
        self.time = datetime(day.year, day.month, day.day, 12).astimezone(UTC)

    def forward(self, **amount: int) -> None:
        self.time += timedelta(**amount)


@pytest.fixture
def fixed_clock(monkeypatch) -> FixedClock:
    fixed = FixedClock()
    monkeypatch.setattr(clock, "now", lambda: fixed.time)
    return fixed


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "accountable.db"


@pytest.fixture(autouse=True)
def own_database(monkeypatch, db_path):
    """Anything that reads the settings, such as seed, empty or Alembic's own commands, uses the test's database.

    So no test can reach your real data, even one that doesn't say which database to use.
    """
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_path))


@pytest.fixture
def engine(db_path):
    """A database with the latest tables and no records."""
    engine = open_database(db_path, fill=lambda connection: None)
    yield engine
    engine.dispose()


class Crm:
    """Adds records and calls the rules, each in a transaction of its own, the way the API does."""

    def __init__(self, engine: sa.Engine):
        self.engine = engine

    def run(self, rule, *args) -> Any:
        with writing(self.engine) as connection:
            return rule(connection, *args)

    def organization(self, name: str = "Harbor Logistics") -> int:
        return self.run(organizations.add, {"name": name})["id"]

    def contact(self, organization_id: int, name: str = "Dana Ruiz", status: str = "lead") -> int:
        values = {"name": name, "organization_id": organization_id, "status": status}
        return self.run(contacts.add, values)["id"]

    def deal(self, organization_id: int | None, contact_id: int | None, stage: Stage = "new", **values: Any) -> int:
        values = {"name": "Rooftop solar 180 kW", "value": 164_000, "stage": stage, **values}
        return self.run(deals.add, {**values, "organization_id": organization_id, "contact_id": contact_id})["id"]

    def note(self, **values: Any) -> int:
        return self.run(activities.log, {"type": "note", "description": "Roof survey booked", **values})["id"]

    def get_contact(self, contact_id: int) -> dict[str, Any]:
        return self.run(contacts.get, contact_id)

    def get_deal(self, deal_id: int) -> dict[str, Any]:
        return self.run(deals.get, deal_id)

    def edit_deal(self, deal_id: int, **changes: Any) -> dict[str, Any]:
        return self.run(deals.edit, deal_id, changes)

    def move(self, deal_id: int, stage: Stage, index: int = 0) -> dict[str, Any]:
        return self.run(deals.move, deal_id, stage, index)

    def activities(self, **links: int) -> list[dict[str, Any]]:
        """The activities logged on one contact or deal, oldest first."""
        return [
            activity
            for activity in self.run(activities.list_all)
            if all(activity[field] == value for field, value in links.items())
        ]

    def column(self, stage: Stage) -> list[int]:
        """The ids of a column's deals from top to bottom. Their positions must run 0, 1, 2 and so on."""
        column = [deal for deal in self.run(deals.list_all) if deal["stage"] == stage]
        column.sort(key=lambda deal: deal["position"])
        assert [deal["position"] for deal in column] == list(range(len(column)))
        return [deal["id"] for deal in column]


@pytest.fixture
def crm(engine) -> Crm:
    return Crm(engine)


@pytest.fixture
def client(engine, db_path):
    """The API, on the same empty database as `crm`."""
    app = create_app(Settings(db_path=db_path))
    # The backend only answers requests sent to this computer's own names, as the browser's are.
    with TestClient(app, base_url="http://localhost") as client:
        yield client
    app.state.engine.dispose()


@pytest.fixture
def add_migration(monkeypatch, tmp_path):
    """Adds a made-up migration after the real ones, the way a later version of Accountable would."""
    usual_config = db.migration_config
    folder = tmp_path / "later_migrations"
    folder.mkdir()

    def config():
        config = usual_config()
        versions = db.BACKEND / "accountable" / "migrations" / "versions"
        config.set_main_option("version_locations", f"{versions}{os.pathsep}{folder}")
        return config

    def add(upgrade: str) -> None:
        latest = ScriptDirectory.from_config(usual_config()).get_current_head()
        body = "\n".join(f"    {line}" for line in upgrade.strip().splitlines())
        (folder / "later.py").write_text(
            "import sqlalchemy as sa\nfrom alembic import op\n\n"
            f"revision = 'later'\ndown_revision = {latest!r}\n\n\ndef upgrade():\n{body}\n",
            encoding="utf-8",
        )
        monkeypatch.setattr(db, "migration_config", config)

    return add
