from sqlalchemy import Select, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.core.database import new_id, utcnow
from app.core.errors import ApiError
from app.modules.events.models import Event
from app.modules.orders.models import Order, OrderLine, OrderStatus
from app.modules.orders.schemas import OrderCreate, OrderLineOut, OrderListOut, OrderOut, OrderTaskOut
from app.modules.simulation.models import SimRun
from app.modules.tasks.models import Task, TaskStatus
from app.modules.warehouse.models import Inventory, Sku
from app.modules.warehouse.schemas import LocationOut

EXPEDITE_PRIORITY = 110


class InsufficientStock(ApiError):
    def __init__(self, sku_code: str, requested: int, available: int) -> None:
        super().__init__(
            409,
            "insufficient_stock",
            f"{sku_code}: {requested} requested but only {available} unreserved across all bins",
        )
        self.sku_code = sku_code
        self.available = available


def create_order(session: Session, payload: OrderCreate) -> Order:
    try:
        order = _intake(session, payload)
        session.commit()
    except IntegrityError:
        session.rollback()
        existing = session.scalar(select(Order).where(Order.external_ref == payload.external_ref))
        if existing is None:
            raise
        existing.replayed = True
        return existing
    except Exception:
        session.rollback()
        raise
    return order


def get_order(session: Session, order_id: str) -> Order:
    order = session.get(Order, order_id)
    if order is None:
        raise ApiError(404, "order_not_found", f"Order {order_id} not found")
    return order


def expedite_order(session: Session, order_id: str) -> Order:
    try:
        order = get_order(session, order_id)
        if order.expedited or order.status is OrderStatus.complete:
            return order

        marked = session.execute(
            update(Order)
            .where(Order.id == order.id, Order.version == order.version, Order.status == OrderStatus.open)
            .values(expedited=True, priority=EXPEDITE_PRIORITY, version=Order.version + 1)
            .execution_options(synchronize_session=False)
        )
        if marked.rowcount != 1:
            raise ApiError(409, "version_conflict", f"Order {order_id} changed while expediting; reload and retry")

        raised = session.execute(
            update(Task)
            .where(Task.order_id == order.id, Task.status != TaskStatus.picked)
            .values(priority=EXPEDITE_PRIORITY, updated_at=utcnow())
            .execution_options(synchronize_session=False)
        )
        session.add(
            Event(
                event_type="order_expedited",
                run_id=order.run_id,
                order_id=order.id,
                payload={"priority": EXPEDITE_PRIORITY, "tasks_raised": raised.rowcount},
            )
        )
        session.commit()
    except Exception:
        session.rollback()
        raise
    session.refresh(order)
    return order


def list_orders(session: Session, limit: int) -> OrderListOut:
    query = select(Order).order_by(Order.created_at.desc(), Order.id.desc()).limit(limit)
    items = [_order_out(order) for order in session.scalars(_with_details(query))]
    return OrderListOut(items=items, count=len(items))


def order_out(session: Session, order: Order) -> OrderOut:
    return get_order_out(session, order.id)


def get_order_out(session: Session, order_id: str) -> OrderOut:
    order = session.scalars(_with_details(select(Order).where(Order.id == order_id))).one_or_none()
    if order is None:
        raise ApiError(404, "order_not_found", f"Order {order_id} not found")
    return _order_out(order)


def _with_details(query: Select) -> Select:
    return query.options(
        selectinload(Order.lines).selectinload(OrderLine.sku),
        selectinload(Order.lines).selectinload(OrderLine.tasks).selectinload(Task.location),
    ).execution_options(populate_existing=True)


def _order_out(order: Order) -> OrderOut:
    return OrderOut(
        order_id=order.id,
        external_ref=order.external_ref,
        run_id=order.run_id,
        status=order.status,
        priority=order.priority,
        expedited=order.expedited,
        due_at=order.due_at,
        created_at=order.created_at,
        completed_at=order.completed_at,
        lines=[
            OrderLineOut(
                order_line_id=line.id,
                sku_code=line.sku.code,
                qty_ordered=line.qty_ordered,
                tasks=[
                    OrderTaskOut(
                        task_id=task.id,
                        qty=task.qty,
                        status=task.status,
                        version=task.version,
                        location=LocationOut.of(task.location),
                    )
                    for task in line.tasks
                ],
            )
            for line in order.lines
        ],
    )


def _intake(session: Session, payload: OrderCreate) -> Order:
    if payload.run_id is not None and session.get(SimRun, payload.run_id) is None:
        raise ApiError(404, "unknown_run", f"run_id {payload.run_id} does not exist")

    codes = {line.sku_code for line in payload.lines}
    skus = {sku.code: sku for sku in session.scalars(select(Sku).where(Sku.code.in_(codes)))}
    missing = sorted(codes - skus.keys())
    if missing:
        raise ApiError(404, "unknown_sku", f"Unknown sku_code: {', '.join(missing)}")

    order = Order(
        external_ref=payload.external_ref,
        run_id=payload.run_id,
        priority=payload.priority,
        due_at=payload.due_at,
    )
    session.add(order)
    session.flush()
    session.add(
        Event(
            event_type="order_received",
            run_id=order.run_id,
            order_id=order.id,
            payload={"external_ref": order.external_ref, "lines": len(payload.lines)},
        )
    )

    stock = _lock_inventory(session, [sku.id for sku in skus.values()])
    for line_no, line_in in enumerate(payload.lines, start=1):
        sku = skus[line_in.sku_code]
        line = OrderLine(id=new_id(), order_id=order.id, line_no=line_no, sku_id=sku.id, qty_ordered=line_in.qty)
        session.add(line)

        for bin_, qty in _allocate(stock[sku.id], sku, line_in.qty):
            bin_.qty_reserved += qty
            task = Task(
                id=new_id(),
                order_id=order.id,
                order_line_id=line.id,
                sku_id=sku.id,
                location_id=bin_.location_id,
                qty=qty,
                priority=order.priority,
            )
            session.add(task)
            session.add(
                Event(
                    event_type="task_created",
                    run_id=order.run_id,
                    order_id=order.id,
                    task_id=task.id,
                    payload={"order_line_id": line.id, "location_id": bin_.location_id, "qty": qty},
                )
            )
    return order


def _lock_inventory(session: Session, sku_ids: list[str]) -> dict[str, list[Inventory]]:
    stock: dict[str, list[Inventory]] = {sku_id: [] for sku_id in sku_ids}
    rows = session.scalars(
        select(Inventory)
        .where(Inventory.sku_id.in_(sku_ids))
        .order_by(Inventory.sku_id, Inventory.location_id)
        .with_for_update()
    )
    for row in rows:
        stock[row.sku_id].append(row)
    return stock


def _allocate(rows: list[Inventory], sku: Sku, qty: int) -> list[tuple[Inventory, int]]:
    bins = sorted(
        (row for row in rows if row.qty_on_hand > row.qty_reserved),
        key=lambda row: (row.qty_reserved - row.qty_on_hand, row.location_id),
    )
    available = sum(row.qty_on_hand - row.qty_reserved for row in bins)
    if available < qty:
        raise InsufficientStock(sku.code, qty, available)

    picks = []
    remaining = qty
    for row in bins:
        take = min(row.qty_on_hand - row.qty_reserved, remaining)
        picks.append((row, take))
        remaining -= take
        if remaining == 0:
            break
    return picks
