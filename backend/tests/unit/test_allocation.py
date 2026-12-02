import pytest

from app.modules.orders.service import InsufficientStock, _allocate
from app.modules.warehouse.models import Inventory, Sku

SKU = Sku(id="sku-1", code="SKU-0001", name="Test shoe")


def bins(*stock):
    return [Inventory(location_id=loc, sku_id=SKU.id, qty_on_hand=on_hand, qty_reserved=reserved) for loc, on_hand, reserved in stock]


def taken(picks):
    return [(row.location_id, qty) for row, qty in picks]


def test_one_bin_that_covers_the_line_is_enough():
    assert taken(_allocate(bins(("a", 3, 0), ("b", 8, 0)), SKU, 5)) == [("b", 5)]


def test_largest_bin_first_when_one_bin_cannot_cover_it():
    assert taken(_allocate(bins(("a", 2, 0), ("b", 4, 0), ("c", 3, 0)), SKU, 6)) == [("b", 4), ("c", 2)]


def test_equal_stock_is_broken_by_location_id():
    assert taken(_allocate(bins(("b", 4, 0), ("a", 4, 0)), SKU, 2)) == [("a", 2)]


def test_existing_reservations_count_against_a_bin():
    assert taken(_allocate(bins(("a", 5, 0), ("b", 8, 6)), SKU, 4)) == [("a", 4)]


def test_bins_with_nothing_free_are_skipped():
    assert taken(_allocate(bins(("a", 2, 2), ("b", 3, 0), ("c", 1, 4)), SKU, 3)) == [("b", 3)]


def test_not_enough_stock_raises_with_what_is_available():
    with pytest.raises(InsufficientStock) as raised:
        _allocate(bins(("a", 2, 0), ("b", 3, 1)), SKU, 5)

    assert raised.value.status_code == 409
    assert raised.value.code == "insufficient_stock"
    assert raised.value.available == 4
    assert raised.value.sku_code == "SKU-0001"


def test_no_inventory_rows_at_all_raises():
    with pytest.raises(InsufficientStock) as raised:
        _allocate([], SKU, 1)

    assert raised.value.available == 0


def test_exact_stock_is_enough():
    assert taken(_allocate(bins(("a", 2, 0), ("b", 3, 0)), SKU, 5)) == [("b", 3), ("a", 2)]


def test_a_second_line_sees_the_first_lines_reservation():
    rows = bins(("a", 5, 0), ("b", 3, 0))
    for row, qty in _allocate(rows, SKU, 4):
        row.qty_reserved += qty

    assert taken(_allocate(rows, SKU, 3)) == [("b", 3)]


def test_allocate_does_not_change_the_rows_itself():
    rows = bins(("a", 5, 0))
    _allocate(rows, SKU, 2)

    assert rows[0].qty_reserved == 0
