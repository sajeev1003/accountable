import re

import pytest
import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from alembic.script import ScriptDirectory

from accountable.core import db
from accountable.crm.tables import metadata


def rows(engine: sa.Engine) -> dict[str, list]:
    """Every row of every table, as the database stores it."""
    with engine.connect() as connection:
        return {
            table.name: [dict(row) for row in connection.execute(sa.select(table).order_by(table.c.id)).mappings()]
            for table in metadata.sorted_tables
        }


def version(engine: sa.Engine) -> str | None:
    with engine.connect() as connection:
        return MigrationContext.configure(connection).get_current_revision()


def foreign_keys_are_on(engine: sa.Engine) -> bool:
    with engine.connect() as connection:
        return connection.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def structure(engine: sa.Engine) -> dict[str, list[str]]:
    """How SQLite describes each table and index, with the clauses sorted and the layout evened out.

    This sees checks, delete rules and collations, which Alembic's own comparison can miss.
    """
    with engine.connect() as connection:
        found = connection.exec_driver_sql("SELECT name, sql FROM sqlite_master WHERE sql IS NOT NULL").fetchall()
    return {
        name: sorted(re.sub(r'\s+|"', " ", line).strip().rstrip(",") for line in sql.splitlines())
        for name, sql in found
        if name not in ("alembic_version", "sqlite_sequence")
    }


@pytest.fixture
def filled(engine, crm):
    """A database with linked records of every kind."""
    for name in ("Harbor Logistics", "Copperline Grocers"):
        organization = crm.organization(name)
        contact = crm.contact(organization)
        crm.note(contact_id=contact)
        for _ in range(3):
            deal = crm.deal(organization, contact, "negotiation")
            crm.note(deal_id=deal)
            crm.move(deal, "won")
    return engine


def test_a_new_database_reaches_the_latest_tables(engine):
    assert version(engine) == ScriptDirectory.from_config(db.migration_config()).get_current_head()
    assert set(metadata.tables) <= set(sa.inspect(engine).get_table_names())
    assert foreign_keys_are_on(engine)


def test_the_migrations_match_the_table_definitions(engine, tmp_path):
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), metadata) == []

    from_definitions = db.connect(tmp_path / "from_definitions.db")
    metadata.create_all(from_definitions)
    assert structure(engine) == structure(from_definitions)
    from_definitions.dispose()


def test_migrating_again_changes_nothing(filled):
    before = rows(filled)

    db.migrate(filled)

    assert rows(filled) == before


def test_rebuilding_deals_in_a_filled_database_keeps_every_row(filled, add_migration):
    before = rows(filled)
    assert [len(before[table]) for table in ("organizations", "contacts", "deals", "activities")] == [2, 2, 6, 16]
    add_migration(
        """
with op.batch_alter_table("deals", recreate="always") as deals:
    deals.add_column(sa.Column("source", sa.Text))
"""
    )

    db.migrate(filled)

    assert version(filled) == "later"
    assert "source" in {column["name"] for column in sa.inspect(filled).get_columns("deals")}
    assert rows(filled) == before
    assert foreign_keys_are_on(filled)


def test_a_migration_that_fails_changes_nothing(filled, add_migration):
    before, tables, current = rows(filled), structure(filled), version(filled)
    add_migration(
        """
op.create_table("invoices", sa.Column("id", sa.Integer, primary_key=True))
op.execute(sa.text("DELETE FROM activities"))
raise RuntimeError("Something went wrong")
"""
    )

    with pytest.raises(RuntimeError, match="Something went wrong"):
        db.migrate(filled)

    assert (rows(filled), structure(filled), version(filled)) == (before, tables, current)
    assert foreign_keys_are_on(filled)


@pytest.mark.parametrize(("broken", "message"), [(1, "broke 1 link between"), (1234, "broke 1,234 links between")])
def test_the_message_about_broken_links_says_how_many(broken, message):
    tables = sa.MetaData()
    sa.Table("parents", tables, sa.Column("id", sa.Integer, primary_key=True))
    children = sa.Table(
        "children",
        tables,
        sa.Column("id", sa.Integer, primary_key=True),
        sa.Column("parent_id", sa.ForeignKey("parents.id")),
    )
    engine = sa.create_engine("sqlite://")
    tables.create_all(engine)
    with engine.connect() as connection:
        # SQLite leaves foreign keys off unless they're turned on, as they are during a migration.
        connection.execute(children.insert(), [{"parent_id": 1}] * broken)

        with pytest.raises(RuntimeError, match=message):
            db.check_links(connection)


def test_a_migration_that_breaks_links_is_undone(filled, add_migration):
    before, current = rows(filled), version(filled)
    add_migration('op.execute(sa.text("DELETE FROM organizations"))')

    with pytest.raises(RuntimeError, match="broke 8 links"):
        db.migrate(filled)

    assert (rows(filled), version(filled)) == (before, current)
    assert foreign_keys_are_on(filled)
