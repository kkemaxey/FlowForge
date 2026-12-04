import time
from datetime import timedelta

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select

from app.core.config import settings
from app.core.database import SessionLocal
from app.main import app
from app.modules.orders.models import Order
from app.modules.simulation.models import SimRun
from app.modules.warehouse.models import Inventory, Location, LocationKind, Sku

URL = "/api/v1/generator"


@pytest.fixture
def shoes(db):
    stock = {"SKU-A": 50, "SKU-B": 50, "SKU-C": 50, "SKU-LOW": 2, "SKU-NONE": 0}
    bins = {}
    for x, (code, qty) in enumerate(stock.items()):
        sku = Sku(code=code, name=code)
        location = Location(x=x, y=1, kind=LocationKind.storage)
        db.add_all([sku, location])
        db.flush()
        db.add(Inventory(location_id=location.id, sku_id=sku.id, qty_on_hand=qty))
        bins[code] = location.id
    run = SimRun(algorithm="greedy_v1", seed=1, order_rate=1.0)
    db.add(run)
    db.commit()
    bins["run_id"] = run.id
    return bins


@pytest.fixture
def live_client(db):
    with TestClient(app) as client:
        yield client


def orders_in_db(db, run_id=None):
    db.rollback()
    query = select(Order)
    if run_id is not None:
        query = query.where(Order.run_id == run_id)
    return db.scalars(query).all()


def test_off_until_started(live_client, shoes):
    status = live_client.get(URL).json()

    assert status["running"] is False
    time.sleep(0.3)
    assert orders_in_db(SessionLocal()) == []


def test_start_creates_a_sim_run_and_stop_ends_it(live_client, db, shoes):
    started = live_client.post(f"{URL}/start", json={"order_rate": 30, "seed": 480}).json()

    assert started["running"] is True
    assert (started["order_rate"], started["seed"]) == (30, 480)
    assert started["started_at"].endswith("Z")
    run = SessionLocal().get(SimRun, started["run_id"])
    assert (run.algorithm, run.seed, run.order_rate, run.ended_at) == (settings.assigner_algorithm, 480, 30, None)

    stopped = live_client.post(f"{URL}/stop").json()

    assert stopped["running"] is False
    assert stopped["run_id"] == started["run_id"]
    assert SessionLocal().get(SimRun, started["run_id"]).ended_at is not None


def test_second_start_is_409(live_client, shoes):
    live_client.post(f"{URL}/start", json={"order_rate": 1})

    response = live_client.post(f"{URL}/start", json={"order_rate": 1})

    assert response.status_code == 409
    assert response.json()["code"] == "generator_running"


def test_stop_when_idle_is_a_no_op(live_client, shoes):
    response = live_client.post(f"{URL}/stop")

    assert response.status_code == 200
    assert response.json()["running"] is False


def test_seed_is_chosen_and_recorded_when_omitted(live_client, shoes):
    started = live_client.post(f"{URL}/start").json()

    assert isinstance(started["seed"], int)
    assert started["order_rate"] == 6
    assert SessionLocal().get(SimRun, started["run_id"]).seed == started["seed"]


def test_no_skus_is_409(live_client, db):
    response = live_client.post(f"{URL}/start")

    assert response.status_code == 409
    assert response.json()["code"] == "no_skus"
    assert live_client.get(URL).json()["running"] is False


@pytest.mark.parametrize("body", [{"order_rate": 0}, {"order_rate": 601}, {"seed": -1}], ids=str)
def test_bad_start_body_is_422(live_client, shoes, body):
    response = live_client.post(f"{URL}/start", json=body)

    assert response.status_code == 422
    assert response.json()["code"] == "validation_error"


def test_streams_orders_into_intake_until_stopped(live_client, db, shoes):
    started = live_client.post(f"{URL}/start", json={"order_rate": 600, "seed": 1}).json()
    time.sleep(1.5)
    status = live_client.post(f"{URL}/stop").json()

    sent = status["created"] + status["rejected"]
    assert 4 <= sent <= 40
    assert status["errors"] == 0

    generated = orders_in_db(db, started["run_id"])
    assert len(generated) == status["created"]
    for o in generated:
        assert o.external_ref.startswith(f"GEN-{started['run_id']}-")
        assert o.priority == 0
        assert timedelta(minutes=29) < o.due_at - o.created_at <= timedelta(minutes=30)

    time.sleep(0.3)
    assert len(orders_in_db(db, started["run_id"])) == len(generated)


def test_status_lists_empty_shoes_during_a_run(live_client, shoes):
    live_client.post(f"{URL}/start", json={"order_rate": 600, "seed": 2})
    deadline = time.monotonic() + 5
    while time.monotonic() < deadline:
        listed = [s["sku_code"] for s in live_client.get(URL).json()["out_of_stock"]]
        if "SKU-NONE" in listed:
            break
        time.sleep(0.05)
    live_client.post(f"{URL}/stop")

    assert "SKU-NONE" in listed


def test_app_shutdown_stops_the_generator_and_ends_the_run(db, shoes):
    with TestClient(app) as client:
        run_id = client.post(f"{URL}/start", json={"order_rate": 1}).json()["run_id"]

    with SessionLocal() as s:
        assert s.get(SimRun, run_id).ended_at is not None
        assert s.scalar(select(func.count()).select_from(SimRun).where(SimRun.ended_at.is_(None))) == 1
