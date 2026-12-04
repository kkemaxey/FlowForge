import os
import time
from collections.abc import Callable, Generator

import httpx

SIGN_IN_URL = "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword"
REFRESH_URL = "https://securetoken.googleapis.com/v1/token"
REFRESH_MARGIN_SECONDS = 5 * 60


class FirebaseAuth(httpx.Auth):
    def __init__(
        self,
        email: str,
        password: str,
        api_key: str,
        token_client: httpx.Client | None = None,
        clock: Callable[[], float] = time.monotonic,
    ) -> None:
        self._email = email
        self._password = password
        self._api_key = api_key
        self._token_client = token_client or httpx.Client(timeout=10)
        self._clock = clock
        self._id_token: str | None = None
        self._refresh_token: str | None = None
        self._expires_at = 0.0
        self._needs_session = False

    def auth_flow(self, request: httpx.Request) -> Generator[httpx.Request, httpx.Response, None]:
        token = self.token()
        yield from self._ensure_session(request, token)
        request.headers["Authorization"] = f"Bearer {token}"
        response = yield request
        if response.status_code == 401:
            self._sign_in()
            assert self._id_token is not None
            yield from self._ensure_session(request, self._id_token)
            request.headers["Authorization"] = f"Bearer {self._id_token}"
            yield request

    def _ensure_session(
        self, request: httpx.Request, token: str
    ) -> Generator[httpx.Request, httpx.Response, None]:
        if not self._needs_session:
            return
        session_response = yield httpx.Request(
            "POST", request.url.join("/auth/session"), headers={"Authorization": f"Bearer {token}"}
        )
        session_response.raise_for_status()
        self._needs_session = False

    def token(self) -> str:
        if self._id_token is None:
            self._sign_in()
        elif self._clock() >= self._expires_at - REFRESH_MARGIN_SECONDS:
            try:
                self._refresh()
            except httpx.HTTPError:
                self._sign_in()
        assert self._id_token is not None
        return self._id_token

    def _sign_in(self) -> None:
        response = self._token_client.post(
            SIGN_IN_URL,
            params={"key": self._api_key},
            json={"email": self._email, "password": self._password, "returnSecureToken": True},
        )
        response.raise_for_status()
        body = response.json()
        self._store(body["idToken"], body["refreshToken"], body["expiresIn"])
        self._needs_session = True

    def _refresh(self) -> None:
        response = self._token_client.post(
            REFRESH_URL,
            params={"key": self._api_key},
            data={"grant_type": "refresh_token", "refresh_token": self._refresh_token},
        )
        response.raise_for_status()
        body = response.json()
        self._store(body["id_token"], body["refresh_token"], body["expires_in"])

    def _store(self, id_token: str, refresh_token: str, expires_in: str | int) -> None:
        self._id_token = id_token
        self._refresh_token = refresh_token
        self._expires_at = self._clock() + int(expires_in)


def auth_from_env() -> FirebaseAuth | None:
    email = os.getenv("SIM_ADMIN_EMAIL", "")
    password = os.getenv("SIM_ADMIN_PASSWORD", "")
    if not email and not password:
        return None
    api_key = os.getenv("FIREBASE_WEB_API_KEY", "")
    if not (email and password and api_key):
        raise ValueError("simulator login needs SIM_ADMIN_EMAIL, SIM_ADMIN_PASSWORD and FIREBASE_WEB_API_KEY all set")
    return FirebaseAuth(email, password, api_key)


def client_from_env() -> httpx.Client:
    return httpx.Client(
        base_url=os.getenv("SIM_API_URL", "http://localhost:8080"),
        timeout=10,
        auth=auth_from_env(),
    )


class ApiCallError(RuntimeError):
    def __init__(self, response: httpx.Response) -> None:
        try:
            body = response.json()
        except ValueError:
            body = {"detail": response.text}
        self.status_code = response.status_code
        self.code = body.get("code") if isinstance(body, dict) else None
        super().__init__(f"{response.request.method} {response.request.url.path} -> {response.status_code}: {body}")


def checked(response: httpx.Response) -> httpx.Response:
    if response.is_error:
        raise ApiCallError(response)
    return response
