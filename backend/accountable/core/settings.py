"""Settings, read from environment variables."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
DEFAULT_DB_PATH = REPO_ROOT / "data" / "accountable.db"


@dataclass(frozen=True)
class Settings:
    db_path: Path
    api_port: int = 8000
    # Adds an address that replaces all the data, so it's only ever on for tests.
    testing: bool = False


def load_settings() -> Settings:
    db_path = os.environ.get("ACCOUNTABLE_DB_PATH")
    testing = os.environ.get("ACCOUNTABLE_TESTING") == "1"
    if testing and (not db_path or _same_file(Path(db_path), DEFAULT_DB_PATH)):
        raise SystemExit(
            "ACCOUNTABLE_TESTING needs ACCOUNTABLE_DB_PATH set to a database of its own, not data/accountable.db, "
            "so that tests can never replace your real data."
        )
    return Settings(
        db_path=Path(db_path) if db_path else DEFAULT_DB_PATH,
        api_port=int(os.environ.get("ACCOUNTABLE_API_PORT") or 8000),
        testing=testing,
    )


def _same_file(one: Path, other: Path) -> bool:
    """Also true for another way of writing the same path, or another name for the same file."""
    try:
        return one.samefile(other)
    except OSError:  # One of them doesn't exist yet.
        return os.path.normcase(one.resolve()) == os.path.normcase(other.resolve())
