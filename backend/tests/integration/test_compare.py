import pytest

from app.modules.simulation import compare
from tests.conftest import USING_MYSQL

pytestmark = pytest.mark.skipif(USING_MYSQL, reason="compare runs only on its own in-memory SQLite database")

SHORT = {"minutes": 1, "order_rate": 30, "seed": 3, "assign_every": 2, "stock_multiplier": 20, "with_exceptions": False}


def test_every_planner_gets_through_a_run_and_picks_work():
    results = compare.run_all(list(compare.ALGORITHMS), **SHORT)

    assert [r.algorithm for r in results] == ["greedy_v1", "greedy_path", "hungarian_manhattan", "hungarian_path"]
    for r in results:
        assert r.orders_received > 0
        assert r.tasks_picked > 0
        assert r.mean_walk_cells > 0


def test_every_planner_sees_the_same_orders():
    results = compare.run_all(["greedy_v1", "hungarian_path"], **SHORT)

    assert results[0].orders_received == results[1].orders_received


def test_the_same_seed_gives_the_same_result():
    assert compare.run_one("greedy_path", **SHORT) == compare.run_one("greedy_path", **SHORT)


def test_the_table_lists_every_planner_against_the_baseline():
    table = compare.format_table(compare.run_all(["greedy_v1", "greedy_path"], **SHORT))

    assert "greedy_v1" in table and "greedy_path" in table
    assert "(+0%)" in table
