from datetime import datetime, timedelta

import pytest

from app.core.database import SessionLocal
from app.modules.orders.models import Order, OrderLine
from app.modules.tasks.models import Task, TaskStatus
from app.modules.tasks.service import ALLOWED_TRANSITIONS, TaskConflict, transition
from app.modules.warehouse.models import Location, LocationKind, Sku
T0 = datetime(2026, 11, 3, 12, 0, 0)


@pytest.fixture
def make_task(db):
    sku = Sku(code="SKU-T", name="Test shoe")
    order = Order(external_ref="ORD-T")
    db.add_all([sku, order])
    db.flush()
    line = OrderLine(order_id=order.id, line_no=1, sku_id=sku.id, qty_ordered=1)
    db.add(line)
    db.flush()
    made = []

    def factory(status=TaskStatus.open, priority=0, minutes=0):
        location = Location(x=len(made), y=1, kind=LocationKind.storage, zone="A", aisle="A1")
        db.add(location)
        db.flush()
        task = Task(
            order_id=order.id, order_line_id=line.id, sku_id=sku.id, location_id=location.id, qty=1,
            status=status, priority=priority, created_at=T0 + timedelta(minutes=minutes),
        )
        db.add(task)
        db.commit()
        made.append(task)
        return task

    return factory


def reload(task_id):
    with SessionLocal() as fresh:
        return fresh.get(Task, task_id)


def test_transition_moves_status_and_bumps_version(db, make_task):
    task = make_task(status=TaskStatus.open)

    transition(db, task, TaskStatus.open, TaskStatus.assigned)
    db.commit()

    stored = reload(task.id)
    assert (stored.status, stored.version) == (TaskStatus.assigned, 1)
    assert (task.status, task.version) == (TaskStatus.assigned, 1)


def test_transition_does_not_commit(db, make_task):
    task = make_task(status=TaskStatus.open)

    transition(db, task, TaskStatus.open, TaskStatus.assigned)
    db.rollback()

    stored = reload(task.id)
    assert (stored.status, stored.version) == (TaskStatus.open, 0)


def test_stale_version_conflicts(db, make_task):
    task = make_task(status=TaskStatus.open)

    with pytest.raises(TaskConflict) as error:
        transition(db, task, TaskStatus.open, TaskStatus.assigned, expected_version=7)

    assert error.value.status_code == 409
    assert error.value.code == "version_conflict"
    db.rollback()
    assert reload(task.id).version == 0


def test_task_already_moved_on_conflicts(db, make_task):
    task = make_task(status=TaskStatus.picked)

    with pytest.raises(TaskConflict) as error:
        transition(db, task, TaskStatus.assigned, TaskStatus.picked)

    assert error.value.code == "version_conflict"


def test_race_between_two_sessions_has_one_winner(db, make_task):
    task_id = make_task(status=TaskStatus.open).id
    with SessionLocal() as scheduler, SessionLocal() as supervisor:
        mine, theirs = scheduler.get(Task, task_id), supervisor.get(Task, task_id)

        transition(scheduler, mine, TaskStatus.open, TaskStatus.assigned)
        scheduler.commit()

        with pytest.raises(TaskConflict):
            transition(supervisor, theirs, TaskStatus.open, TaskStatus.assigned)
        supervisor.rollback()

    assert reload(task_id).version == 1


ALL_PAIRS = [(a, b) for a in TaskStatus for b in TaskStatus]


@pytest.mark.parametrize("from_status,to_status", ALL_PAIRS, ids=[f"{a.value}->{b.value}" for a, b in ALL_PAIRS])
def test_transition_rules(db, make_task, from_status, to_status):
    task = make_task(status=from_status)

    if to_status in ALLOWED_TRANSITIONS[from_status]:
        transition(db, task, from_status, to_status)
        db.commit()
        assert reload(task.id).status == to_status
    else:
        with pytest.raises(TaskConflict) as error:
            transition(db, task, from_status, to_status)
        assert error.value.code == "invalid_transition"
        db.rollback()
        stored = reload(task.id)
        assert (stored.status, stored.version) == (from_status, 0)


def test_expected_transition_table():
    assert ALLOWED_TRANSITIONS == {
        TaskStatus.open: {TaskStatus.assigned},
        TaskStatus.assigned: {TaskStatus.picked, TaskStatus.assigned, TaskStatus.open, TaskStatus.exception},
        TaskStatus.exception: {TaskStatus.open, TaskStatus.assigned},
        TaskStatus.picked: set(),
    }
