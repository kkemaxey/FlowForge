from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core import examples as ex
from app.core.schemas import Id, UtcDatetime
from app.modules.orders.models import OrderStatus
from app.modules.simulation.models import ExceptionType
from app.modules.tasks.models import TaskStatus
from app.modules.workforce.models import WorkerStatus


class PickCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"assignment_id": ex.ASSIGNMENT_ID}]},
    )

    assignment_id: Id


class PickOut(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "task_id": ex.TASK_ID,
                    "status": "picked",
                    "version": 3,
                    "assignment_id": ex.ASSIGNMENT_ID,
                    "worker_id": ex.WORKER_ID,
                    "order_id": ex.ORDER_ID,
                    "order_status": "open",
                    "picked_at": "2026-12-01T19:03:40.000Z",
                }
            ]
        }
    )

    task_id: Id
    status: TaskStatus
    version: int
    assignment_id: Id
    worker_id: Id
    order_id: Id
    order_status: OrderStatus
    picked_at: UtcDatetime


class ExceptionCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"examples": [{"type": "stockout", "assignment_id": ex.ASSIGNMENT_ID, "qty_found": 1}]},
    )

    type: ExceptionType
    assignment_id: Id
    qty_found: int | None = Field(default=None, ge=0)

    @model_validator(mode="after")
    def stockout_needs_qty_found(self) -> "ExceptionCreate":
        if self.type is ExceptionType.stockout and self.qty_found is None:
            raise ValueError("qty_found is required for a stockout")
        return self


class ExceptionOut(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "exception_id": ex.EXCEPTION_ID,
                    "type": "stockout",
                    "task_id": ex.TASK_ID,
                    "opened_at": "2026-12-01T19:04:02.000Z",
                    "task_status": "open",
                    "rerouted_to_location_id": ex.LOCATION_ID_2,
                }
            ]
        }
    )

    exception_id: Id
    type: ExceptionType
    task_id: Id
    opened_at: UtcDatetime
    task_status: TaskStatus
    rerouted_to_location_id: Id | None


class ExceptionListItem(BaseModel):
    exception_id: Id
    type: ExceptionType
    task_id: Id
    order_id: Id
    assignment_id: Id | None
    qty_found: int | None
    from_location_id: Id
    rerouted_to_location_id: Id | None
    task_status: TaskStatus
    opened_at: UtcDatetime
    resolved_at: UtcDatetime | None


class ExceptionListOut(BaseModel):
    items: list[ExceptionListItem]
    count: int


class WorkerRecoveredOut(BaseModel):
    worker_id: Id
    status: WorkerStatus


class ActiveAssignmentOut(BaseModel):
    assignment_id: Id
    task_id: Id
    order_id: Id
    worker_id: Id
    worker_x: int
    worker_y: int
    worker_speed: float
    location_id: Id
    location_x: int
    location_y: int
    sku_code: str
    qty: int
    bin_on_hand: int
    assigned_at: UtcDatetime


class ActiveAssignmentListOut(BaseModel):
    items: list[ActiveAssignmentOut]
    count: int
