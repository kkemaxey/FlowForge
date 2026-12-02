from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.schemas import Id
from app.core.database import get_db
from app.modules.auth.service import require_supervisor
from app.modules.simulation import service
from app.modules.simulation.schemas import (
    ActiveAssignmentListOut,
    ExceptionCreate,
    ExceptionListOut,
    ExceptionOut,
    PickCreate,
    PickOut,
    WorkerRecoveredOut,
)

router = APIRouter(prefix="/api/v1", tags=["simulation"])


@router.post("/tasks/{task_id}/pick", response_model=PickOut, dependencies=[Depends(require_supervisor)])
def pick_task(task_id: Id, payload: PickCreate, db: Session = Depends(get_db)) -> PickOut:
    return service.pick_task(db, task_id, payload.assignment_id)


@router.post(
    "/tasks/{task_id}/exceptions",
    response_model=ExceptionOut,
    status_code=201,
    dependencies=[Depends(require_supervisor)],
)
def create_exception(task_id: Id, payload: ExceptionCreate, db: Session = Depends(get_db)) -> ExceptionOut:
    return service.open_exception(db, task_id, payload)


@router.get("/exceptions", response_model=ExceptionListOut)
def list_exceptions(
    only_open: bool | None = Query(
        default=None, alias="open", description="true: unresolved only; false: resolved only; omit: all"
    ),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
) -> ExceptionListOut:
    return service.list_exceptions(db, only_open, limit)


@router.get("/simulation/assignments/active", response_model=ActiveAssignmentListOut)
def list_active_assignments(db: Session = Depends(get_db)) -> ActiveAssignmentListOut:
    return service.active_assignments(db)


@router.post(
    "/simulation/workers/{worker_id}/recover",
    response_model=WorkerRecoveredOut,
    dependencies=[Depends(require_supervisor)],
)
def recover_worker(worker_id: Id, db: Session = Depends(get_db)) -> WorkerRecoveredOut:
    return service.recover_worker(db, worker_id)
