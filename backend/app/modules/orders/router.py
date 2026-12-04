from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.orm import Session

from app.core.schemas import Id
from app.core.database import get_db
from app.modules.auth.service import require_supervisor
from app.modules.orders import service
from app.modules.orders.models import OrderStatus
from app.modules.orders.schemas import OrderCreate, OrderListOut, OrderOut

router = APIRouter(prefix="/api/v1/orders", tags=["orders"])


@router.get("", response_model=OrderListOut)
def list_orders(
    limit: int = Query(default=50, ge=1, le=500),
    db: Session = Depends(get_db),
) -> OrderListOut:
    return service.list_orders(db, limit)


@router.post(
    "",
    response_model=OrderOut,
    status_code=status.HTTP_201_CREATED,
    responses={200: {"description": "Replay: external_ref already exists; the existing order is returned"}},
    dependencies=[Depends(require_supervisor)],
)
def create_order(payload: OrderCreate, response: Response, db: Session = Depends(get_db)) -> OrderOut:
    order = service.create_order(db, payload)
    if order.replayed:
        response.status_code = status.HTTP_200_OK
    return service.order_out(db, order)


@router.get("/{order_id}", response_model=OrderOut)
def get_order(order_id: Id, db: Session = Depends(get_db)) -> OrderOut:
    return service.get_order_out(db, order_id)


@router.post(
    "/{order_id}/expedite",
    response_model=OrderOut,
    responses={208: {"description": "Already complete: nothing to expedite; the order is returned unchanged"}},
    dependencies=[Depends(require_supervisor)],
)
def expedite_order(order_id: Id, response: Response, db: Session = Depends(get_db)) -> OrderOut:
    order = service.expedite_order(db, order_id)
    if order.status is OrderStatus.complete:
        response.status_code = status.HTTP_208_ALREADY_REPORTED
    return service.order_out(db, order)
