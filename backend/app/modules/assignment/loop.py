import asyncio
import logging

from app.core.database import SessionLocal
from app.core.config import settings
from app.modules.assignment.service import ALGORITHMS, run_pass

logger = logging.getLogger("uvicorn.error").getChild("assigner")

ALGORITHM = settings.assigner_algorithm
if ALGORITHM not in ALGORITHMS:
    raise RuntimeError(f"ASSIGNER_ALGORITHM={ALGORITHM!r} is not one of: {', '.join(ALGORITHMS)}")


def run_once() -> None:
    with SessionLocal() as session:
        result = run_pass(session, ALGORITHM)
    if result.assignments or result.conflicts:
        logger.debug("assigned %d task(s), %d conflict(s)", len(result.assignments), result.conflicts)


async def assigner_loop(interval_seconds: float, stop: asyncio.Event) -> None:
    logger.info("assigner loop started (%s every %ss)", ALGORITHM, interval_seconds)
    while not stop.is_set():
        try:
            await asyncio.to_thread(run_once)
        except Exception:
            logger.exception("assigner pass failed; retrying next interval")
        try:
            await asyncio.wait_for(stop.wait(), timeout=interval_seconds)
        except TimeoutError:
            pass
    logger.info("assigner loop stopped")
