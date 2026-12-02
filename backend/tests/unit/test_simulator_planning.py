import pytest

from app.modules.simulation.simulator import Simulator, SimulatorConfig

ODDS = {"p_stockout": 0.1, "p_jam": 0.2, "p_worker_down": 0.3}


class FixedRoll:
    def __init__(self, value):
        self.value = value

    def random(self):
        return self.value


def simulator(roll=0.99, **config):
    sim = Simulator(client=None, config=SimulatorConfig(**{**ODDS, **config}))
    sim.rng = FixedRoll(roll)
    return sim


def assignment(wx=0, wy=0, lx=0, ly=0, speed=1.0):
    return {"worker_x": wx, "worker_y": wy, "location_x": lx, "location_y": ly, "worker_speed": speed}


def test_due_after_walking_then_picking():
    sim = simulator(worker_speed=1.0, pick_seconds=5)

    plan = sim._plan(assignment(wx=1, wy=1, lx=4, ly=5), now=100.0)

    assert plan.due_at == pytest.approx(100.0 + 7 + 5)


def test_faster_workers_walk_faster():
    sim = simulator(worker_speed=2.0, pick_seconds=0)

    assert sim._plan(assignment(lx=6, speed=1.5), now=0).due_at == pytest.approx(6 / (1.5 * 2.0))


def test_already_at_the_bin_only_picks():
    assert simulator(pick_seconds=5)._plan(assignment(wx=2, wy=2, lx=2, ly=2), now=10).due_at == 15


@pytest.mark.parametrize(
    ("roll", "outcome"),
    [
        (0.0, "stockout"),
        (0.0999, "stockout"),
        (0.1, "jam"),
        (0.2999, "jam"),
        (0.3001, "worker_down"),
        (0.5999, "worker_down"),
        (0.6001, "pick"),
        (0.99, "pick"),
    ],
)
def test_one_roll_picks_the_outcome_from_stacked_odds(roll, outcome):
    assert simulator(roll=roll)._plan(assignment(), now=0).outcome == outcome


def test_zero_odds_always_pick():
    sim = simulator(roll=0.0, p_stockout=0.0, p_jam=0.0, p_worker_down=0.0)

    assert sim._plan(assignment(), now=0).outcome == "pick"


def test_same_seed_plans_the_same():
    config = SimulatorConfig(seed=11, **ODDS)
    first, second = Simulator(client=None, config=config), Simulator(client=None, config=config)

    outcomes = lambda sim: [sim._plan(assignment(lx=i), now=0).outcome for i in range(50)]  # noqa: E731
    assert outcomes(first) == outcomes(second)


def test_walks_round_the_racks_when_it_knows_the_floor():
    from app.modules.warehouse.grid import grid_from_locations
    from app.seed import build_locations

    grid = grid_from_locations(((l.x, l.y, l.kind.value) for l in build_locations()), 10, 10)
    sim = Simulator(client=None, config=SimulatorConfig(worker_speed=1.0, pick_seconds=0, **ODDS), grid=grid)
    sim.rng = FixedRoll(0.99)

    plan = sim._plan(assignment(wx=3, wy=4, lx=1, ly=4), now=0)

    assert plan.due_at == 12
    assert sim.walks == [12]
