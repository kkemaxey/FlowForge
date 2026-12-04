from pydantic import BaseModel, ConfigDict

from app.core import examples as ex
from app.core.schemas import Id, UtcDatetime
from app.modules.simulation.models import ExceptionType


class ActiveException(BaseModel):
    task_id: Id
    order_id: Id
    location: str
    type: ExceptionType
    raised_at: UtcDatetime


class LiveMetrics(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "units_per_hour": 412,
                    "tasks_per_hour": 238,
                    "active_exception": {
                        "task_id": ex.TASK_ID_2,
                        "order_id": ex.ORDER_ID,
                        "location": "B2 (4,6)",
                        "type": "stockout",
                        "raised_at": "2026-12-01T19:04:02.000Z",
                    },
                    "as_of": "2026-12-01T19:06:00.000Z",
                }
            ]
        }
    )

    units_per_hour: int
    tasks_per_hour: int
    active_exception: ActiveException | None
    as_of: UtcDatetime


class ThroughputBucket(BaseModel):
    bucket_start: UtcDatetime
    units: int
    tasks: int
