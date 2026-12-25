"""The four tables. A change here needs a new migration beside it, in accountable/migrations/versions."""

import sqlalchemy as sa

from accountable.core.db import UtcDateTime
from accountable.crm.stages import STAGES

STATUSES = ("lead", "qualified", "customer")
LOGGED_TYPES = ("note", "call", "email")
AUTOMATIC_TYPES = ("stage_change", "status_change")
MAX_VALUE = 100_000_000

metadata = sa.MetaData(
    naming_convention={
        "pk": "pk_%(table_name)s",
        "fk": "fk_%(table_name)s_%(column_0_name)s",
        "uq": "uq_%(table_name)s_%(column_0_name)s",
        "ck": "ck_%(table_name)s_%(constraint_name)s",
        "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    }
)


def _one_of(column: str, values: tuple[str, ...], name: str) -> sa.CheckConstraint:
    allowed = ", ".join(f"'{value}'" for value in values)
    return sa.CheckConstraint(f"{column} IN ({allowed})", name=name)


def _timestamps() -> tuple[sa.Column, sa.Column]:
    return (
        sa.Column("created_at", UtcDateTime, nullable=False),
        sa.Column("updated_at", UtcDateTime, nullable=False),
    )


# sqlite_autoincrement stops a deleted record's id from being used again, so an old link
# to it says "Not found" and never opens a different record. The exception is seeding:
# the sample records are numbered from 1 every time, so that the screens and the tests
# can rely on them, and a link saved before a seed can open a different record after it.

organizations = sa.Table(
    "organizations",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text(collation="NOCASE"), nullable=False, unique=True),
    sa.Column("website", sa.Text),
    sa.Column("industry", sa.Text),
    sa.Column("notes", sa.Text),
    *_timestamps(),
    sqlite_autoincrement=True,
)

contacts = sa.Table(
    "contacts",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column("email", sa.Text),
    sa.Column("phone", sa.Text),
    sa.Column("job_title", sa.Text),
    sa.Column("organization_id", sa.ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    sa.Column("status", sa.Text, nullable=False),
    *_timestamps(),
    _one_of("status", STATUSES, "status"),
    sqlite_autoincrement=True,
)

deals = sa.Table(
    "deals",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("name", sa.Text, nullable=False),
    sa.Column("organization_id", sa.ForeignKey("organizations.id", ondelete="SET NULL"), index=True),
    sa.Column("contact_id", sa.ForeignKey("contacts.id", ondelete="SET NULL"), index=True),
    sa.Column("stage", sa.Text, nullable=False),
    sa.Column("value", sa.Integer, nullable=False),
    sa.Column("probability", sa.Integer, nullable=False),
    sa.Column("close_date", sa.Date, nullable=False),
    sa.Column("position", sa.Integer, nullable=False),
    *_timestamps(),
    _one_of("stage", STAGES, "stage"),
    sa.CheckConstraint(f"value BETWEEN 0 AND {MAX_VALUE}", name="value"),
    sa.CheckConstraint("probability BETWEEN 0 AND 100", name="probability"),
    sa.Index(None, "stage", "position"),
    sqlite_autoincrement=True,
)

activities = sa.Table(
    "activities",
    metadata,
    sa.Column("id", sa.Integer, primary_key=True),
    sa.Column("type", sa.Text, nullable=False),
    sa.Column("contact_id", sa.ForeignKey("contacts.id", ondelete="CASCADE"), index=True),
    sa.Column("deal_id", sa.ForeignKey("deals.id", ondelete="CASCADE"), index=True),
    sa.Column("description", sa.Text, nullable=False),
    sa.Column("occurred_at", UtcDateTime, nullable=False),
    sa.Column("follow_up_date", sa.Date),
    sa.Column("done", sa.Boolean, nullable=False),
    sa.Column("from_stage", sa.Text),
    sa.Column("to_stage", sa.Text),
    *_timestamps(),
    _one_of("type", LOGGED_TYPES + AUTOMATIC_TYPES, "type"),
    _one_of("from_stage", STAGES, "from_stage"),
    _one_of("to_stage", STAGES, "to_stage"),
    sa.CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name="one_link"),
    sa.CheckConstraint(
        "(from_stage IS NOT NULL) = (type = 'stage_change') AND (to_stage IS NOT NULL) = (type = 'stage_change')",
        name="stages_on_stage_change",
    ),
    sqlite_autoincrement=True,
)
