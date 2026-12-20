"""The four tables: organizations, contacts, deals and activities

Revision ID: 0001
Revises:
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None

# Written out in full, with nothing from the app, so it always builds the same tables
# however the app changes later.
STAGES = "'new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'"


def upgrade() -> None:
    op.create_table(
        "organizations",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text(collation="NOCASE"), nullable=False),
        sa.Column("website", sa.Text),
        sa.Column("industry", sa.Text),
        sa.Column("notes", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_organizations"),
        sa.UniqueConstraint("name", name="uq_organizations_name"),
        sqlite_autoincrement=True,
    )

    op.create_table(
        "contacts",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("email", sa.Text),
        sa.Column("phone", sa.Text),
        sa.Column("job_title", sa.Text),
        sa.Column("organization_id", sa.Integer),
        sa.Column("status", sa.Text, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_contacts"),
        sa.ForeignKeyConstraint(
            ["organization_id"], ["organizations.id"], name="fk_contacts_organization_id", ondelete="SET NULL"
        ),
        sa.CheckConstraint("status IN ('lead', 'qualified', 'customer')", name=op.f("ck_contacts_status")),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])

    op.create_table(
        "deals",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("name", sa.Text, nullable=False),
        sa.Column("organization_id", sa.Integer),
        sa.Column("contact_id", sa.Integer),
        sa.Column("stage", sa.Text, nullable=False),
        sa.Column("value", sa.Integer, nullable=False),
        sa.Column("probability", sa.Integer, nullable=False),
        sa.Column("close_date", sa.Date, nullable=False),
        sa.Column("position", sa.Integer, nullable=False),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_deals"),
        sa.ForeignKeyConstraint(
            ["organization_id"], ["organizations.id"], name="fk_deals_organization_id", ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], name="fk_deals_contact_id", ondelete="SET NULL"),
        sa.CheckConstraint(f"stage IN ({STAGES})", name=op.f("ck_deals_stage")),
        sa.CheckConstraint("value BETWEEN 0 AND 100000000", name=op.f("ck_deals_value")),
        sa.CheckConstraint("probability BETWEEN 0 AND 100", name=op.f("ck_deals_probability")),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_index("ix_deals_stage_position", "deals", ["stage", "position"])

    op.create_table(
        "activities",
        sa.Column("id", sa.Integer, nullable=False),
        sa.Column("type", sa.Text, nullable=False),
        sa.Column("contact_id", sa.Integer),
        sa.Column("deal_id", sa.Integer),
        sa.Column("description", sa.Text, nullable=False),
        sa.Column("occurred_at", sa.DateTime, nullable=False),
        sa.Column("follow_up_date", sa.Date),
        sa.Column("done", sa.Boolean, nullable=False),
        sa.Column("from_stage", sa.Text),
        sa.Column("to_stage", sa.Text),
        sa.Column("created_at", sa.DateTime, nullable=False),
        sa.Column("updated_at", sa.DateTime, nullable=False),
        sa.PrimaryKeyConstraint("id", name="pk_activities"),
        sa.ForeignKeyConstraint(["contact_id"], ["contacts.id"], name="fk_activities_contact_id", ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["deal_id"], ["deals.id"], name="fk_activities_deal_id", ondelete="CASCADE"),
        sa.CheckConstraint(
            "type IN ('note', 'call', 'email', 'stage_change', 'status_change')", name=op.f("ck_activities_type")
        ),
        sa.CheckConstraint(f"from_stage IN ({STAGES})", name=op.f("ck_activities_from_stage")),
        sa.CheckConstraint(f"to_stage IN ({STAGES})", name=op.f("ck_activities_to_stage")),
        sa.CheckConstraint("(contact_id IS NULL) <> (deal_id IS NULL)", name=op.f("ck_activities_one_link")),
        sa.CheckConstraint(
            "(from_stage IS NOT NULL) = (type = 'stage_change') AND (to_stage IS NOT NULL) = (type = 'stage_change')",
            name=op.f("ck_activities_stages_on_stage_change"),
        ),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])


def downgrade() -> None:
    raise NotImplementedError("The first migration can't be undone, because that would delete all the data.")
