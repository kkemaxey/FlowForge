import httpx
import pytest

from app.modules.simulation import cli
from app.modules.simulation.client import ApiCallError, client_from_env
from app.modules.simulation.simulator import Simulator, SimulatorConfig

QUIET = {"p_stockout": 0.0, "p_jam": 0.0, "p_worker_down": 0.0}


def test_travel_time_follows_manhattan_distance_and_speed():
    sim = Simulator(client=None, config=SimulatorConfig(worker_speed=2.0, pick_seconds=5, **QUIET))
    assignment = {"worker_x": 0, "worker_y": 0, "location_x": 3, "location_y": 4, "worker_speed": 1.5}

    plan = sim._plan(assignment, now=100.0)

    assert plan.due_at == pytest.approx(100 + 7 / 3.0 + 5)
    assert plan.outcome == "pick"


def test_same_seed_gives_the_same_outcomes():
    assignment = {"worker_x": 0, "worker_y": 0, "location_x": 1, "location_y": 1, "worker_speed": 1.0}
    config = dict(seed=5, p_stockout=0.2, p_jam=0.2, p_worker_down=0.2)

    a, b = (Simulator(None, SimulatorConfig(**config)) for _ in range(2))
    seq_a = [a._plan(assignment, 0.0).outcome for _ in range(50)]
    seq_b = [b._plan(assignment, 0.0).outcome for _ in range(50)]

    assert seq_a == seq_b
    assert {"pick", "stockout", "jam", "worker_down"} <= set(seq_a)


@pytest.mark.parametrize(
    "bad", [{"tick_seconds": 0}, {"worker_speed": -1}, {"p_jam": -0.1}, {"p_stockout": 0.6, "p_jam": 0.6}]
)
def test_bad_config_is_rejected(bad):
    with pytest.raises(ValueError):
        SimulatorConfig(**bad)


def test_run_survives_an_api_outage(monkeypatch):
    sim = Simulator(None, SimulatorConfig(tick_seconds=0.001, **QUIET))
    ticks = []

    def flaky_tick():
        ticks.append(1)
        if len(ticks) == 1:
            raise httpx.ConnectError("server reloading")
        if len(ticks) == 2:
            request = httpx.Request("GET", "http://test/x")
            raise ApiCallError(httpx.Response(500, json={"detail": "boom", "code": "internal"}, request=request))

    monkeypatch.setattr(sim, "tick", flaky_tick)

    sim.run(max_ticks=3)

    assert len(ticks) == 3


def test_client_defaults_to_the_backend_port(monkeypatch):
    for name in ("SIM_API_URL", "SIM_ADMIN_EMAIL", "SIM_ADMIN_PASSWORD"):
        monkeypatch.delenv(name, raising=False)

    with client_from_env() as client:
        assert str(client.base_url).rstrip("/") == "http://localhost:8080"
        assert "authorization" not in client.headers


def test_client_url_comes_from_the_environment(monkeypatch):
    monkeypatch.setenv("SIM_API_URL", "http://example.test:9000")

    with client_from_env() as client:
        assert str(client.base_url).rstrip("/") == "http://example.test:9000"


def test_cli_flags_override_the_config():
    args = cli.build_parser().parse_args(["run", "--tick", "2", "--p-jam", "0.5", "--seed", "9", "--ticks", "1"])

    config = cli._simulator_config(args)

    assert (config.tick_seconds, config.p_jam, config.seed) == (2.0, 0.5, 9)


def test_cli_rejects_a_bad_config():
    assert cli.main(["run", "--tick", "0"]) == 2


def test_cli_has_only_run_and_trigger():
    with pytest.raises(SystemExit):
        cli.build_parser().parse_args(["seed"])
