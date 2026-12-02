import itertools

from app.modules.warehouse.grid import Grid, distance_table, grid_from_locations, manhattan
from app.seed import build_locations

EMPTY = Grid(10, 10, frozenset())
SEEDED = grid_from_locations(((l.x, l.y, l.kind.value) for l in build_locations()), 10, 10)


def test_the_seeded_layout_is_what_the_design_doc_describes():
    assert SEEDED.racks == frozenset((x, y) for x in (1, 2, 4, 5, 7, 8) for y in range(1, 9))
    assert SEEDED.is_open((3, 0)) and SEEDED.is_open((6, 0))


def test_bfs_equals_manhattan_on_an_empty_floor():
    table = distance_table(EMPTY)
    for a, b in itertools.product(EMPTY.cells(), repeat=2):
        assert table.distance(a, b) == manhattan(a, b)


def test_bfs_is_never_shorter_than_manhattan_on_the_real_floor():
    table = distance_table(SEEDED)
    for a, b in itertools.product(SEEDED.cells(), repeat=2):
        assert table.distance(a, b) >= manhattan(a, b)


def test_design_doc_example_worker_at_3_4():
    table = distance_table(SEEDED)
    assert manhattan((3, 4), (1, 4)) == 2
    assert table.distance((3, 4), (1, 4)) == 12
    assert manhattan((3, 4), (2, 7)) == 4
    assert table.distance((3, 4), (2, 7)) == 4


def test_racks_cant_be_walked_through():
    table = distance_table(SEEDED)
    assert table.distance((0, 4), (3, 4)) == 4 + 3 + 4


def test_a_bin_is_reached_from_its_pick_face_in_one_step():
    table = distance_table(SEEDED)
    assert table.distance((0, 4), (1, 4)) == 1
    assert table.distance((3, 4), (2, 4)) == 1


def test_a_worker_standing_at_a_bin_leaves_through_its_pick_face():
    table = distance_table(SEEDED)
    assert table.distance((2, 4), (3, 4)) == 1
    assert table.distance((1, 4), (2, 4)) == 1 + 11 + 1


def test_distance_is_symmetric():
    table = distance_table(SEEDED)
    for a, b in [((3, 4), (1, 4)), ((0, 9), (8, 2)), ((2, 4), (7, 7))]:
        assert table.distance(a, b) == table.distance(b, a)


def test_off_the_floor_falls_back_to_manhattan():
    assert distance_table(SEEDED).distance((3, 4), (12, 4)) == 9


def test_only_storage_locations_are_racks():
    grid = grid_from_locations([(1, 1, "storage"), (3, 0, "pick_station"), (5, 5, "dock")], 10, 10)
    assert grid.racks == frozenset({(1, 1)})


def test_the_table_is_built_once_per_layout():
    same_layout = Grid(10, 10, SEEDED.racks)
    assert distance_table(same_layout) is distance_table(SEEDED)
