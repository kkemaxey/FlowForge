import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.core.errors import register_error_handlers
from app.core.request_logging import register_request_logging
from app.modules.assignment.loop import assigner_loop
from app.modules.assignment.router import router as assignment_router
from app.modules.auth.router import router as auth_router
from app.modules.auth.service import current_app_user
from app.modules.events.router import router as events_router
from app.modules.generator.router import router as generator_router
from app.modules.generator.service import generator
from app.modules.orders.router import router as orders_router
from app.modules.simulation.router import router as simulation_router
from app.modules.tasks.router import router as tasks_router
from app.modules.warehouse.router import router as warehouse_router
from app.modules.workforce.router import router as workforce_router

PUBLIC_ROUTERS = [auth_router]
ROUTERS = [
    orders_router,
    tasks_router,
    warehouse_router,
    assignment_router,
    simulation_router,
    workforce_router,
    events_router,
    generator_router,
]


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    stop = asyncio.Event()
    loop_task = None
    if settings.assigner_loop_enabled:
        loop_task = asyncio.create_task(assigner_loop(settings.assigner_interval_seconds, stop))
    yield
    await generator.stop()
    stop.set()
    if loop_task is not None:
        await loop_task


def create_app() -> FastAPI:
    app = FastAPI(title="FlowForge API", lifespan=lifespan)
    register_error_handlers(app)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
    register_request_logging(app)

    @app.get("/health", tags=["ops"])
    def health() -> dict[str, str]:
        return {"status": "ok"}

    for router in PUBLIC_ROUTERS:
        app.include_router(router)
    for router in ROUTERS:
        app.include_router(router, dependencies=[Depends(current_app_user)])

    return app


app = create_app()
