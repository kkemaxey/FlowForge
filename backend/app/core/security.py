import firebase_admin
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth, credentials
from google.auth import credentials as google_credentials

from app.core.config import settings

bearer_scheme = HTTPBearer(auto_error=False)


def _firebase_app() -> firebase_admin.App:
    if not firebase_admin._apps:
        if settings.firebase_credentials:
            cred: credentials.Base = credentials.Certificate(settings.firebase_credentials)
        elif settings.firebase_project_id:
            cred = _NoCredentials()
        else:
            cred = credentials.ApplicationDefault()
        options = {"projectId": settings.firebase_project_id} if settings.firebase_project_id else None
        firebase_admin.initialize_app(cred, options)
    return firebase_admin.get_app()


class _NoCredentials(credentials.Base):
    def get_credential(self) -> google_credentials.Credentials:
        return google_credentials.AnonymousCredentials()


def get_current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> dict:
    if creds is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Missing bearer token")
    try:
        return auth.verify_id_token(creds.credentials, app=_firebase_app())
    except Exception:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid or expired token")
