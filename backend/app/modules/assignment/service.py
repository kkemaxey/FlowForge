from collections.abc import Callable
from dataclasses import dataclass

import numpy as np
from scipy.optimize import linear_sum_assignment

from sqlalchemy import select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import utcnow
from app.core.errors import ApiError
from app.modules.assignment.models import Assignment, AssignmentOutcome, AssignmentSource
from app.modules.assignment.schemas import (
    AssignmentOut,
    NewAssignmentOut,
    PreviousAssignmentOut,
    ReassignRequest,
    ReassignResult,
    RunResult,
)
from app.modules.events.models import Event
from app.modules.orders.models import Order
from app.modules.simulation.models import SimRun, TaskException
from app.modules.tasks.models import Task, TaskStatus
from app.modules.tasks.service import TaskConflict, transition
from app.modules.warehouse.grid import DistanceTable, distance_table
from app.modules.warehouse.layout import load_grid
from app.modules.warehouse.models import Location
from app.modules.workforce.models import Worker, WorkerStatus


@dataclass(frozen=True)
class WorkerSnapshot:
    id: str
    x: int
    y: int


@dataclass(frozen=True)
class TaskSnapshot:
    id: str
    version: int
    x: int
    y: int
    order_id: str
    run_id: str | None


@dataclass(frozen=True)
class Pairing:
    worker: WorkerSnapshot
    task: TaskSnapshot
    score: float


Score = Callable[[WorkerSnapshot, TaskSnapshot], float]
Planner = Callable[[list[WorkerSnapshot], list[TaskSnapshot], DistanceTable], list[Pairing]]


def manhattan(worker: WorkerSnapshot, task: TaskSnapshot) -> float:
    return float(abs(worker.x - task.x) + abs(worker.y - task.y))


def walking(table: DistanceTable) -> Score:
    return lambda worker, task: float(table.distance((worker.x, worker.y), (task.x, task.y)))


def greedy(workers: list[WorkerSnapshot], tasks: list[TaskSnapshot], score: Score) -> list[Pairing]:
    remaining = list(tasks)
    pairings = []
    for worker in workers:
        if not remaining:
            break
        best = min(remaining, key=lambda task: score(worker, task))
        pairings.append(Pairing(worker, best, score(worker, best)))
        remaining.remove(best)
    return pairings


def hungarian(workers: list[WorkerSnapshot], tasks: list[TaskSnapshot], score: Score) -> list[Pairing]:
    if not workers or not tasks:
        return []
    cost = np.array([[score(worker, task) for task in tasks] for worker in workers], dtype=float)
    nudge = np.arange(len(tasks)) * (0.5 / (len(tasks) * len(workers)))
    rows, cols = linear_sum_assignment(cost + nudge)
    return [Pairing(workers[r], tasks[c], float(cost[r, c])) for r, c in zip(rows, cols)]


ALGORITHMS: dict[str, Planner] = {
    "greedy_v1": lambda workers, tasks, _: greedy(workers, tasks, manhattan),
    "greedy_path": lambda workers, tasks, table: greedy(workers, tasks, walking(table)),
    "hungarian_manhattan": lambda workers, tasks, _: hungarian(workers, tasks, manhattan),
    "hungarian_path": lambda workers, tasks, table: hungarian(workers, tasks, walking(table)),
}


def run_pass(session: Session, algorithm: str = "greedy_v1", run_id: str | None = None) -> RunResult:
    planner = ALGORITHMS.get(algorithm)
    if planner is None:
        raise ApiError(422, "unknown_algorithm", f"Unknown algorithm {algorithm!r}; known: {', '.join(ALGORITHMS)}")
    if run_id is not None and session.get(SimRun, run_id) is None:
        raise ApiError(404, "unknown_run", f"run_id {run_id} does not exist")

    workers = _idle_workers(session)
    tasks = _open_tasks(session) if workers else []
    table = distance_table(load_grid(session)) if workers and tasks else None
    session.rollback()

    if table is None:
        return RunResult(algorithm=algorithm, assignments=[], conflicts=0)
    made, conflicts = [], 0
    for pairing in planner(workers, tasks, table):
        assignment = _write_pairing(session, pairing, algorithm, run_id)
        if assignment is None:
            conflicts += 1
        else:
            made.append(assignment)
    return RunResult(algorithm=algorithm, assignments=made, conflicts=conflicts)


def _idle_workers(session: Session) -> list[WorkerSnapshot]:
    rows = session.execute(
        select(Worker.id, Worker.x, Worker.y)
        .where(Worker.status == WorkerStatus.idle, Worker.is_active.is_(True))
        .order_by(Worker.id)
    )
    return [WorkerSnapshot(*row) for row in rows]


def _open_tasks(session: Session) -> list[TaskSnapshot]:
    rows = session.execute(
        select(Task.id, Task.version, Location.x, Location.y, Task.order_id, Order.run_id)
        .join(Location, Location.id == Task.location_id)
        .join(Order, Order.id == Task.order_id)
        .where(Task.status == TaskStatus.open)
        .order_by(Task.created_at, Task.id)
    )
    return [TaskSnapshot(*row) for row in rows]


def _write_pairing(session: Session, pairing: Pairing, algorithm: str, run_id: str | None) -> AssignmentOut | None:
    worker, snapshot = pairing.worker, pairing.task
    try:
        task = session.get(Task, snapshot.id)
        if task is None:
            raise TaskConflict("task_not_found", f"Task {snapshot.id} no longer exists")
        transition(session, task, TaskStatus.open, TaskStatus.assigned, expected_version=snapshot.version)

        busy = session.execute(
            update(Worker)
            .where(Worker.id == worker.id, Worker.status == WorkerStatus.idle, Worker.is_active.is_(True))
            .values(status=WorkerStatus.busy)
            .execution_options(synchronize_session=False)
        )
        if busy.rowcount != 1:
            raise TaskConflict("worker_unavailable", f"Worker {worker.id} is no longer idle")

        assignment = Assignment(
            task_id=task.id,
            worker_id=worker.id,
            source=AssignmentSource.scheduler,
            algorithm=algorithm,
            score=pairing.score,
        )
        session.add(assignment)
        session.flush()
        session.add(
            Event(
                event_type="task_assigned",
                run_id=run_id if run_id is not None else snapshot.run_id,
                order_id=snapshot.order_id,
                task_id=task.id,
                worker_id=worker.id,
                assignment_id=assignment.id,
                payload={"source": "scheduler", "algorithm": algorithm, "score": pairing.score},
            )
        )
        session.commit()
    except (TaskConflict, IntegrityError):
        session.rollback()
        return None
    except Exception:
        session.rollback()
        raise

    return AssignmentOut(
        assignment_id=assignment.id,
        task_id=task.id,
        worker_id=worker.id,
        source=assignment.source,
        score=pairing.score,
        assigned_at=assignment.assigned_at,
    )


def reassign(session: Session, task_id: str, request: ReassignRequest) -> ReassignResult:
    try:
        result = _reassign(session, task_id, request)
        session.commit()
    except IntegrityError:
        session.rollback()
        raise TaskConflict("assignment_conflict", f"Task {task_id} or worker {request.worker_id} was just assigned elsewhere")
    except Exception:
        session.rollback()
        raise
    return result


def _reassign(session: Session, task_id: str, request: ReassignRequest) -> ReassignResult:
    task = session.get(Task, task_id)
    if task is None:
        raise ApiError(404, "task_not_found", f"Task {task_id} not found")
    if session.get(Worker, request.worker_id) is None:
        raise ApiError(404, "worker_not_found", f"Worker {request.worker_id} not found")

    was_stuck = task.status is TaskStatus.exception
    transition(session, task, task.status, TaskStatus.assigned, expected_version=request.expected_version)

    claimed = session.execute(
        update(Worker)
        .where(Worker.id == request.worker_id, Worker.status == WorkerStatus.idle, Worker.is_active.is_(True))
        .values(status=WorkerStatus.busy)
        .execution_options(synchronize_session=False)
    )
    if claimed.rowcount != 1:
        raise TaskConflict("worker_unavailable", f"Worker {request.worker_id} is not idle and active")

    now = utcnow()
    previous = session.scalar(
        select(Assignment).where(Assignment.task_id == task.id, Assignment.ended_at.is_(None)).with_for_update()
    )
    if previous is not None:
        previous.ended_at = now
        previous.outcome = AssignmentOutcome.reassigned
        session.execute(
            update(Worker)
            .where(Worker.id == previous.worker_id, Worker.status == WorkerStatus.busy)
            .values(status=WorkerStatus.idle)
            .execution_options(synchronize_session=False)
        )
        session.flush()

    assignment = Assignment(
        task_id=task.id, worker_id=request.worker_id, source=AssignmentSource.supervisor, assigned_at=now
    )
    session.add(assignment)
    session.flush()

    order_run_id = session.scalar(select(Order.run_id).where(Order.id == task.order_id))
    if was_stuck:
        resolved = session.execute(
            update(TaskException)
            .where(TaskException.task_id == task.id, TaskException.resolved_at.is_(None))
            .values(resolved_at=now)
            .execution_options(synchronize_session=False)
        )
        if resolved.rowcount > 0:
            session.add(
                Event(event_type="exception_resolved", run_id=order_run_id, order_id=task.order_id, task_id=task.id)
            )
    session.add(
        Event(
            event_type="task_reassigned" if previous is not None else "task_assigned",
            run_id=order_run_id,
            order_id=task.order_id,
            task_id=task.id,
            worker_id=request.worker_id,
            assignment_id=assignment.id,
            payload={
                "source": "supervisor",
                "reason": request.reason,
                "previous_assignment_id": previous.id if previous is not None else None,
                "previous_worker_id": previous.worker_id if previous is not None else None,
            },
        )
    )

    return ReassignResult(
        task_id=task.id,
        status=task.status,
        version=task.version,
        assignment=NewAssignmentOut(
            assignment_id=assignment.id,
            worker_id=assignment.worker_id,
            source=assignment.source,
            assigned_at=assignment.assigned_at,
        ),
        previous_assignment=(
            PreviousAssignmentOut(
                assignment_id=previous.id,
                worker_id=previous.worker_id,
                outcome=previous.outcome,
                ended_at=previous.ended_at,
            )
            if previous is not None
            else None
        ),
    )
