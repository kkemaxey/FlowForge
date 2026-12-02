"""Auth business logic.

Firebase proves identity (core.security verifies the token); this module maps the
verified UID to an app user and enforces access.

Access model (per the design doc + instructor feedback):
- ADMIN_EMAILS (comma-separated env var) is the allowlist of who may use FlowForge.
- An email on the list is provisioned as `admin` on first login and admitted on
  every request. An email NOT on the list is refused with 403 and no user row is
  created. The allowlist is re-checked on every request (in current_app_user), so
  removing an email revokes access immediately — no need to delete the row.
- Roles are supervisor | admin, with admin a superset. Everyone admitted today is
  an admin; require_supervisor also passes admins so supervisor-gated routes work.

Note: with an empty ADMIN_EMAILS nobody can sign in (closed by default). Set it in
every environment, including the simulator's account (e.g. simadmin@flowforge.local).
"""
import os

from fastapi import Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.errors import ApiError
from app.core.security import get_current_user
from app.modules.auth.models import User, UserRole
from app.modules.events.models import Event

# Roles that count as having supervisor-level access.
_SUPERVISOR_LEVEL = {UserRole.supervisor, UserRole.admin}


def _allowed_emails() -> set[str]:
    return {e.strip().lower() for e in os.getenv("ADMIN_EMAILS", "").split(",") if e.strip()}


def is_allowed(email: str | None) -> bool:
    return bool(email) and email.lower() in _allowed_emails()


def get_user_by_uid(session: Session, firebase_uid: str) -> User | None:
    return session.scalar(select(User).where(User.firebase_uid == firebase_uid))


def provision_user(session: Session, token: dict) -> User:
    """Admit an allowlisted Firebase user and log the login.

    Allowlisted email: create the row as admin on first login, or sync the email /
    promote to admin on later logins. Non-allowlisted email: 403, no row written.
    """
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
    """Dependency: the caller's User row. 403 if their email is no longer on the
    allowlist (revoked), 404 if they have not been provisioned yet."""
    if not is_allowed(token.get("email")):
        raise ApiError(403, "forbidden", "This account is not authorized for FlowForge")
    user = get_user_by_uid(session, token["uid"])
    if user is None:
        raise ApiError(404, "not_provisioned", "User not provisioned; POST /auth/session first")
    return user


def require_supervisor(user: User = Depends(current_app_user)) -> User:
    """Gate for supervisor-level writes. Admins pass too (superset of supervisor)."""
    if user.role not in _SUPERVISOR_LEVEL:
        raise ApiError(403, "forbidden", "Supervisor role required")
    return user


def require_admin(user: User = Depends(current_app_user)) -> User:
    """Gate for admin-only actions (e.g. user or warehouse management)."""
    if user.role != UserRole.admin:
        raise ApiError(403, "forbidden", "Admin role required")
    return user
