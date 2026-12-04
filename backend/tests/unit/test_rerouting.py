from sqlalchemy import select

from app.modules.simulation.service import _release_and_reroute
from app.modules.tasks.models import Task
from app.modules.warehouse.models import Inventory, Location, LocationKind, Sku


def setup(db, floor, task_at, task_qty, bins):
    task = floor.task(*task_at)
    task.qty = task_qty
    sku_id = db.scalar(select(Sku.id).where(Sku.code == "SKU-T"))
    ids = {task_at: task.location_id}
    db.add(Inventory(location_id=task.location_id, sku_id=sku_id, qty_on_hand=task_qty, qty_reserved=task_qty))
    for (x, y), (on_hand, reserved) in bins.items():
        location = Location(x=x, y=y, kind=LocationKind.storage)
        db.add(location)
        db.flush()
        db.add(Inventory(location_id=location.id, sku_id=sku_id, qty_on_hand=on_hand, qty_reserved=reserved))
        ids[(x, y)] = location.id
    db.commit()
    return db.get(Task, task.id), ids


def stock(db, location_id):
    row = db.scalar(select(Inventory).where(Inventory.location_id == location_id))
    return row.qty_on_hand, row.qty_reserved


def test_goes_to_the_nearest_bin_that_covers_the_whole_task(db, floor):
    task, ids = setup(db, floor, (1, 1), 2, {(2, 1): (5, 0), (8, 8): (9, 0)})

    assert _release_and_reroute(db, task, qty_found=None) == ids[(2, 1)]
    assert stock(db, ids[(2, 1)]) == (5, 2)


def test_a_nearer_bin_without_enough_free_stock_is_skipped(db, floor):
    task, ids = setup(db, floor, (1, 1), 2, {(1, 2): (3, 2), (4, 4): (3, 0)})

    assert _release_and_reroute(db, task, qty_found=None) == ids[(4, 4)]


def test_releases_the_reservation_on_the_failed_bin(db, floor):
    task, ids = setup(db, floor, (1, 1), 2, {(2, 2): (5, 0)})

    _release_and_reroute(db, task, qty_found=None)

    assert stock(db, ids[(1, 1)]) == (2, 0)


def test_a_stockout_corrects_the_bins_count(db, floor):
    task, ids = setup(db, floor, (1, 1), 2, {(2, 2): (5, 0)})

    _release_and_reroute(db, task, qty_found=0)

    assert stock(db, ids[(1, 1)]) == (0, 0)


def test_no_bin_can_cover_it_returns_none_and_reserves_nothing(db, floor):
    task, ids = setup(db, floor, (1, 1), 4, {(2, 2): (3, 0), (3, 3): (5, 2)})

    assert _release_and_reroute(db, task, qty_found=None) is None
    assert stock(db, ids[(2, 2)]) == (3, 0)
    assert stock(db, ids[(3, 3)]) == (5, 2)


def test_equal_distance_is_broken_by_location_id(db, floor):
    task, ids = setup(db, floor, (5, 5), 1, {(5, 6): (2, 0), (6, 5): (2, 0)})

    assert _release_and_reroute(db, task, qty_found=None) == min(ids[(5, 6)], ids[(6, 5)])
