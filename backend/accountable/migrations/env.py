"""Runs the migrations. Alembic loads this file."""

from alembic import context

from accountable.core.db import check_links, connect
from accountable.core.settings import load_settings
from accountable.crm.tables import metadata


def run(connection) -> None:
    context.configure(
        connection=connection,
        target_metadata=metadata,
        # SQLite can't change most things about a table, so Alembic copies it instead.
        render_as_batch=True,
        # Each migration is one transaction, and its links are checked before it's kept.
        transaction_per_migration=True,
        on_version_apply=lambda ctx, **_: check_links(ctx.connection),
    )
    with context.begin_transaction():
        context.run_migrations()


connection = context.config.attributes.get("connection")
if connection is not None:
    run(connection)
else:
    # Alembic's own command, such as "alembic check", in place of Accountable.
    with connect(load_settings().db_path).connect() as connection:
        run(connection)
