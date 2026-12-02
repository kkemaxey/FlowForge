import asyncio
from datetime import datetime

from sqlalchemy import select, update

from app.core.config import settings
from app.core.database import SessionLocal
from app.modules.assignment import loop as assigner_loop_module
from app.modules.assignment.models import Assignment
from app.modules.tasks.models import Task, TaskStatus
from app.modules.workforce.models import Worker, WorkerStatus
T0 = datetime(2026, 11, 3, 12, 0, 0)


def fresh(model, id_):
    with SessionLocal() as session:
        return session.get(model, id_)


def test_loop_is_off_in_tests():
    assert settings.assigner_loop_enabled is False


def test_loop_assigns_new_tasks_until_stopped(db, floor):
    worker = floor.worker(0, 0)
    floor.task(0, 0)

    async def scenario():
        stop = asyncio.Event()
        running = asyncio.create_task(assigner_loop_module.assigner_loop(0.05, stop))
        await asyncio.sleep(0.3)
        assert fresh(Worker, worker.id).status == WorkerStatus.busy
        late = floor.task(1, 1)
        with SessionLocal() as s:
            s.execute(update(Worker).where(Worker.id == worker.id).values(status=WorkerStatus.idle))
            s.execute(update(Assignment).values(ended_at=T0))
            s.commit()
        await asyncio.sleep(0.3)
        stop.set()
        await asyncio.wait_for(running, timeout=2)
        return late

    late = asyncio.run(scenario())

    assert fresh(Task, late.id).status == TaskStatus.assigned
    db.rollback()
    assert len(db.scalars(select(Assignment)).all()) == 2


def test_loop_survives_a_failing_pass(monkeypatch):
    calls = []

    def flaky():
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError("database hiccup")

    monkeypatch.setattr(assigner_loop_module, "run_once", flaky)

    async def scenario():
        stop = asyncio.Event()
        running = asyncio.create_task(assigner_loop_module.assigner_loop(0.01, stop))
        await asyncio.sleep(0.1)
        stop.set()
        await asyncio.wait_for(running, timeout=2)

    asyncio.run(scenario())

    assert len(calls) > 1
