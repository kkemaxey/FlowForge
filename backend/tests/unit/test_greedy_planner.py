from app.modules.assignment.service import ALGORITHMS, TaskSnapshot, WorkerSnapshot, greedy, manhattan


def worker(name, x, y):
    return WorkerSnapshot(id=name, x=x, y=y)


def task(name, x, y):
    return TaskSnapshot(id=name, version=0, x=x, y=y, order_id="o1", run_id=None)


def pairs(pairings):
    return [(p.worker.id, p.task.id, p.score) for p in pairings]


def test_manhattan_counts_cells_across_plus_cells_up_or_down():
    assert manhattan(worker("w", 3, 4), task("t", 1, 7)) == 5.0
    assert manhattan(worker("w", 2, 2), task("t", 2, 2)) == 0.0


def test_each_worker_takes_its_nearest_remaining_task():
    workers = [worker("w1", 0, 0), worker("w2", 9, 9)]
    tasks = [task("far", 8, 8), task("near", 1, 0)]

    assert pairs(greedy(workers, tasks, manhattan)) == [("w1", "near", 1.0), ("w2", "far", 2.0)]


def test_a_tie_goes_to_the_older_task():
    assert pairs(greedy([worker("w", 5, 5)], [task("old", 5, 7), task("new", 7, 5)], manhattan)) == [("w", "old", 2.0)]


def test_no_task_is_given_out_twice():
    workers = [worker("w1", 0, 0), worker("w2", 0, 1)]
    tasks = [task("t1", 0, 0), task("t2", 9, 9)]

    result = pairs(greedy(workers, tasks, manhattan))

    assert [t for _, t, _ in result] == ["t1", "t2"]


def test_more_workers_than_tasks_leaves_the_rest_idle():
    assert len(greedy([worker("w1", 0, 0), worker("w2", 1, 1)], [task("t", 0, 0)], manhattan)) == 1


def test_more_tasks_than_workers_leaves_the_rest_queued():
    assert len(greedy([worker("w", 0, 0)], [task("t1", 0, 0), task("t2", 1, 1)], manhattan)) == 1


def test_nothing_to_do_gives_no_pairings():
    assert greedy([], [task("t", 0, 0)], manhattan) == []
    assert greedy([worker("w", 0, 0)], [], manhattan) == []


def test_greedy_is_myopic_worker_order_matters():
    workers = [worker("w1", 1, 0), worker("w2", 0, 0)]
    tasks = [task("a", 0, 0), task("b", 3, 0)]

    result = greedy(workers, tasks, manhattan)

    assert pairs(result) == [("w1", "a", 1.0), ("w2", "b", 3.0)]


def test_the_score_function_decides():
    farthest_first = lambda w, t: -manhattan(w, t)  # noqa: E731

    assert pairs(greedy([worker("w", 0, 0)], [task("near", 1, 0), task("far", 5, 5)], farthest_first)) == [("w", "far", -10.0)]


def test_greedy_v1_is_greedy_with_manhattan():
    workers, tasks = [worker("w", 0, 0)], [task("a", 4, 4), task("b", 1, 1)]

    assert pairs(ALGORITHMS["greedy_v1"](workers, tasks, None)) == pairs(greedy(workers, tasks, manhattan))
