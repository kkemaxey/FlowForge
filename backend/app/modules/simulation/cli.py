import argparse
import logging
import os
import sys
from dataclasses import fields

import httpx

from app.modules.simulation.client import ApiCallError, client_from_env
from app.modules.simulation.simulator import Simulator, SimulatorConfig, trigger_exception


def cmd_run(args: argparse.Namespace) -> int:
    try:
        config = _simulator_config(args)
        client = client_from_env()
    except ValueError as exc:
        print(f"bad simulator config: {exc}", file=sys.stderr)
        return 2
    with client:
        print(f"Simulating with {config}. Ctrl+C to stop.")
        try:
            Simulator(client, config).run(max_ticks=args.ticks)
        except KeyboardInterrupt:
            pass
    return 0


def cmd_trigger(args: argparse.Namespace) -> int:
    try:
        client = client_from_env()
    except ValueError as exc:
        print(f"bad simulator config: {exc}", file=sys.stderr)
        return 2
    with client:
        try:
            result = trigger_exception(client, args.task_id, args.type, args.qty_found)
        except (ValueError, ApiCallError, httpx.HTTPError) as exc:
            print(f"trigger failed: {exc}", file=sys.stderr)
            return 1
    print(result)
    return 0


def _simulator_config(args: argparse.Namespace) -> SimulatorConfig:
    overrides = {f.name: getattr(args, f.name) for f in fields(SimulatorConfig) if getattr(args, f.name, None) is not None}
    return SimulatorConfig(**overrides)


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="python -m app.modules.simulation.cli")
    commands = parser.add_subparsers(dest="command", required=True)

    run = commands.add_parser("run", help="Run the worker/robot simulator")
    run.add_argument("--tick", dest="tick_seconds", type=float, help="seconds between ticks (default 1)")
    run.add_argument("--worker-speed", dest="worker_speed", type=float, help="multiplier on each worker's speed")
    run.add_argument("--pick-seconds", dest="pick_seconds", type=float, help="time to pick once at the bin (default 5)")
    run.add_argument("--p-stockout", dest="p_stockout", type=float)
    run.add_argument("--p-jam", dest="p_jam", type=float)
    run.add_argument("--p-worker-down", dest="p_worker_down", type=float)
    run.add_argument("--recovery-seconds", dest="recovery_seconds", type=float, help="downtime before a worker recovers (default 30)")
    run.add_argument("--seed", type=int, help="random seed for reproducible runs")
    run.add_argument("--ticks", type=int, help="stop after this many ticks")
    run.set_defaults(handler=cmd_run)

    trigger = commands.add_parser("trigger", help="Raise an exception on a task's active assignment now")
    trigger.add_argument("--task-id", required=True, help="the task's id (a UUID)")
    trigger.add_argument("--type", choices=["stockout", "jam", "worker_down"], required=True)
    trigger.add_argument("--qty-found", type=int, help="units found in the bin (stockout; default 0)")
    trigger.set_defaults(handler=cmd_trigger)

    return parser


def main(argv: list[str] | None = None) -> int:
    level = os.getenv("SIM_LOG_LEVEL", "INFO").upper()
    logging.basicConfig(level=level, format="%(asctime)s %(name)s %(message)s")
    logging.getLogger("httpx").setLevel(logging.WARNING)
    args = build_parser().parse_args(argv)
    return args.handler(args)


if __name__ == "__main__":
    sys.exit(main())
