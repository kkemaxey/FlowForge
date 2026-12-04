from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, model_validator

from app.core import examples as ex
from app.core.schemas import Id, UtcDatetime
from app.modules.workforce.models import Worker, WorkerKind, WorkerStatus

Name = Annotated[str, Field(min_length=1, max_length=64)]
Coordinate = Annotated[int, Field(ge=0)]
Speed = Annotated[float, Field(gt=0, le=99.99)]


class WorkerCreate(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True,
        json_schema_extra={"examples": [{"name": "Robo-6", "kind": "robot", "x": 9, "y": 5, "speed": 1.5}]},
    )

    name: Name
    kind: WorkerKind
    x: Coordinate
    y: Coordinate
    speed: Speed = 1.0


class WorkerUpdate(BaseModel):
    model_config = ConfigDict(
        extra="forbid", str_strip_whitespace=True,
        json_schema_extra={"examples": [{"expected_version": 3, "name": "Robo-2", "x": 6, "y": 9, "speed": 1.5}]},
    )

    expected_version: Annotated[int, Field(ge=0)]
    name: Name | None = None
    kind: WorkerKind | None = None
    x: Coordinate | None = None
    y: Coordinate | None = None
    speed: Speed | None = None

    @model_validator(mode="after")
    def no_explicit_nulls(self) -> Self:
        for field in self.model_fields_set:
            if getattr(self, field) is None:
                raise ValueError(f"{field} cannot be null")
        return self


class WorkerOut(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "worker_id": ex.WORKER_ID,
                    "name": "Robo-2",
                    "kind": "robot",
                    "status": "idle",
                    "x": 6,
                    "y": 9,
                    "speed": 1.5,
                    "is_active": True,
                    "version": 4,
                    "created_at": "2026-11-03T15:00:00.000Z",
                    "updated_at": "2026-12-01T19:05:40.000Z",
                }
            ]
        }
    )

    worker_id: Id
    name: str
    kind: WorkerKind
    status: WorkerStatus
    x: int
    y: int
    speed: float
    is_active: bool
    version: int
    created_at: UtcDatetime
    updated_at: UtcDatetime

    @classmethod
    def of(cls, worker: Worker) -> "WorkerOut":
        return cls(
            worker_id=worker.id,
            name=worker.name,
            kind=worker.kind,
            status=worker.status,
            x=worker.x,
            y=worker.y,
            speed=worker.speed,
            is_active=worker.is_active,
            version=worker.version,
            created_at=worker.created_at,
            updated_at=worker.updated_at,
        )


class WorkerListOut(BaseModel):
    items: list[WorkerOut]
    count: int
