from fastapi import APIRouter, Depends

from app.modules.auth.service import require_supervisor
from app.modules.generator.schemas import GeneratorStatus, StartRequest
from app.modules.generator.service import generator

router = APIRouter(prefix="/api/v1/generator", tags=["generator"])


@router.get("", response_model=GeneratorStatus)
def generator_status() -> GeneratorStatus:
    return generator.status()


@router.post("/start", response_model=GeneratorStatus, dependencies=[Depends(require_supervisor)])
async def start_generator(payload: StartRequest | None = None) -> GeneratorStatus:
    payload = payload or StartRequest()
    await generator.start(payload.order_rate, payload.seed)
    return generator.status()


@router.post("/stop", response_model=GeneratorStatus, dependencies=[Depends(require_supervisor)])
async def stop_generator() -> GeneratorStatus:
    await generator.stop()
    return generator.status()
