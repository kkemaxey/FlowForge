"""Auth module: allowlist admission on /auth/session, read on /auth/me, error shapes.

Follows the repo test conventions: the `db` fixture needs MySQL and is skipped in
CI without it (run inside Docker with `docker compose exec backend pytest`).
get_current_user is overridden so no live Firebase token is needed, and ADMIN_EMAILS
is set so the test identity is on the allowlist.
"""
import pytest
from fastapi.testclient import TestClient

from app.core.security import get_current_user
from app.main import app
from app.modules.auth.models import User

ALLOWED_TOKEN = {"uid": "test-admin-uid", "email": "admin@flowforge.local"}
OUTSIDER_TOKEN = {"uid": "test-outsider-uid", "email": "stranger@example.com"}


@pytest.fixture(autouse=True)
def allowlist(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "admin@flowforge.local")
    yield


@pytest.fixture
def as_allowed():
    app.dependency_overrides[get_current_user] = lambda: ALLOWED_TOKEN
    yield
    app.dependency_overrides.pop(get_current_user, None)


def test_session_provisions_admin_then_me_reads(client: TestClient, db, as_allowed):
    created = client.post("/auth/session")
    assert created.status_code == 200
    body = created.json()
    assert body["firebase_uid"] == ALLOWED_TOKEN["uid"]
    assert body["role"] == "admin"
    assert body["is_admin"] is True
    assert body["is_supervisor"] is True  # admin is a superset of supervisor

    db.rollback()
    assert db.query(User).filter_by(firebase_uid=ALLOWED_TOKEN["uid"]).count() == 1

    me = client.get("/auth/me")
    assert me.status_code == 200
    assert me.json()["email"] == ALLOWED_TOKEN["email"]


def test_non_allowlisted_email_is_403_and_creates_no_row(client: TestClient, db):
    app.dependency_overrides[get_current_user] = lambda: OUTSIDER_TOKEN
    try:
        resp = client.post("/auth/session")
        assert resp.status_code == 403
        assert resp.json()["code"] == "forbidden"
        db.rollback()
        assert db.query(User).filter_by(firebase_uid=OUTSIDER_TOKEN["uid"]).count() == 0
    finally:
        app.dependency_overrides.pop(get_current_user, None)


def test_me_before_session_is_404(client: TestClient, db, as_allowed):
    resp = client.get("/auth/me")
    assert resp.status_code == 404
    assert resp.json()["code"] == "not_provisioned"


def test_missing_token_is_401(client: TestClient, db):
    resp = client.get("/auth/me")
    assert resp.status_code == 401
    assert resp.json()["code"] == "unauthorized"
