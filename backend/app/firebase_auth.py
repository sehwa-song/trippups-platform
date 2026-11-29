import os
from threading import Lock
from typing import Annotated

import firebase_admin
from fastapi import APIRouter, Depends, HTTPException, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from firebase_admin import auth
from firebase_admin.exceptions import FirebaseError
from google.auth.exceptions import GoogleAuthError
from pydantic import BaseModel

router = APIRouter(prefix="/api/auth", tags=["인증"])
bearer = HTTPBearer(auto_error=False)
_admin_lock = Lock()
_admin_name = "trippups-auth"


class AuthenticatedUser(BaseModel):
    uid: str
    email: str | None = None
    emailVerified: bool = False


def firebase_admin_app() -> firebase_admin.App:
    project_id = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    if not project_id:
        raise HTTPException(503, "백엔드 Firebase 인증 설정이 필요합니다.")

    emulator = os.getenv("FIREBASE_AUTH_EMULATOR_HOST")
    if emulator and (not project_id.startswith("demo-") or emulator not in {"127.0.0.1:9099", "localhost:9099"}):
        raise HTTPException(503, "인증 에뮬레이터는 로컬 데모 프로젝트에서만 사용할 수 있습니다.")

    with _admin_lock:
        try:
            return firebase_admin.get_app(_admin_name)
        except ValueError:
            return firebase_admin.initialize_app(options={"projectId": project_id}, name=_admin_name)


def unauthorized() -> HTTPException:
    return HTTPException(401, "유효한 Firebase 인증 토큰이 필요합니다.", headers={"WWW-Authenticate": "Bearer"})


def require_user(credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer)]) -> AuthenticatedUser:
    if credentials is None:
        raise unauthorized()

    app = firebase_admin_app()
    try:
        claims = auth.verify_id_token(credentials.credentials, app=app)
    except auth.CertificateFetchError:
        raise HTTPException(503, "Firebase 인증 서버에 연결할 수 없습니다.") from None
    except (auth.InvalidIdTokenError, auth.ExpiredIdTokenError, ValueError):
        raise unauthorized() from None
    except (FirebaseError, GoogleAuthError, OSError):
        raise HTTPException(503, "Firebase 인증 서버 또는 백엔드 인증 설정을 확인해 주세요.") from None

    return AuthenticatedUser(uid=claims["uid"], email=claims.get("email"), emailVerified=claims.get("email_verified") is True)


@router.get("/me", response_model=AuthenticatedUser)
def current_user(user: Annotated[AuthenticatedUser, Depends(require_user)], response: Response) -> AuthenticatedUser:
    response.headers["Cache-Control"] = "no-store"
    return user
