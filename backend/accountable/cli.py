"""Seed and empty: replace all the data with the sample data, or remove it. Run through npm (scripts/data.mjs)."""

import argparse

import sqlalchemy as sa

from accountable.core.db import connect, migrate, open_database, writing
from accountable.core.settings import load_settings
from accountable.crm import sample_data


def describe(counts: dict[str, int]) -> str:
    """Such as "24 organizations, 90 contacts, 1 deal and 3 activities"."""
    parts = [f"{count:,} {_kind(table, count)}" for table, count in counts.items()]
    return f"{', '.join(parts[:-1])} and {parts[-1]}"


def _kind(table: str, count: int) -> str:
    if count != 1:
        return table
    return f"{table[:-3]}y" if table.endswith("ies") else table[:-1]


def ask(intention: str, counts: dict[str, int]) -> bool:
    print(f"\n{intention}")
    if any(counts.values()):
        print(f"These records will be lost: {describe(counts)}.")
        print("There's no backup, so this can't be undone.")
    else:
        print("There are no records yet, so nothing will be lost.")
    try:
        answer = input('Type "yes" to go ahead: ')
    except (EOFError, KeyboardInterrupt):
        print()
        return False
    return answer.strip() == "yes"


def main(arguments: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="npm run")
    commands = parser.add_subparsers(dest="command", required=True)
    seed = commands.add_parser("seed", help="replace all the data with the sample data")
    seed.add_argument("--large", action="store_true", help="use the large set, for checking speed")
    commands.add_parser("empty", help="remove every record")
    options = parser.parse_args(arguments)

    if options.command == "empty":
        size = None
        intention = "This removes every record from Accountable."
    else:
        size = sample_data.LARGE if options.large else sample_data.NORMAL
        kind = "large sample data" if options.large else "sample data"
        intention = f"This replaces everything in Accountable with the {kind}."

    def fill(connection: sa.Connection) -> None:
        if size:
            sample_data.fill(connection, size)

    path = load_settings().db_path
    # With no database yet, nothing is created until the answer is yes.
    engine = connect(path) if path.exists() else None
    if engine:
        migrate(engine)
        with engine.connect() as connection:
            counts = sample_data.count_everything(connection)
    else:
        counts = {}

    if not ask(intention, counts):
        print("\nNothing was changed.")
        return

    if engine is None:
        engine = open_database(path, fill)
    else:
        with writing(engine) as connection:
            sample_data.remove_everything(connection)
            fill(connection)
    with engine.connect() as connection:
        counts = sample_data.count_everything(connection)
    engine.dispose()
    print(f"\nDone. Accountable now has {describe(counts) if any(counts.values()) else 'no records'}.")
    print("If it's open in your browser, refresh the page.")


if __name__ == "__main__":
    main()
