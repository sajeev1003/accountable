import builtins

import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient

from accountable import cli
from accountable.core import db
from accountable.core.settings import Settings, load_settings
from accountable.crm import organizations, sample_data
from accountable.main import create_app

NOTHING = {"organizations": 0, "contacts": 0, "deals": 0, "activities": 0}


@pytest.fixture
def start(db_path):
    """Starts Accountable on the test's database, and stops it when the test ends or starts it again."""
    running = []

    def stop():
        while running:
            running.pop().state.engine.dispose()

    def start(**settings) -> TestClient:
        stop()
        app = create_app(Settings(db_path=db_path, **settings))
        running.append(app)
        return TestClient(app)

    yield start
    stop()


@pytest.fixture
def run(monkeypatch, capsys, db_path):
    """Runs a command the way npm does, types an answer, and returns what it printed."""
    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_path))

    def run(*arguments: str, answer: str | type[BaseException]) -> str:
        def type_answer(question: str) -> str:
            print(question)
            if isinstance(answer, str):
                return answer
            raise answer

        monkeypatch.setattr(builtins, "input", type_answer)
        cli.main(list(arguments))
        return capsys.readouterr().out

    return run


def counts(path) -> dict[str, int]:
    engine = db.connect(path)
    with engine.connect() as connection:
        result = sample_data.count_everything(connection)
    engine.dispose()
    return result


def test_health_says_the_backend_is_up(client):
    response = client.get("/api/health")

    assert (response.status_code, response.json()) == (200, {"status": "ok"})


def test_a_new_database_gets_the_sample_data(start, db_path):
    client = start()

    assert len(client.get("/api/organizations").json()) == 24
    assert len(client.get("/api/deals").json()) == 70
    assert [file.name for file in db_path.parent.iterdir()] == [db_path.name]


def test_changes_are_kept_after_a_restart(start):
    client = start()
    client.post("/api/organizations", json={"name": "Tidewater Canoes"})
    client.delete("/api/deals/1")

    client = start()

    assert client.get("/api/organizations").json()[-1]["name"] == "Tidewater Canoes"
    assert len(client.get("/api/deals").json()) == 69


def test_an_emptied_database_stays_empty_after_a_restart(start, run):
    start()
    run("empty", answer="yes")

    client = start()

    for kind in NOTHING:
        assert client.get(f"/api/{kind}").json() == []


def test_an_interrupted_first_start_begins_again(start, db_path, monkeypatch):
    usual_fill = sample_data.fill

    def interrupted(connection):
        organizations.add(connection, {"name": "Half-finished"})
        raise KeyboardInterrupt

    monkeypatch.setattr(sample_data, "fill", interrupted)
    with pytest.raises(KeyboardInterrupt):
        start()
    assert not db_path.exists()
    # Being cut off, such as by a power failure, can leave the unfinished file behind.
    assert (db_path.parent / "accountable.new.db").exists()

    monkeypatch.setattr(sample_data, "fill", usual_fill)
    names = [organization["name"] for organization in start().get("/api/organizations").json()]
    assert len(names) == 24
    assert "Half-finished" not in names


def test_seed_replaces_everything_with_the_sample_data(start, run, db_path):
    client = start()
    client.post("/api/organizations", json={"name": "Tidewater Canoes"})

    printed = run("seed", answer="yes")

    assert "25 organizations, 90 contacts, 70 deals and" in printed
    assert "will be lost" in printed
    assert 'Type "yes" to go ahead' in printed
    assert "Accountable now has 24 organizations" in printed
    # The app is still running, and shows the result without a restart.
    names = [organization["name"] for organization in client.get("/api/organizations").json()]
    assert len(names) == 24
    assert "Tidewater Canoes" not in names


def test_seed_large_uses_the_large_set(run, db_path):
    run("seed", "--large", answer="yes")

    assert counts(db_path)["contacts"] == 1000


def test_empty_removes_every_record(start, run, db_path):
    start()

    printed = run("empty", answer=" yes ")

    assert "24 organizations, 90 contacts, 70 deals and" in printed
    assert counts(db_path) == NOTHING


@pytest.mark.parametrize("answer", ["no", "", "y", "YES", "yes please", EOFError, KeyboardInterrupt])
@pytest.mark.parametrize("command", ["seed", "empty"])
def test_any_answer_but_yes_changes_nothing(engine, crm, run, db_path, command, answer):
    crm.contact(crm.organization())

    printed = run(command, answer=answer)

    assert "1 organization, 1 contact, 0 deals and 0 activities" in printed
    assert "Nothing was changed" in printed
    assert counts(db_path) == {**NOTHING, "organizations": 1, "contacts": 1}


@pytest.mark.parametrize("command", ["seed", "empty"])
def test_with_no_database_yet_no_creates_nothing_and_yes_creates_it(run, db_path, start, command):
    printed = run(command, answer="no")
    assert "nothing will be lost" in printed
    assert list(db_path.parent.iterdir()) == []

    run(command, answer="yes")
    assert counts(db_path)["deals"] == (70 if command == "seed" else 0)
    assert len(start().get("/api/deals").json()) == (70 if command == "seed" else 0)


@pytest.mark.parametrize("command", ["seed", "empty"])
def test_seed_and_empty_bring_an_older_database_up_to_date_first(engine, crm, run, add_migration, command):
    crm.organization()
    add_migration('op.add_column("deals", sa.Column("source", sa.Text))')

    run(command, answer="no")

    assert "source" in {column["name"] for column in sa.inspect(engine).get_columns("deals")}
    assert len(crm.run(organizations.list_all)) == 1


def test_the_reset_address_only_exists_for_tests(start):
    assert start().post("/api/test/reset", json={"data": "empty"}).status_code == 404

    client = start(testing=True)
    assert client.post("/api/test/reset", json={"data": "empty"}).json() == NOTHING
    assert client.get("/api/deals").json() == []
    assert client.post("/api/test/reset", json={"data": "large"}).json()["deals"] == 500
    assert client.post("/api/test/reset", json={"data": "sample"}).json()["deals"] == 70


def test_testing_needs_a_database_of_its_own(monkeypatch, db_path):
    monkeypatch.setenv("ACCOUNTABLE_TESTING", "1")
    monkeypatch.delenv("ACCOUNTABLE_DB_PATH", raising=False)
    with pytest.raises(SystemExit, match="never replace your real data"):
        load_settings()

    monkeypatch.setenv("ACCOUNTABLE_DB_PATH", str(db_path))
    assert load_settings().db_path == db_path
