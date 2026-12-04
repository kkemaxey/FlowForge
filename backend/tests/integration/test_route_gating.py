import pytest

from app.core.security import get_current_user
from app.main import app
from app.modules.auth.models import User, UserRole
from tests.conftest import MISSING_ID

GATED = [
    ("POST", "/api/v1/orders"),
    ("POST", "/api/v1/workers"),
    ("PUT", "/api/v1/workers/1"),
    ("DELETE", "/api/v1/workers/1"),
    ("POST", "/api/v1/tasks/1/reassign"),
    ("POST", "/api/v1/orders/1/expedite"),
    ("POST", "/api/v1/assignments/run"),
    ("POST", "/api/v1/generator/start"),
    ("POST", "/api/v1/generator/stop"),
    ("POST", "/api/v1/tasks/1/pick"),
    ("POST", "/api/v1/tasks/1/exceptions"),
    ("POST", "/api/v1/simulation/workers/1/recover"),
]

ADMIN_TOKEN = {"uid": "gate-admin-uid", "email": "admin@flowforge.local"}
OUTSIDER_TOKEN = {"uid": "gate-outsider-uid", "email": "stranger@example.com"}

pytestmark = pytest.mark.no_auth


@pytest.fixture
def token(monkeypatch):
    monkeypatch.setenv("ADMIN_EMAILS", "admin@flowforge.local")

    def use(claims):
        app.dependency_overrides[get_current_user] = lambda: claims

    yield use
    app.dependency_overrides.pop(get_current_user, None)


@pytest.mark.parametrize(("method", "path"), GATED)
def test_no_token_is_401(client, db, method, path):
    response = client.request(method, path, json={})

    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


@pytest.mark.parametrize(("method", "path"), GATED)
def test_email_not_on_the_allowlist_is_403(client, db, token, method, path):
    token(OUTSIDER_TOKEN)

    response = client.request(method, path, json={})

    assert response.status_code == 403


def test_provisioned_admin_gets_through_the_gate(client, db, token):
    db.add(User(firebase_uid=ADMIN_TOKEN["uid"], email=ADMIN_TOKEN["email"], role=UserRole.admin))
    db.commit()
    token(ADMIN_TOKEN)

    response = client.post("/api/v1/assignments/run")

    assert response.status_code == 200


def test_signed_in_but_not_provisioned_is_404(client, db, token):
    token(ADMIN_TOKEN)

    response = client.post("/api/v1/assignments/run")

    assert response.status_code == 404
    assert response.json()["code"] == "not_provisioned"


READS = [
    "/api/v1/orders",
    f"/api/v1/orders/{MISSING_ID}",
    "/api/v1/tasks",
    "/api/v1/workers",
    f"/api/v1/workers/{MISSING_ID}",
    "/api/v1/exceptions",
    "/api/v1/simulation/assignments/active",
    "/api/v1/locations",
    "/api/v1/generator",
    "/api/v1/events/metrics",
    "/api/v1/events/metrics/throughput",
]


@pytest.mark.parametrize("path", READS)
def test_reads_need_a_token(client, db, path):
    response = client.get(path)

    assert response.status_code == 401
    assert response.json()["code"] == "unauthorized"


@pytest.mark.parametrize("path", READS)
def test_reads_refuse_emails_not_on_the_allowlist(client, db, token, path):
    token(OUTSIDER_TOKEN)

    assert client.get(path).status_code == 403


def test_provisioned_admin_can_read(client, db, token):
    db.add(User(firebase_uid=ADMIN_TOKEN["uid"], email=ADMIN_TOKEN["email"], role=UserRole.admin))
    db.commit()
    token(ADMIN_TOKEN)

    assert client.get("/api/v1/orders").status_code == 200


def test_health_stays_public(client):
    assert client.get("/health").status_code == 200
