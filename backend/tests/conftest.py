import os
from pathlib import Path

TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL") or "sqlite://"
USING_MYSQL = TEST_DATABASE_URL.startswith("mysql")
os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["ASSIGNER_LOOP_ENABLED"] = "false"

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import Base, SessionLocal, engine
from app.main import app

BACKEND_DIR = Path(__file__).resolve().parent.parent

MISSING_ID = "00000000-0000-7000-8000-000000000000"

mysql_only = pytest.mark.skipif(not USING_MYSQL, reason="needs MySQL row locking; set TEST_DATABASE_URL")


def pytest_configure(config) -> None:
    config.addinivalue_line("markers", "no_auth: requests carry no signed-in user unless the test adds one")


@pytest.fixture(autouse=True)
def signed_in_admin(request):
    if request.node.get_closest_marker("no_auth"):
        yield
        return
    from app.modules.auth.models import User, UserRole
    from app.modules.auth.service import current_app_user, require_supervisor

    admin = User(id=MISSING_ID, firebase_uid="test-admin-uid", email="admin@flowforge.local", role=UserRole.admin)
    for dependency in (current_app_user, require_supervisor):
        app.dependency_overrides[dependency] = lambda: admin
    yield
    for dependency in (current_app_user, require_supervisor):
        app.dependency_overrides.pop(dependency, None)


@pytest.fixture
def client() -> TestClient:
    return TestClient(app)


@pytest.fixture(scope="session")
def migrated_db() -> None:
    if not USING_MYSQL:
        Base.metadata.create_all(engine)
        return
    from alembic import command
    from alembic.config import Config

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    command.upgrade(config, "head")


@pytest.fixture
def db(migrated_db) -> Session:
    if USING_MYSQL:
        with engine.begin() as conn:
            tables = [row[0] for row in conn.execute(text("SHOW TABLES")) if row[0] != "alembic_version"]
            conn.execute(text("SET FOREIGN_KEY_CHECKS = 0"))
            for table in tables:
                verb = "TRUNCATE TABLE" if table == "events" else "DELETE FROM"
                conn.execute(text(f"{verb} `{table}`"))
            conn.execute(text("SET FOREIGN_KEY_CHECKS = 1"))
    else:
        with engine.begin() as conn:
            for table in reversed(Base.metadata.sorted_tables):
                conn.execute(table.delete())
    with SessionLocal() as session:
        yield session


@pytest.fixture
def floor(db):
    from datetime import datetime, timedelta

    from app.modules.assignment.models import Assignment, AssignmentSource
    from app.modules.orders.models import Order, OrderLine, OrderStatus
    from app.modules.simulation.models import SimRun
    from app.modules.tasks.models import Task, TaskStatus
    from app.modules.warehouse.models import Location, LocationKind, Sku
    from app.modules.workforce.models import Worker, WorkerKind, WorkerStatus

    t0 = datetime(2026, 11, 3, 12, 0, 0)
    run = SimRun(algorithm="greedy_v1", seed=1, order_rate=1.0)
    sku = Sku(code="SKU-T", name="Test shoe")
    db.add_all([run, sku])
    db.commit()
    lines: dict[int, int] = {}

    class Floor:
        run_id = run.id
        order_id: int

        @staticmethod
        def order(status=OrderStatus.open, priority=0):
            order = Order(external_ref=f"ORD-{len(lines) + 1}", run_id=run.id, status=status, priority=priority)
            db.add(order)
            db.flush()
            line = OrderLine(order_id=order.id, line_no=1, sku_id=sku.id, qty_ordered=1)
            db.add(line)
            db.commit()
            lines[order.id] = line.id
            return order

        @staticmethod
        def task(x, y, priority=0, minutes=0, status=TaskStatus.open, order=None):
            order_id = order.id if order is not None else Floor.order_id
            location = Location(x=x, y=y, kind=LocationKind.storage)
            db.add(location)
            db.flush()
            task = Task(
                order_id=order_id, order_line_id=lines[order_id], sku_id=sku.id, location_id=location.id, qty=1,
                status=status, priority=priority, created_at=t0 + timedelta(minutes=minutes),
            )
            db.add(task)
            db.commit()
            return task

        @staticmethod
        def worker(x, y, status=WorkerStatus.idle, is_active=True):
            worker = Worker(name=f"W{x}{y}", kind=WorkerKind.human, x=x, y=y, status=status, is_active=is_active)
            db.add(worker)
            db.commit()
            return worker

        @staticmethod
        def assign(task, worker, source=AssignmentSource.scheduler):
            assignment = Assignment(task_id=task.id, worker_id=worker.id, source=source)
            db.add(assignment)
            db.commit()
            return assignment

    Floor.order_id = Floor.order().id
    return Floor
