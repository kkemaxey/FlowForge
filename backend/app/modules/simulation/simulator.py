import logging
import os
import random
import time
from collections.abc import Callable
from dataclasses import dataclass, field

import httpx

from app.modules.simulation.client import ApiCallError, checked
from app.modules.warehouse.grid import Grid, distance_table, grid_from_locations, manhattan

log = logging.getLogger("flowforge.simulator")

API = "/api/v1"


def _env_float(name: str, default: float) -> float:
    return float(os.getenv(name, default))


@dataclass
class SimulatorConfig:
    tick_seconds: float = field(default_factory=lambda: _env_float("SIM_TICK_SECONDS", 1.0))
    worker_speed: float = field(default_factory=lambda: _env_float("SIM_WORKER_SPEED", 1.0))
    pick_seconds: float = field(default_factory=lambda: _env_float("SIM_PICK_SECONDS", 5.0))
    p_stockout: float = field(default_factory=lambda: _env_float("SIM_P_STOCKOUT", 0.02))
    p_jam: float = field(default_factory=lambda: _env_float("SIM_P_JAM", 0.01))
    p_worker_down: float = field(default_factory=lambda: _env_float("SIM_P_WORKER_DOWN", 0.005))
    recovery_seconds: float = field(default_factory=lambda: _env_float("SIM_WORKER_RECOVERY_SECONDS", 30.0))
    seed: int | None = field(default_factory=lambda: int(os.environ["SIM_SEED"]) if os.getenv("SIM_SEED") else None)

    def __post_init__(self) -> None:
        if self.tick_seconds <= 0 or self.worker_speed <= 0 or self.pick_seconds < 0 or self.recovery_seconds < 0:
            raise ValueError("tick_seconds and worker_speed must be > 0; pick_seconds and recovery_seconds >= 0")
        if min(self.p_stockout, self.p_jam, self.p_worker_down) < 0 or self.p_stockout + self.p_jam + self.p_worker_down > 1:
            raise ValueError("exception probabilities must be >= 0 and sum to at most 1")


@dataclass
class Plan:
    due_at: float
    outcome: str


@dataclass
class Action:
    task_id: str
    assignment_id: str
    outcome: str
    ok: bool
    detail: str = ""


class Simulator:
    def __init__(
        self,
        client: httpx.Client,
        config: SimulatorConfig,
        clock: Callable[[], float] = time.monotonic,
        grid: Grid | None = None,
    ) -> None:
        self.client = client
        self.config = config
        self.clock = clock
        self.rng = random.Random(config.seed)
        self.plans: dict[str, Plan] = {}
        self.forced: dict[str, str] = {}
        self.down_until: dict[str, float] = {}
        self.grid = grid
        self.walks: list[int] = []

    def force(self, task_id: str, outcome: str) -> None:
        self.forced[task_id] = outcome

    def _plan(self, assignment: dict, now: float) -> Plan:
        distance = self.walk_distance(assignment)
        self.walks.append(distance)
        travel = distance / (assignment["worker_speed"] * self.config.worker_speed)
        roll = self.rng.random()
        c = self.config
        if roll < c.p_stockout:
            outcome = "stockout"
        elif roll < c.p_stockout + c.p_jam:
            outcome = "jam"
        elif roll < c.p_stockout + c.p_jam + c.p_worker_down:
            outcome = "worker_down"
        else:
            outcome = "pick"
        return Plan(due_at=now + travel + c.pick_seconds, outcome=outcome)

    def _recover_workers(self, now: float) -> None:
        for worker_id, due in list(self.down_until.items()):
            if now < due:
                continue
            del self.down_until[worker_id]
            try:
                checked(self.client.post(f"{API}/simulation/workers/{worker_id}/recover"))
                log.info("worker %s recovered", worker_id)
            except ApiCallError as exc:
                if exc.status_code != 409:
                    raise

    def tick(self) -> list[Action]:
        now = self.clock()
        if self.grid is None:
            self.grid = self._load_grid()
        self._recover_workers(now)
        active = checked(self.client.get(f"{API}/simulation/assignments/active")).json()["items"]
        active_ids = {a["assignment_id"] for a in active}
        self.plans = {aid: plan for aid, plan in self.plans.items() if aid in active_ids}

        actions = []
        for assignment in sorted(active, key=lambda a: a["assignment_id"]):
            plan = self.plans.get(assignment["assignment_id"])
            if plan is None:
                plan = self.plans[assignment["assignment_id"]] = self._plan(assignment, now)
            if now < plan.due_at:
                continue
            outcome = self.forced.pop(assignment["task_id"], plan.outcome)
            actions.append(self._finish(assignment, outcome, now))
            del self.plans[assignment["assignment_id"]]
        return actions

    def walk_distance(self, assignment: dict) -> int:
        start = (assignment["worker_x"], assignment["worker_y"])
        bin_ = (assignment["location_x"], assignment["location_y"])
        if self.grid is None:
            return manhattan(start, bin_)
        return distance_table(self.grid).distance(start, bin_)

    def _load_grid(self) -> Grid:
        items = checked(self.client.get(f"{API}/locations")).json()["items"]
        return grid_from_locations(
            ((item["x"], item["y"], item["kind"]) for item in items),
            int(os.getenv("WAREHOUSE_WIDTH", "10")),
            int(os.getenv("WAREHOUSE_HEIGHT", "10")),
        )

    def _finish(self, assignment: dict, outcome: str, now: float) -> Action:
        task_id, assignment_id, qty = assignment["task_id"], assignment["assignment_id"], assignment["qty"]
        on_hand = assignment["bin_on_hand"]
        if outcome == "pick" and on_hand < qty:
            outcome = "stockout"
        body: dict = {"type": outcome, "assignment_id": assignment_id}
        if outcome == "stockout":
            body["qty_found"] = min(on_hand, qty - 1) if on_hand < qty else self.rng.randint(0, qty - 1)

        try:
            if outcome == "pick":
                checked(self.client.post(f"{API}/tasks/{task_id}/pick", json={"assignment_id": assignment_id}))
                detail = ""
            else:
                result = checked(self.client.post(f"{API}/tasks/{task_id}/exceptions", json=body)).json()
                if outcome == "worker_down":
                    self.down_until[assignment["worker_id"]] = now + self.config.recovery_seconds
                detail = f"task {result['task_status']}, rerouted to {result['rerouted_to_location_id']}"
        except ApiCallError as exc:
            if exc.status_code != 409:
                raise
            log.debug("task %s: %s skipped (%s)", task_id, outcome, exc.code)
            return Action(task_id, assignment_id, outcome, ok=False, detail=exc.code or "conflict")
        log.debug("task %s: %s %s", task_id, outcome, detail)
        return Action(task_id, assignment_id, outcome, ok=True, detail=detail)

    def run(self, max_ticks: int | None = None) -> None:
        ticks = 0
        while max_ticks is None or ticks < max_ticks:
            started = time.monotonic()
            try:
                self.tick()
            except (httpx.HTTPError, ApiCallError) as exc:
                log.warning("tick failed, retrying: %s", exc)
            ticks += 1
            time.sleep(max(0.0, self.config.tick_seconds - (time.monotonic() - started)))


def trigger_exception(client: httpx.Client, task_id: str, type: str, qty_found: int | None = None) -> dict:
    active = checked(client.get(f"{API}/simulation/assignments/active")).json()["items"]
    assignment = next((a for a in active if a["task_id"] == task_id), None)
    if assignment is None:
        raise ValueError(f"Task {task_id} has no active assignment")
    body: dict = {"type": type, "assignment_id": assignment["assignment_id"]}
    if type == "stockout":
        body["qty_found"] = qty_found if qty_found is not None else 0
    elif qty_found is not None:
        body["qty_found"] = qty_found
    return checked(client.post(f"{API}/tasks/{task_id}/exceptions", json=body)).json()
