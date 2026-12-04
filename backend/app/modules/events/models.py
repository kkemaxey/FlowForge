from datetime import datetime

from sqlalchemy import JSON, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base, IdType, new_id, Timestamp3, utcnow


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        Index("events_occurred_at_index", "occurred_at"),
        Index("events_event_type_occurred_at_index", "event_type", "occurred_at"),
    )

    id: Mapped[str] = mapped_column(IdType, primary_key=True, default=new_id)
    event_type: Mapped[str] = mapped_column(String(48))
    occurred_at: Mapped[datetime] = mapped_column(Timestamp3, default=utcnow)
    run_id: Mapped[str | None] = mapped_column(IdType)
    order_id: Mapped[str | None] = mapped_column(IdType)
    task_id: Mapped[str | None] = mapped_column(IdType)
    worker_id: Mapped[str | None] = mapped_column(IdType)
    assignment_id: Mapped[str | None] = mapped_column(IdType)
    payload: Mapped[dict | None] = mapped_column(JSON)
