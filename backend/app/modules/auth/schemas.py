"""Response schemas for the auth module."""
from pydantic import BaseModel, ConfigDict, computed_field

from app.core.schemas import UtcDatetime
from app.modules.auth.models import UserRole


class UserOut(BaseModel):
    """The current app user, as returned by /auth/session and /auth/me."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    firebase_uid: str
    email: str | None
    role: UserRole
    created_at: UtcDatetime

    @computed_field
    @property
    def is_supervisor(self) -> bool:
        """Supervisor-level access (supervisor or admin) — gates supervisor UI."""
        return self.role in (UserRole.supervisor, UserRole.admin)

    @computed_field
    @property
    def is_admin(self) -> bool:
        """Admin only — gates admin-only UI (user/warehouse management)."""
        return self.role == UserRole.admin
