import pytest
from sqlalchemy import select, update

from app.core.database import SessionLocal
from app.modules.generator.service import Generator, OrderStream
from app.modules.orders.models import Order
from app.modules.orders.schemas import OrderCreate, OrderLineIn
from app.modules.simulation.models import SimRun
from app.modules.warehouse.models import Inventory, Location, LocationKind, Sku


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


def order(ref, *lines, run_id=None):
    return OrderCreate(
        external_ref=ref, run_id=run_id, lines=[OrderLineIn(sku_code=code, qty=qty) for code, qty in lines]
    )


def orders_in_db(db, run_id=None):
    db.rollback()
    query = select(Order)
    if run_id is not None:
        query = query.where(Order.run_id == run_id)
    return db.scalars(query).all()


CODES = [f"SKU-{i:04d}" for i in range(1, 21)]


def take(stream, n):
    return [(stream.next_gap(), [(l.sku_code, l.qty) for l in stream.next_lines()]) for _ in range(n)]


def test_same_seed_gives_same_stream():
    assert take(OrderStream(480, 6, CODES), 50) == take(OrderStream(480, 6, list(reversed(CODES))), 50)


def test_different_seeds_give_different_streams():
    assert take(OrderStream(1, 6, CODES), 20) != take(OrderStream(2, 6, CODES), 20)


def test_orders_have_one_to_three_different_shoes_of_one_to_three_pairs():
    for _, lines in take(OrderStream(7, 6, CODES), 300):
        codes = [code for code, _ in lines]
        assert 1 <= len(codes) <= 3
        assert len(set(codes)) == len(codes)
        assert all(code in CODES for code in codes)
        assert all(1 <= qty <= 3 for _, qty in lines)


def test_gaps_average_the_order_rate():
    gaps = [gap for gap, _ in take(OrderStream(3, 6, CODES), 2000)]
    assert 9 < sum(gaps) / len(gaps) < 11


def test_accepted_order_is_counted(db, shoes):
    gen = Generator()

    gen.place_order(order("G-1", ("SKU-A", 2)))

    assert (gen.created, gen.rejected, gen.out_of_stock) == (1, 0, {})
    assert len(orders_in_db(db)) == 1


def test_empty_shoe_is_rejected_and_listed(db, shoes):
    gen = Generator()

    gen.place_order(order("G-1", ("SKU-A", 1), ("SKU-NONE", 1)))

    assert (gen.created, gen.rejected) == (0, 1)
    assert gen.out_of_stock == {"SKU-NONE": 1}
    assert orders_in_db(db) == []


def test_listed_shoe_counts_every_order_it_costs(db, shoes):
    gen = Generator()

    for n in range(3):
        gen.place_order(order(f"G-{n}", ("SKU-NONE", 1)))

    assert gen.out_of_stock == {"SKU-NONE": 3}


def test_low_shoe_still_sells_smaller_orders(db, shoes):
    gen = Generator()

    gen.place_order(order("G-1", ("SKU-LOW", 3)))
    assert (gen.rejected, gen.out_of_stock) == (1, {})

    gen.place_order(order("G-2", ("SKU-LOW", 1)))
    gen.place_order(order("G-3", ("SKU-LOW", 1)))
    assert gen.created == 2

    gen.place_order(order("G-4", ("SKU-LOW", 1)))
    assert gen.out_of_stock == {"SKU-LOW": 1}


def test_restocked_shoe_drops_off_the_list_and_sells_again(db, shoes):
    gen = Generator()
    gen.place_order(order("G-1", ("SKU-NONE", 1)))
    gen.refresh_out_of_stock()
    assert gen.out_of_stock == {"SKU-NONE": 1}

    with SessionLocal() as s:
        s.execute(update(Inventory).where(Inventory.location_id == shoes["SKU-NONE"]).values(qty_on_hand=10))
        s.commit()
    gen.refresh_out_of_stock()

    assert gen.out_of_stock == {}
    gen.place_order(order("G-2", ("SKU-NONE", 1)))
    assert gen.created == 1


def test_refresh_handles_bins_with_more_reserved_than_on_hand(db, shoes):
    gen = Generator()
    gen.place_order(order("G-1", ("SKU-NONE", 1)))
    with SessionLocal() as s:
        s.execute(
            update(Inventory).where(Inventory.location_id == shoes["SKU-NONE"]).values(qty_on_hand=1, qty_reserved=3)
        )
        s.commit()

    gen.refresh_out_of_stock()

    assert gen.out_of_stock == {"SKU-NONE": 1}
