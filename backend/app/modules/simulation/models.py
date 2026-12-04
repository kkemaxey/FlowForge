import enum
from datetime import datetime

from sqlalchemy import Enum, Float, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, IdType, new_id, Timestamp3, utcnow


class SimRun(Base):
    __tablename__ = "sim_runs"

    id: Mapped[str] = mapped_column(IdType, primary_key=True, default=new_id)
    algorithm: Mapped[str] = mapped_column(String(32))
    seed: Mapped[int] = mapped_column(Integer)
    order_rate: Mapped[float] = mapped_column(Float)
    started_at: Mapped[datetime] = mapped_column(Timestamp3, default=utcnow)
    ended_at: Mapped[datetime | None] = mapped_column(Timestamp3)


class ExceptionType(str, enum.Enum):
    stockout = "stockout"
    jam = "jam"
    worker_down = "worker_down"


class TaskException(Base):
    __tablename__ = "exceptions"
    __table_args__ = (Index("exceptions_resolved_at_index", "resolved_at"),)

    id: Mapped[str] = mapped_column(IdType, primary_key=True, default=new_id)
    task_id: Mapped[str] = mapped_column(IdType, ForeignKey("tasks.id"))
    assignment_id: Mapped[str | None] = mapped_column(IdType, ForeignKey("assignments.id"))
    run_id: Mapped[str | None] = mapped_column(IdType, ForeignKey("sim_runs.id"))
    type: Mapped[ExceptionType] = mapped_column(
        Enum(ExceptionType, name="exception_type", values_callable=lambda e: [m.value for m in e])
    )
    qty_found: Mapped[int | None] = mapped_column(Integer)
    from_location_id: Mapped[str] = mapped_column(IdType, ForeignKey("locations.id"))
    rerouted_to_location_id: Mapped[str | None] = mapped_column(IdType, ForeignKey("locations.id"))
    opened_at: Mapped[datetime] = mapped_column(Timestamp3, default=utcnow)
    resolved_at: Mapped[datetime | None] = mapped_column(Timestamp3)
