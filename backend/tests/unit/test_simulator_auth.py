import httpx
import pytest

from app.modules.simulation.client import (
    REFRESH_URL,
    SIGN_IN_URL,
    FirebaseAuth,
    auth_from_env,
    client_from_env,
)

ENV_VARS = ("SIM_ADMIN_EMAIL", "SIM_ADMIN_PASSWORD", "FIREBASE_WEB_API_KEY")


class FakeClock:
    def __init__(self):
        self.now = 0.0

    def __call__(self):
        return self.now


class FakeFirebase:
    def __init__(self):
        self.sign_ins = 0
        self.refreshes = 0
        self.refresh_fails = False

    def handler(self, request: httpx.Request) -> httpx.Response:
        url = str(request.url.copy_with(query=None))
        assert request.url.params["key"] == "web-key"
        if url == SIGN_IN_URL:
            self.sign_ins += 1
            return httpx.Response(
                200, json={"idToken": f"signin-{self.sign_ins}", "refreshToken": "r1", "expiresIn": "3600"}
            )
        if url == REFRESH_URL:
            self.refreshes += 1
            if self.refresh_fails:
                return httpx.Response(400, json={"error": {"message": "TOKEN_EXPIRED"}})
            assert b"refresh_token=r1" in request.content
            return httpx.Response(
                200, json={"id_token": f"refresh-{self.refreshes}", "refresh_token": "r1", "expires_in": "3600"}
            )
        raise AssertionError(f"unexpected token call {url}")


@pytest.fixture
def firebase():
    return FakeFirebase()


@pytest.fixture
def clock():
    return FakeClock()


@pytest.fixture
def auth(firebase, clock):
    token_client = httpx.Client(transport=httpx.MockTransport(firebase.handler))
    return FirebaseAuth("sim@example.test", "pw", "web-key", token_client=token_client, clock=clock)


class FakeApi:
    def __init__(self, status=200, session_status=200):
        self.seen = []
        self.sessions = []
        self.status = status
        self.session_status = session_status

    def handler(self, request: httpx.Request) -> httpx.Response:
        if request.url.path == "/auth/session":
            assert request.method == "POST"
            self.sessions.append(request.headers.get("authorization"))
            return httpx.Response(self.session_status, json={})
        self.seen.append(request.headers.get("authorization"))
        code = self.status(len(self.seen)) if callable(self.status) else self.status
        return httpx.Response(code, json={})

    def client(self, auth):
        return httpx.Client(base_url="http://api.test", auth=auth, transport=httpx.MockTransport(self.handler))


def test_signs_in_once_and_reuses_the_token(auth, firebase):
    api = FakeApi()
    with api.client(auth) as client:
        client.get("/a")
        client.get("/b")

    assert api.seen == ["Bearer signin-1", "Bearer signin-1"]
    assert firebase.sign_ins == 1


def test_provisions_the_user_once_after_sign_in(auth):
    api = FakeApi()
    with api.client(auth) as client:
        client.get("/a")
        client.get("/b")

    assert api.sessions == ["Bearer signin-1"]


def test_refusal_from_auth_session_raises(auth):
    api = FakeApi(session_status=403)
    with api.client(auth) as client, pytest.raises(httpx.HTTPStatusError):
        client.get("/a")

    assert api.seen == []


def test_refreshes_five_minutes_before_expiry(auth, firebase, clock):
    api = FakeApi()
    with api.client(auth) as client:
        client.get("/a")
        clock.now = 3600 - 5 * 60 - 1
        client.get("/b")
        clock.now = 3600 - 5 * 60
        client.get("/c")

    assert api.seen == ["Bearer signin-1", "Bearer signin-1", "Bearer refresh-1"]
    assert (firebase.sign_ins, firebase.refreshes) == (1, 1)
    assert len(api.sessions) == 1


def test_failed_refresh_signs_in_again(auth, firebase, clock):
    firebase.refresh_fails = True
    api = FakeApi()
    with api.client(auth) as client:
        client.get("/a")
        clock.now = 4000
        client.get("/b")

    assert api.seen == ["Bearer signin-1", "Bearer signin-2"]
    assert (firebase.sign_ins, firebase.refreshes) == (2, 1)
    assert api.sessions == ["Bearer signin-1", "Bearer signin-2"]


def test_401_retries_once_with_a_new_sign_in(auth):
    api = FakeApi(status=lambda n: 401 if n == 1 else 200)
    with api.client(auth) as client:
        response = client.get("/a")

    assert response.status_code == 200
    assert api.seen == ["Bearer signin-1", "Bearer signin-2"]
    assert api.sessions == ["Bearer signin-1", "Bearer signin-2"]


def test_no_env_means_no_auth(monkeypatch):
    for name in ENV_VARS:
        monkeypatch.delenv(name, raising=False)

    assert auth_from_env() is None
    with client_from_env() as client:
        assert not isinstance(client.auth, FirebaseAuth)


def test_partial_env_is_an_error(monkeypatch):
    for name in ENV_VARS:
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("SIM_ADMIN_EMAIL", "sim@example.test")

    with pytest.raises(ValueError, match="SIM_ADMIN_PASSWORD"):
        auth_from_env()


def test_full_env_builds_firebase_auth(monkeypatch):
    monkeypatch.setenv("SIM_ADMIN_EMAIL", "sim@example.test")
    monkeypatch.setenv("SIM_ADMIN_PASSWORD", "pw")
    monkeypatch.setenv("FIREBASE_WEB_API_KEY", "web-key")

    with client_from_env() as client:
        assert isinstance(client.auth, FirebaseAuth)
