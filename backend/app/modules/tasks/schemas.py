from pydantic import BaseModel

from app.core.schemas import Id, UtcDatetime
from app.modules.assignment.models import AssignmentSource
from app.modules.tasks.models import TaskStatus
from app.modules.warehouse.schemas import LocationOut


class CurrentAssignmentOut(BaseModel):
    assignment_id: Id
    worker_id: Id
    source: AssignmentSource
    assigned_at: UtcDatetime


class TaskOut(BaseModel):
    task_id: Id
    order_id: Id
    order_line_id: Id
    sku_code: str
    qty: int
    location: LocationOut
    status: TaskStatus
    priority: int
    version: int
    created_at: UtcDatetime
    current_assignment: CurrentAssignmentOut | None


class TaskListOut(BaseModel):
    items: list[TaskOut]
    count: int
