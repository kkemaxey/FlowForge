from datetime import datetime, timedelta

import pytest

from app.core.database import utcnow
from app.modules.assignment.models import Assignment, AssignmentOutcome, AssignmentSource
from app.modules.orders.models import Order, OrderLine
from app.modules.tasks.models import Task, TaskStatus
from app.modules.warehouse.models import Location, LocationKind, Sku
from app.modules.workforce.models import Worker, WorkerKind

URL = "/api/v1/tasks"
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


@pytest.fixture
def worker(db):
    w = Worker(name="W", kind=WorkerKind.human, x=0, y=0)
    db.add(w)
    db.commit()
    return w


def ids(response):
    return [item["task_id"] for item in response.json()["items"]]


def test_open_queue_sorted_by_priority_then_oldest(client, make_task):
    old_low = make_task(priority=0, minutes=0)
    new_high = make_task(priority=5, minutes=10)
    new_low = make_task(priority=0, minutes=5)
    old_high = make_task(priority=5, minutes=1)

    response = client.get(URL, params={"status": "open"})

    assert response.status_code == 200
    assert ids(response) == [old_high.id, new_high.id, old_low.id, new_low.id]
    assert response.json()["count"] == 4


def test_status_filter(client, make_task):
    make_task(status=TaskStatus.open)
    picked = make_task(status=TaskStatus.picked)

    assert ids(client.get(URL, params={"status": "picked"})) == [picked.id]
    assert len(ids(client.get(URL))) == 2


def test_limit(client, make_task):
    tasks = [make_task(minutes=i) for i in range(5)]

    response = client.get(URL, params={"status": "open", "limit": 2})

    assert ids(response) == [tasks[0].id, tasks[1].id]
    assert response.json()["count"] == 2


@pytest.mark.parametrize(
    "params", [{"status": "done"}, {"limit": 0}, {"limit": 501}, {"limit": "x"}], ids=str
)
def test_bad_query_params_are_422(client, db, params):
    response = client.get(URL, params=params)

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_item_shape_and_current_assignment(client, db, make_task, worker):
    task = make_task(status=TaskStatus.assigned, priority=2)
    assignment = Assignment(task_id=task.id, worker_id=worker.id, source=AssignmentSource.scheduler)
    db.add(assignment)
    db.commit()

    [item] = client.get(URL).json()["items"]

    assert item["task_id"] == task.id
    assert item["order_id"] == task.order_id
    assert item["order_line_id"] == task.order_line_id
    assert item["sku_code"] == "SKU-T"
    assert item["qty"] == 1
    assert item["location"] == {
        "location_id": task.location_id, "x": 0, "y": 1, "kind": "storage", "zone": "A", "aisle": "A1"
    }
    assert item["status"] == "assigned"
    assert item["priority"] == 2
    assert item["version"] == 0
    assert item["created_at"] == "2026-11-03T12:00:00.000Z"
    assert item["current_assignment"]["assignment_id"] == assignment.id
    assert item["current_assignment"]["worker_id"] == worker.id
    assert item["current_assignment"]["source"] == "scheduler"
    assert item["current_assignment"]["assigned_at"].endswith("Z")


def test_ended_assignment_is_not_current(client, db, make_task, worker):
    task = make_task(status=TaskStatus.open)
    db.add(
        Assignment(
            task_id=task.id, worker_id=worker.id, source=AssignmentSource.scheduler,
            ended_at=utcnow(), outcome=AssignmentOutcome.failed,
        )
    )
    db.commit()

    [item] = client.get(URL).json()["items"]

    assert item["current_assignment"] is None
