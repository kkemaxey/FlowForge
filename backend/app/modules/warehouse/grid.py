from collections import deque
from collections.abc import Iterable
from dataclasses import dataclass
from functools import lru_cache

Cell = tuple[int, int]

STEPS = ((1, 0), (-1, 0), (0, 1), (0, -1))


@dataclass(frozen=True)
class Grid:
    width: int
    height: int
    racks: frozenset[Cell]

    def inside(self, cell: Cell) -> bool:
        return 0 <= cell[0] < self.width and 0 <= cell[1] < self.height

    def is_open(self, cell: Cell) -> bool:
        return self.inside(cell) and cell not in self.racks

    def cells(self) -> list[Cell]:
        return [(x, y) for x in range(self.width) for y in range(self.height)]


def grid_from_locations(locations: Iterable[tuple[int, int, str]], width: int, height: int) -> Grid:
    return Grid(width, height, frozenset((x, y) for x, y, kind in locations if kind == "storage"))


def bfs(grid: Grid, start: Cell) -> dict[Cell, int]:
    if not grid.inside(start):
        return {}
    steps = {start: 0}
    queue = deque([start])
    while queue:
        cell = queue.popleft()
        if cell != start and not grid.is_open(cell):
            continue
        for dx, dy in STEPS:
            nxt = (cell[0] + dx, cell[1] + dy)
            if nxt in steps or not grid.inside(nxt):
                continue
            if not grid.is_open(cell) and not grid.is_open(nxt):
                continue
            steps[nxt] = steps[cell] + 1
            queue.append(nxt)
    return steps


class DistanceTable:
    def __init__(self, grid: Grid) -> None:
        self.grid = grid
        self._from = {cell: bfs(grid, cell) for cell in grid.cells()}

    def distance(self, a: Cell, b: Cell) -> int:
        steps = self._from.get(a, {}).get(b)
        return steps if steps is not None else manhattan(a, b)


def manhattan(a: Cell, b: Cell) -> int:
    return abs(a[0] - b[0]) + abs(a[1] - b[1])


@lru_cache(maxsize=8)
def distance_table(grid: Grid) -> DistanceTable:
    return DistanceTable(grid)
