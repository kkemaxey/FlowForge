from pydantic import BaseModel, ConfigDict, computed_field

from app.core.schemas import Id, UtcDatetime
from app.modules.auth.models import UserRole


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Id
    firebase_uid: str
    email: str | None
    role: UserRole
    created_at: UtcDatetime

    @computed_field
    @property
    def is_supervisor(self) -> bool:
        return self.role in (UserRole.supervisor, UserRole.admin)

    @computed_field
    @property
    def is_admin(self) -> bool:
        return self.role == UserRole.admin
