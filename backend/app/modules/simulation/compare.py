import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["ASSIGNER_LOOP_ENABLED"] = "false"

import argparse  # noqa: E402
import json  # noqa: E402
import random  # noqa: E402
import statistics  # noqa: E402
import sys  # noqa: E402
from dataclasses import asdict, dataclass  # noqa: E402

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import func, select  # noqa: E402

from app.core.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.modules.assignment.service import ALGORITHMS, run_pass  # noqa: E402
from app.modules.auth.models import User, UserRole  # noqa: E402
from app.modules.auth.service import current_app_user, require_supervisor  # noqa: E402
from app.modules.generator.service import OrderStream  # noqa: E402
from app.modules.orders import service as orders_service  # noqa: E402
from app.modules.orders.models import Order, OrderStatus  # noqa: E402
from app.modules.orders.schemas import OrderCreate  # noqa: E402
from app.modules.simulation.simulator import Simulator, SimulatorConfig  # noqa: E402
from app.modules.tasks.models import Task, TaskStatus  # noqa: E402
from app.modules.warehouse.models import LocationKind, Sku  # noqa: E402
from app.modules.workforce.models import Worker  # noqa: E402
from app.seed import SEED, SKU_NAMES, WORKERS, build_inventory, build_locations  # noqa: E402

QUIET = {"p_stockout": 0.0, "p_jam": 0.0, "p_worker_down": 0.0}


@dataclass
class Result:
    algorithm: str
    sim_minutes: float
    orders_received: int
    orders_rejected: int
    orders_completed: int
    tasks_picked: int
    tasks_per_hour: float
    units_per_hour: float
    mean_walk_cells: float
    mean_completion_s: float | None
    p90_completion_s: float | None


class Clock:
    def __init__(self) -> None:
        self.now = 0.0

    def __call__(self) -> float:
        return self.now


def _fresh_warehouse(stock_multiplier: int) -> list[str]:
    if str(engine.url) != "sqlite://":
        raise RuntimeError(f"compare only runs on its own in-memory database, not {engine.url}")
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with SessionLocal() as session:
        locations = build_locations()
        skus = [Sku(code=f"SKU-{i:04d}", name=name) for i, name in enumerate(SKU_NAMES, start=1)]
        session.add_all(locations + skus)
        session.flush()
        storage = [loc for loc in locations if loc.kind is LocationKind.storage]
        inventory = build_inventory(random.Random(SEED), skus, storage)
        for row in inventory:
            row.qty_on_hand *= stock_multiplier
        session.add_all(inventory + [Worker(name=name, kind=kind, x=x, y=y) for name, kind, x, y in WORKERS])
        session.commit()
        return [sku.code for sku in skus]


def run_one(
    algorithm: str,
    *,
    minutes: float,
    order_rate: float,
    seed: int,
    assign_every: float,
    stock_multiplier: int,
    with_exceptions: bool,
    tick_seconds: float = 1.0,
) -> Result:
    sku_codes = _fresh_warehouse(stock_multiplier)
    stream = OrderStream(seed, order_rate, sku_codes)
    clock = Clock()
    odds = {} if with_exceptions else QUIET
    config = SimulatorConfig(tick_seconds=tick_seconds, seed=seed, **odds)
    end = minutes * 60

    arrived: dict[str, float] = {}
    completed: dict[str, float] = {}
    rejected = 0
    next_arrival = stream.next_gap()
    next_pass = 0.0

    admin = User(id="compare-admin", firebase_uid="compare", email="compare@flowforge.local", role=UserRole.admin)
    overrides = {current_app_user: lambda: admin, require_supervisor: lambda: admin}
    app.dependency_overrides.update(overrides)
    try:
        with TestClient(app) as client:
            sim = Simulator(client, config, clock=clock)
            while clock.now < end:
                with SessionLocal() as session:
                    while next_arrival <= clock.now:
                        ref = f"CMP-{len(arrived) + rejected + 1:05d}"
                        try:
                            orders_service.create_order(session, OrderCreate(external_ref=ref, lines=stream.next_lines()))
                            arrived[ref] = next_arrival
                        except orders_service.InsufficientStock:
                            rejected += 1
                        next_arrival += stream.next_gap()
                    if clock.now >= next_pass:
                        run_pass(session, algorithm)
                        next_pass += assign_every
                sim.tick()
                with SessionLocal() as session:
                    done = session.scalars(select(Order.external_ref).where(Order.status == OrderStatus.complete))
                    for ref in done:
                        completed.setdefault(ref, clock.now)
                clock.now += tick_seconds

        with SessionLocal() as session:
            picked, units = session.execute(
                select(func.count(), func.coalesce(func.sum(Task.qty), 0)).where(Task.status == TaskStatus.picked)
            ).one()
    finally:
        for dependency in overrides:
            app.dependency_overrides.pop(dependency, None)

    hours = end / 3600
    times = sorted(completed[ref] - arrived[ref] for ref in completed)
    return Result(
        algorithm=algorithm,
        sim_minutes=minutes,
        orders_received=len(arrived),
        orders_rejected=rejected,
        orders_completed=len(completed),
        tasks_picked=picked,
        tasks_per_hour=round(picked / hours, 1),
        units_per_hour=round(units / hours, 1),
        mean_walk_cells=round(statistics.fmean(sim.walks), 2) if sim.walks else 0.0,
        mean_completion_s=round(statistics.fmean(times), 1) if times else None,
        p90_completion_s=round(times[int(0.9 * (len(times) - 1))], 1) if times else None,
    )


def run_all(algorithms: list[str], **options) -> list[Result]:
    return [run_one(algorithm, **options) for algorithm in algorithms]


def format_table(results: list[Result]) -> str:
    base = results[0]

    def change(value: float | None, reference: float | None) -> str:
        if value is None or not reference:
            return ""
        return f" ({(value - reference) / reference:+.0%})"

    header = f"{'planner':<22}{'tasks/hr':>14}{'units/hr':>12}{'walk/task':>16}{'mean done (s)':>20}{'p90 done (s)':>14}"
    lines = [header, "-" * len(header)]
    for r in results:
        lines.append(
            f"{r.algorithm:<22}"
            f"{r.tasks_per_hour:>8.1f}{change(r.tasks_per_hour, base.tasks_per_hour):>6}"
            f"{r.units_per_hour:>12.1f}"
            f"{r.mean_walk_cells:>9.2f}{change(r.mean_walk_cells, base.mean_walk_cells):>7}"
            f"{(r.mean_completion_s or 0):>13.1f}{change(r.mean_completion_s, base.mean_completion_s):>7}"
            f"{(r.p90_completion_s or 0):>14.1f}"
        )
    lines.append("")
    lines.append(
        f"{base.sim_minutes:g} simulated minutes; orders received {base.orders_received}, "
        f"rejected for stock {base.orders_rejected} (baseline). walk/task in cells; done = order arrival to last pick."
    )
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description="Compare the assigner planners on the same floor and orders.")
    parser.add_argument("--algorithms", nargs="+", default=list(ALGORITHMS), choices=list(ALGORITHMS))
    parser.add_argument("--minutes", type=float, default=30, help="simulated minutes per planner (default 30)")
    parser.add_argument("--order-rate", type=float, default=30, help="orders per minute (default 30: a busy floor)")
    parser.add_argument("--seed", type=int, default=7)
    parser.add_argument("--assign-every", type=float, default=2, help="seconds between assigner passes (default 2)")
    parser.add_argument("--stock-multiplier", type=int, default=20, help="multiply every bin's stock (default 20)")
    parser.add_argument("--with-exceptions", action="store_true", help="keep the simulator's random exceptions")
    parser.add_argument("--json", metavar="PATH", help="also write the results as JSON")
    args = parser.parse_args(argv)

    results = run_all(
        args.algorithms,
        minutes=args.minutes,
        order_rate=args.order_rate,
        seed=args.seed,
        assign_every=args.assign_every,
        stock_multiplier=args.stock_multiplier,
        with_exceptions=args.with_exceptions,
    )
    print(format_table(results))
    if args.json:
        with open(args.json, "w") as out:
            json.dump([asdict(r) for r in results], out, indent=2)
    return 0


if __name__ == "__main__":
    sys.exit(main())
