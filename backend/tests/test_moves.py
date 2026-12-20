import pytest

from accountable.crm import deals


@pytest.fixture
def board(crm):
    """Three deals at New, a to c from the top, and two at Proposal, x and y from the top."""
    organization = crm.organization()
    contact = crm.contact(organization)

    def add(name, stage):
        return crm.deal(organization, contact, stage, name=name)

    # Each new deal lands at the top, so they're added from the bottom up.
    ids = {name: add(name, "new") for name in ["c", "b", "a"]}
    ids |= {name: add(name, "proposal") for name in ["y", "x"]}
    names = {id: name for name, id in ids.items()}

    class Board:
        def id(self, name):
            return ids[name]

        def move(self, name, stage, index):
            return crm.move(ids[name], stage, index)

        def column(self, stage):
            return "".join(names[id] for id in crm.column(stage))

    return Board()


def test_a_new_deal_goes_to_the_top_of_its_column(board):
    assert board.column("new") == "abc"
    assert board.column("proposal") == "xy"


@pytest.mark.parametrize(
    ("card", "index", "expected"),
    [
        ("a", 0, "abc"),
        ("a", 1, "bac"),
        ("a", 2, "bca"),
        ("b", 0, "bac"),
        ("b", 2, "acb"),
        ("c", 0, "cab"),
        ("c", 1, "acb"),
        ("a", 99, "bca"),
    ],
)
def test_a_card_stays_where_it_was_dropped_in_its_own_column(crm, board, card, index, expected):
    board.move(card, "new", index)

    assert board.column("new") == expected
    assert crm.activities(deal_id=board.id(card)) == []


@pytest.mark.parametrize(("index", "expected"), [(0, "bxy"), (1, "xby"), (2, "xyb"), (50, "xyb")])
def test_a_card_stays_where_it_was_dropped_in_another_column(crm, board, index, expected):
    moved = board.move("b", "proposal", index)

    assert moved["position"] == min(index, 2)
    assert board.column("new") == "ac"
    assert board.column("proposal") == expected
    assert len(crm.activities(deal_id=board.id("b"))) == 1


def test_a_card_can_be_dropped_in_an_empty_column(board):
    board.move("b", "negotiation", 0)

    assert board.column("negotiation") == "b"


def test_a_stage_changed_in_the_form_puts_the_card_at_the_top(crm, board):
    crm.edit_deal(board.id("c"), stage="proposal")

    assert board.column("new") == "ab"
    assert board.column("proposal") == "cxy"


def test_moving_within_a_column_changes_nothing_but_position(crm, board):
    before = crm.get_deal(board.id("a"))

    board.move("a", "new", 2)

    assert crm.get_deal(board.id("a")) == {**before, "position": 2}


def test_a_move_after_a_delete_still_lands_in_the_right_place(crm, board):
    crm.run(deals.delete, board.id("a"))

    board.move("x", "new", 1)

    assert board.column("new") == "bxc"
