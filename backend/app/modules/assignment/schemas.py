from pydantic import BaseModel, ConfigDict, Field

from app.core import examples as ex
from app.core.schemas import Id, UtcDatetime
from app.modules.assignment.models import AssignmentOutcome, AssignmentSource
from app.modules.tasks.models import TaskStatus


class RunRequest(BaseModel):
    model_config = ConfigDict(json_schema_extra={"examples": [{"algorithm": "greedy_v1"}]})

    algorithm: str = "greedy_v1"
    run_id: Id | None = None


class AssignmentOut(BaseModel):
    assignment_id: Id
    task_id: Id
    worker_id: Id
    source: AssignmentSource
    score: float
    assigned_at: UtcDatetime


class RunResult(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "algorithm": "greedy_v1",
                    "assignments": [
                        {
                            "assignment_id": ex.ASSIGNMENT_ID,
                            "task_id": ex.TASK_ID,
                            "worker_id": ex.WORKER_ID,
                            "source": "scheduler",
                            "score": 3.0,
                            "assigned_at": "2026-12-01T19:02:13.000Z",
                        }
                    ],
                    "conflicts": 0,
                }
            ]
        }
    )

    algorithm: str
    assignments: list[AssignmentOut]
    conflicts: int


class ReassignRequest(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={"examples": [{"worker_id": ex.WORKER_ID, "expected_version": 1, "reason": "Closer to bin"}]}
    )

    worker_id: Id
    expected_version: int = Field(ge=0)
    reason: str | None = Field(default=None, max_length=255)


class NewAssignmentOut(BaseModel):
    assignment_id: Id
    worker_id: Id
    source: AssignmentSource
    assigned_at: UtcDatetime


class PreviousAssignmentOut(BaseModel):
    assignment_id: Id
    worker_id: Id
    outcome: AssignmentOutcome
    ended_at: UtcDatetime


class ReassignResult(BaseModel):
    model_config = ConfigDict(
        json_schema_extra={
            "examples": [
                {
                    "task_id": ex.TASK_ID_2,
                    "status": "assigned",
                    "version": 2,
                    "assignment": {
                        "assignment_id": ex.ASSIGNMENT_ID_2,
                        "worker_id": ex.WORKER_ID,
                        "source": "supervisor",
                        "assigned_at": "2026-12-01T19:05:12.000Z",
                    },
                    "previous_assignment": {
                        "assignment_id": ex.ASSIGNMENT_ID,
                        "worker_id": ex.WORKER_ID_2,
                        "outcome": "reassigned",
                        "ended_at": "2026-12-01T19:05:12.000Z",
                    },
                }
            ]
        }
    )

    task_id: Id
    status: TaskStatus
    version: int
    assignment: NewAssignmentOut
    previous_assignment: PreviousAssignmentOut | None
