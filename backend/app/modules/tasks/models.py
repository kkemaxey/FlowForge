import enum
from datetime import datetime

from sqlalchemy import Enum, ForeignKey, Index, Integer
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base, IdType, new_id, Timestamp3, TinyInt, UnsignedInt, utcnow
from app.modules.warehouse.models import Location


class TaskStatus(str, enum.Enum):
    open = "open"
    assigned = "assigned"
    picked = "picked"
    exception = "exception"


class Task(Base):
    __tablename__ = "tasks"
    __table_args__ = (
        Index("tasks_location_id_status_index", "location_id", "status"),
        Index("tasks_order_id_status_index", "order_id", "status"),
        Index("tasks_status_priority_created_at_index", "status", "priority", "created_at"),
    )

    id: Mapped[str] = mapped_column(IdType, primary_key=True, default=new_id)
    order_id: Mapped[str] = mapped_column(IdType, ForeignKey("orders.id"))
    order_line_id: Mapped[str] = mapped_column(IdType, ForeignKey("order_lines.id"))
    sku_id: Mapped[str] = mapped_column(IdType, ForeignKey("skus.id"))
    location_id: Mapped[str] = mapped_column(IdType, ForeignKey("locations.id"))
    qty: Mapped[int] = mapped_column(UnsignedInt)
    status: Mapped[TaskStatus] = mapped_column(
        Enum(TaskStatus, name="task_status", values_callable=lambda e: [m.value for m in e]),
        default=TaskStatus.open,
    )
    priority: Mapped[int] = mapped_column(TinyInt, default=0, server_default="0")
    version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    created_at: Mapped[datetime] = mapped_column(Timestamp3, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(Timestamp3, default=utcnow, onupdate=utcnow)

    location: Mapped[Location] = relationship(viewonly=True)
