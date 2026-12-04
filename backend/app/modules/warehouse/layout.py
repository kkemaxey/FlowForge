from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import settings
from app.modules.warehouse.grid import Grid, grid_from_locations
from app.modules.warehouse.models import Location


def load_grid(session: Session) -> Grid:
    rows = session.execute(select(Location.x, Location.y, Location.kind)).all()
    return grid_from_locations(
        ((x, y, kind.value) for x, y, kind in rows), settings.warehouse_width, settings.warehouse_height
    )
