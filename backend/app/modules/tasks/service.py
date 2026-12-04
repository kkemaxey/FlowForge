from sqlalchemy import and_, select, update
from sqlalchemy.orm import Session
from sqlalchemy.orm.attributes import set_committed_value

from app.core.database import utcnow
from app.core.errors import ApiError
from app.modules.assignment.models import Assignment
from app.modules.tasks.models import Task, TaskStatus
from app.modules.tasks.schemas import CurrentAssignmentOut, TaskListOut, TaskOut
from app.modules.warehouse.models import Location, Sku
from app.modules.warehouse.schemas import LocationOut

ALLOWED_TRANSITIONS: dict[TaskStatus, set[TaskStatus]] = {
    TaskStatus.open: {TaskStatus.assigned},
    TaskStatus.assigned: {TaskStatus.picked, TaskStatus.assigned, TaskStatus.open, TaskStatus.exception},
    TaskStatus.exception: {TaskStatus.open, TaskStatus.assigned},
    TaskStatus.picked: set(),
}


class TaskConflict(ApiError):
    def __init__(self, code: str, detail: str) -> None:
        super().__init__(409, code, detail)


def transition(
    session: Session,
    task: Task,
    from_status: TaskStatus,
    to_status: TaskStatus,
    expected_version: int | None = None,
) -> None:
    if to_status not in ALLOWED_TRANSITIONS[from_status]:
        raise TaskConflict(
            "invalid_transition", f"Task {task.id} cannot move from {from_status.value} to {to_status.value}"
        )

    version = task.version if expected_version is None else expected_version
    result = session.execute(
        update(Task)
        .where(Task.id == task.id, Task.status == from_status, Task.version == version)
        .values(status=to_status, version=Task.version + 1, updated_at=utcnow())
        .execution_options(synchronize_session=False)
    )
    if result.rowcount != 1:
        raise TaskConflict(
            "version_conflict",
            f"Task {task.id} is no longer {from_status.value} at version {version}; reload and retry",
        )

    set_committed_value(task, "status", to_status)
    set_committed_value(task, "version", version + 1)


def list_tasks(session: Session, status: TaskStatus | None, limit: int) -> TaskListOut:
    query = (
        select(Task, Sku.code, Location, Assignment)
        .join(Sku, Sku.id == Task.sku_id)
        .join(Location, Location.id == Task.location_id)
        .outerjoin(Assignment, and_(Assignment.task_id == Task.id, Assignment.ended_at.is_(None)))
        .order_by(Task.priority.desc(), Task.created_at, Task.id)
        .limit(limit)
    )
    if status is not None:
        query = query.where(Task.status == status)

    items = [
        TaskOut(
            task_id=task.id,
            order_id=task.order_id,
            order_line_id=task.order_line_id,
            sku_code=sku_code,
            qty=task.qty,
            location=LocationOut.of(location),
            status=task.status,
            priority=task.priority,
            version=task.version,
            created_at=task.created_at,
            current_assignment=(
                CurrentAssignmentOut(
                    assignment_id=assignment.id,
                    worker_id=assignment.worker_id,
                    source=assignment.source,
                    assigned_at=assignment.assigned_at,
                )
                if assignment is not None
                else None
            ),
        )
        for task, sku_code, location, assignment in session.execute(query)
    ]
    return TaskListOut(items=items, count=len(items))
