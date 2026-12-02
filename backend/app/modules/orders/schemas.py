from pydantic import BaseModel, ConfigDict, Field

from app.core import examples as ex
from app.core.schemas import Id, UtcDatetime
from app.modules.orders.models import OrderStatus
from app.modules.tasks.models import TaskStatus
from app.modules.warehouse.schemas import LocationOut


class OrderLineIn(BaseModel):
    sku_code: str = Field(min_length=1, max_length=32)
    qty: int = Field(ge=1)


class OrderCreate(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "external_ref": "ORD-1042",
                    "priority": 0,
                    "due_at": "2026-12-01T19:30:00.000Z",
                    "lines": [{"sku_code": "SKU-0001", "qty": 6}, {"sku_code": "SKU-0007", "qty": 1}],
                }
            ]
        }
    )

    external_ref: str = Field(min_length=1, max_length=64)
    run_id: Id | None = None
    priority: int = Field(default=0, ge=0, le=100)
    due_at: UtcDatetime | None = None
    lines: list[OrderLineIn] = Field(min_length=1)


class OrderTaskOut(BaseModel):
    task_id: Id
    qty: int
    status: TaskStatus
    version: int
    location: LocationOut


class OrderLineOut(BaseModel):
    order_line_id: Id
    sku_code: str
    qty_ordered: int
    tasks: list[OrderTaskOut]


class OrderOut(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "order_id": ex.ORDER_ID,
                    "external_ref": "ORD-1042",
                    "run_id": None,
                    "status": "open",
                    "priority": 0,
                    "expedited": False,
                    "due_at": "2026-12-01T19:30:00.000Z",
                    "created_at": "2026-12-01T19:02:11.204Z",
                    "completed_at": None,
                    "lines": [
                        {
                            "order_line_id": ex.LINE_ID,
                            "sku_code": "SKU-0001",
                            "qty_ordered": 6,
                            "tasks": [
                                {
                                    "task_id": ex.TASK_ID,
                                    "qty": 4,
                                    "status": "open",
                                    "version": 0,
                                    "location": {
                                        "location_id": ex.LOCATION_ID,
                                        "x": 1,
                                        "y": 3,
                                        "kind": "storage",
                                        "zone": "A",
                                        "aisle": "A1",
                                    },
                                },
                                {
                                    "task_id": ex.TASK_ID_2,
                                    "qty": 2,
                                    "status": "open",
                                    "version": 0,
                                    "location": {
                                        "location_id": ex.LOCATION_ID_2,
                                        "x": 4,
                                        "y": 6,
                                        "kind": "storage",
                                        "zone": "B",
                                        "aisle": "B2",
                                    },
                                },
                            ],
                        }
                    ],
                }
            ]
        }
    )

    order_id: Id
    external_ref: str
    run_id: Id | None
    status: OrderStatus
    priority: int
    expedited: bool
    due_at: UtcDatetime | None
    created_at: UtcDatetime
    completed_at: UtcDatetime | None
    lines: list[OrderLineOut]


class OrderListOut(BaseModel):
    items: list[OrderOut]
    count: int
