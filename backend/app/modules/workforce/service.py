from fastapi.encoders import jsonable_encoder
from sqlalchemy import select, update
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.core.database import utcnow
from app.core.errors import ApiError
from app.modules.assignment.models import Assignment
from app.modules.events.models import Event
from app.modules.workforce.models import Worker, WorkerKind, WorkerStatus
from app.modules.workforce.schemas import WorkerCreate, WorkerListOut, WorkerOut, WorkerUpdate


def get_worker(session: Session, worker_id: str, for_update: bool = False) -> Worker:
    worker = session.get(Worker, worker_id, with_for_update=for_update, populate_existing=for_update)
    if worker is None:
        raise ApiError(404, "worker_not_found", f"Worker {worker_id} not found")
    return worker


def list_idle_workers(session: Session) -> list[Worker]:
    return list(
        session.scalars(
            select(Worker).where(Worker.status == WorkerStatus.idle, Worker.is_active.is_(True)).order_by(Worker.id)
        )
    )


def list_workers(
    session: Session,
    status: WorkerStatus | None,
    kind: WorkerKind | None,
    include_inactive: bool,
    limit: int,
) -> WorkerListOut:
    query = select(Worker).order_by(Worker.id).limit(limit)
    if status is not None:
        query = query.where(Worker.status == status)
    if kind is not None:
        query = query.where(Worker.kind == kind)
    if not include_inactive:
        query = query.where(Worker.is_active.is_(True))
    items = [WorkerOut.of(worker) for worker in session.scalars(query)]
    return WorkerListOut(items=items, count=len(items))


def create_worker(session: Session, payload: WorkerCreate) -> Worker:
    now = utcnow()
    worker = Worker(
        name=payload.name,
        kind=payload.kind,
        x=payload.x,
        y=payload.y,
        speed=payload.speed,
        status=WorkerStatus.idle,
        is_active=True,
        version=0,
        created_at=now,
        updated_at=now,
    )
    session.add(worker)
    session.flush()
    session.add(
        Event(
            event_type="worker_created",
            worker_id=worker.id,
            payload=payload.model_dump(mode="json"),
        )
    )
    session.commit()
    return worker


def _version_conflict(worker_id: str, expected_version: int) -> ApiError:
    return ApiError(
        409, "version_conflict", f"Worker {worker_id} is no longer at version {expected_version}; reload and retry"
    )


def update_worker(session: Session, worker_id: str, payload: WorkerUpdate) -> Worker:
    try:
        worker = get_worker(session, worker_id, for_update=True)
        expected = payload.expected_version
        if worker.version != expected:
            raise _version_conflict(worker_id, expected)
        if not worker.is_active:
            raise ApiError(409, "worker_inactive", f"Worker {worker_id} is deactivated and cannot be edited")

        requested = payload.model_dump(exclude_unset=True, exclude={"expected_version"})
        changes = {field: value for field, value in requested.items() if getattr(worker, field) != value}
        if not changes:
            session.rollback()
            return worker

        moving = "x" in changes or "y" in changes
        if moving and worker.status == WorkerStatus.busy:
            raise ApiError(409, "worker_busy", f"Worker {worker_id} is busy; it can be moved once it is idle")

        now = utcnow()
        result = session.execute(
            update(Worker)
            .where(Worker.id == worker_id, Worker.version == expected)
            .values(**changes, version=Worker.version + 1, updated_at=now)
            .execution_options(synchronize_session=False)
        )
        if result.rowcount != 1:
            raise _version_conflict(worker_id, expected)

        session.add(
            Event(
                event_type="worker_updated",
                worker_id=worker_id,
                payload={"changes": jsonable_encoder(changes)},
            )
        )
        session.commit()
    except Exception:
        session.rollback()
        raise

    for field, value in changes.items():
        set_committed_value(worker, field, value)
    set_committed_value(worker, "version", expected + 1)
    set_committed_value(worker, "updated_at", now)
    return worker


def deactivate_worker(session: Session, worker_id: str) -> None:
    try:
        worker = get_worker(session, worker_id, for_update=True)
        if not worker.is_active:
            session.rollback()
            return

        open_assignment = session.scalar(
            select(Assignment.id).where(Assignment.worker_id == worker_id, Assignment.ended_at.is_(None)).limit(1)
        )
        if open_assignment is not None:
            raise ApiError(
                409,
                "worker_has_open_assignment",
                f"Worker {worker_id} has open assignment {open_assignment}; reassign or finish it first",
            )

        result = session.execute(
            update(Worker)
            .where(Worker.id == worker_id, Worker.version == worker.version)
            .values(is_active=False, status=WorkerStatus.offline, version=Worker.version + 1, updated_at=utcnow())
            .execution_options(synchronize_session=False)
        )
        if result.rowcount != 1:
            raise _version_conflict(worker_id, worker.version)

        session.add(Event(event_type="worker_deactivated", worker_id=worker_id, payload={"name": worker.name}))
        session.commit()
    except Exception:
        session.rollback()
        raise
