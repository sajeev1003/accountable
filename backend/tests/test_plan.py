"""docs/plan.md says how each part is proved, so it names every test file and test helper, and no file that's gone."""

import re
from pathlib import Path

from accountable.core.settings import REPO_ROOT

PLAN = (REPO_ROOT / "docs" / "plan.md").read_text(encoding="utf-8")
TEST_FILE = re.compile(r"^test_\w+\.py$|\.(test|spec)\.tsx?$")


def files_in(folder: str) -> list[Path]:
    return [path for path in (REPO_ROOT / folder).rglob("*") if path.is_file() and "__pycache__" not in path.parts]


def every_test_file() -> set[str]:
    folders = ("backend/tests", "e2e", "frontend/src")
    return {path.name for folder in folders for path in files_in(folder) if TEST_FILE.search(path.name)}


def named_in_proof() -> set[str]:
    """The files in the first column of Proof's tables."""
    proof = PLAN.split("\n## Proof\n", 1)[1].split("\n## ", 1)[0]
    rows = [line.split("|")[1] for line in proof.splitlines() if line.startswith("| `")]
    return {name for row in rows for name in re.findall(r"`([^`]+)`", row)}


def helpers() -> list[Path]:
    """Everything else the tests are made of: the rest of e2e/ and backend/tests/, and the frontend's test* files."""
    rest = [path for folder in ("backend/tests", "e2e") for path in files_in(folder) if not TEST_FILE.search(path.name)]
    return rest + [path for path in files_in("frontend/src") if path.name.startswith("test")]


def test_proof_names_every_test_file():
    assert sorted(every_test_file() - named_in_proof()) == []


def test_every_test_file_proof_names_is_there():
    assert sorted(named_in_proof() - every_test_file()) == []


def test_the_plan_names_every_test_helper():
    def named(path: Path) -> bool:
        return re.search(rf"`([^`\s]*/)?{re.escape(path.name)}`", PLAN) is not None

    assert [path.relative_to(REPO_ROOT).as_posix() for path in helpers() if not named(path)] == []
