import random

import pytest

from app.modules.assignment.service import (
    ALGORITHMS,
    TaskSnapshot,
    WorkerSnapshot,
    greedy,
    hungarian,
    manhattan,
    walking,
)
from app.modules.warehouse.grid import distance_table, grid_from_locations
from app.seed import build_locations

TABLE = distance_table(grid_from_locations(((l.x, l.y, l.kind.value) for l in build_locations()), 10, 10))


def worker(name, x=0, y=0):
    return WorkerSnapshot(id=name, x=x, y=y)


def task(name, x=0, y=0):
    return TaskSnapshot(id=name, version=0, x=x, y=y, order_id="o1", run_id=None)


def total(pairings):
    return sum(p.score for p in pairings)


def pairs(pairings):
    return [(p.worker.id, p.task.id) for p in pairings]


def table_score(costs):
    return lambda w, t: costs[(w.id, t.id)]


def test_design_doc_example_hungarian_halves_greedys_total():
    costs = {("A", "T1"): 2, ("A", "T2"): 3, ("B", "T1"): 3, ("B", "T2"): 10}
    workers, tasks = [worker("A"), worker("B")], [task("T1"), task("T2")]

    by_greedy = greedy(workers, tasks, table_score(costs))
    by_hungarian = hungarian(workers, tasks, table_score(costs))

    assert pairs(by_greedy) == [("A", "T1"), ("B", "T2")] and total(by_greedy) == 12
    assert pairs(by_hungarian) == [("A", "T2"), ("B", "T1")] and total(by_hungarian) == 6


@pytest.mark.parametrize("score_name", ["manhattan", "walking"])
def test_hungarian_total_is_never_more_than_greedys(score_name):
    score = manhattan if score_name == "manhattan" else walking(TABLE)
    cells = TABLE.grid.cells()
    rng = random.Random(7)
    for _ in range(300):
        workers = [worker(f"w{i}", *rng.choice(cells)) for i in range(rng.randint(1, 6))]
        tasks = [task(f"t{i}", *rng.choice(cells)) for i in range(rng.randint(1, 8))]

        best, quick = hungarian(workers, tasks, score), greedy(workers, tasks, score)

        assert len(best) == len(quick) == min(len(workers), len(tasks))
        assert total(best) <= total(quick) + 1e-9


def test_hungarian_gives_each_task_out_once_when_tasks_outnumber_workers():
    result = hungarian([worker("w1", 0, 0), worker("w2", 9, 9)], [task(f"t{i}", i, i) for i in range(6)], manhattan)

    assert len(result) == 2
    assert len({p.task.id for p in result}) == 2


def test_hungarian_leaves_extra_workers_idle():
    assert len(hungarian([worker("w1"), worker("w2"), worker("w3")], [task("t")], manhattan)) == 1


def test_hungarian_with_nothing_to_do():
    assert hungarian([], [task("t")], manhattan) == []
    assert hungarian([worker("w")], [], manhattan) == []


def test_hungarian_prefers_the_older_task_on_a_tie():
    assert pairs(hungarian([worker("w", 5, 5)], [task("old", 5, 7), task("new", 7, 5)], manhattan)) == [("w", "old")]


def test_hungarian_stores_the_real_cost_not_the_tie_breaker():
    result = hungarian([worker("w", 0, 0)], [task("a", 3, 0), task("b", 0, 3)], manhattan)

    assert result[0].score == 3.0


def test_path_planners_see_through_the_doc_example_and_manhattan_ones_dont():
    workers, tasks = [worker("w", 3, 4)], [task("far_side", 1, 4), task("same_aisle", 2, 7)]

    assert pairs(ALGORITHMS["greedy_v1"](workers, tasks, TABLE)) == [("w", "far_side")]
    assert pairs(ALGORITHMS["hungarian_manhattan"](workers, tasks, TABLE)) == [("w", "far_side")]
    assert pairs(ALGORITHMS["greedy_path"](workers, tasks, TABLE)) == [("w", "same_aisle")]
    assert pairs(ALGORITHMS["hungarian_path"](workers, tasks, TABLE)) == [("w", "same_aisle")]


def test_the_two_by_two_is_registered():
    assert set(ALGORITHMS) == {"greedy_v1", "greedy_path", "hungarian_manhattan", "hungarian_path"}
