import os

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.core.security import get_current_user
from app.modules.auth.models import User, UserRole
from app.modules.events.models import Event

_SUPERVISOR_LEVEL = {UserRole.supervisor, UserRole.admin}


def _allowed_emails() -> set[str]:
    return {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}


def is_allowed(email: str | None) -> bool:
    return bool(email) and email.lower() in _allowed_emails()


def get_user_by_uid(session: Session, firebase_uid: str) -> User | None:
    return session.scalar(select(User).where(User.firebase_uid == firebase_uid))


def provision_user(session: Session, token: dict) -> User:
    uid = token["uid"]
    email = token.get("email")
    if not is_allowed(email):
        raise ApiError(403, "forbidden", "This account is not authorized for FlowForge")

    user = get_user_by_uid(session, uid)
    if user is None:
        user = User(firebase_uid=uid, email=email, role=UserRole.admin)
        session.add(user)
    else:
        if email and user.email != email:
            user.email = email
        if user.role != UserRole.admin:
            user.role = UserRole.admin

    session.add(Event(event_type="user_login", payload={"firebase_uid": uid, "email": email}))
    session.commit()
    session.refresh(user)
    return user


def current_app_user(
    token: dict = Depends(get_current_user),
    session: Session = Depends(get_db),
) -> User:
    if not is_allowed(token.get("email")):
        raise ApiError(403, "forbidden", "This account is not authorized for FlowForge")
    user = get_user_by_uid(session, token["uid"])
    if user is None:
        raise ApiError(404, "not_provisioned", "User not provisioned; POST /auth/session first")
    return user


def require_supervisor(user: User = Depends(current_app_user)) -> User:
    if user.role not in _SUPERVISOR_LEVEL:
        raise ApiError(403, "forbidden", "Supervisor role required")
    return user


def require_admin(user: User = Depends(current_app_user)) -> User:
    if user.role != UserRole.admin:
        raise ApiError(403, "forbidden", "Admin role required")
    return user
