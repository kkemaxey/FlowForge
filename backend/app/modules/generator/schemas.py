from pydantic import BaseModel, ConfigDict, Field

from app.core.schemas import Id, UtcDatetime


class StartRequest(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{"order_rate": 30, "seed": 480}]})

    order_rate: float = Field(default=6.0, gt=0, le=600, description="Average orders per minute")
    seed: int | None = Field(default=None, ge=0, le=2**31 - 1, description="Omit for a random (recorded) seed")


class OutOfStockOut(BaseModel):
    sku_code: str
    rejected_orders: int


class GeneratorStatus(BaseModel):
    running: bool
    run_id: Id | None
    order_rate: float | None
    seed: int | None
    started_at: UtcDatetime | None
    created: int
    rejected: int
    errors: int
    out_of_stock: list[OutOfStockOut]
