"""Authentication helpers: PBKDF2 password hashing and bearer token resolution."""

from __future__ import annotations

import base64
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone
from typing import Optional

from fastapi import Depends, Header, HTTPException, status

from database import execute, fetch_one

_PBKDF2_ITERATIONS = 200_000
_TOKEN_TTL_DAYS = 7


def hash_password(password: str) -> str:
    """Hash a plaintext password using PBKDF2-HMAC-SHA256 with a random salt."""
    salt = secrets.token_bytes(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        _PBKDF2_ITERATIONS,
    )
    salt_b64 = base64.b64encode(salt).decode("ascii")
    hash_b64 = base64.b64encode(digest).decode("ascii")
    return f"pbkdf2_sha256${_PBKDF2_ITERATIONS}${salt_b64}${hash_b64}"


def verify_password(password: str, stored_hash: str) -> bool:
    """Verify a plaintext password against a stored PBKDF2 hash in constant time."""
    if not stored_hash or "$" not in stored_hash:
        return False
    parts = stored_hash.split("$", 3)
    if len(parts) != 4 or parts[0] != "pbkdf2_sha256":
        return False
    try:
        iterations = int(parts[1])
        salt = base64.b64decode(parts[2].encode("ascii"))
        expected = base64.b64decode(parts[3].encode("ascii"))
    except Exception:
        return False

    actual = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, iterations)
    return hmac.compare_digest(actual, expected)


def create_session_token(user_id: int, role: str) -> str:
    """Create and persist a bearer session token in MySQL."""
    token = secrets.token_urlsafe(48)
    expires_at = (datetime.now(timezone.utc) + timedelta(days=_TOKEN_TTL_DAYS)).strftime(
        "%Y-%m-%d %H:%M:%S"
    )
    execute(
        "INSERT INTO auth_sessions (token, user_id, role, expires_at) VALUES (%s, %s, %s, %s)",
        (token, user_id, role, expires_at),
    )
    return token


def revoke_session_token(token: str) -> None:
    """Delete a bearer token from MySQL."""
    if token:
        execute("DELETE FROM auth_sessions WHERE token = %s", (token,))


def extract_bearer_token(authorization: Optional[str]) -> Optional[str]:
    if not authorization:
        return None
    prefix = "bearer "
    if authorization.lower().startswith(prefix):
        return authorization[len(prefix) :].strip() or None
    return authorization.strip() or None


def resolve_user_from_token(token: Optional[str]) -> Optional[dict]:
    """Look up an active user by bearer token, cleaning up expired sessions."""
    if not token:
        return None
    row = fetch_one(
        """
        SELECT u.id, u.name, u.email, u.role, u.status, s.expires_at
        FROM auth_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token = %s
        """,
        (token,),
    )
    if not row:
        return None

    expires_at = row.get("expires_at")
    if isinstance(expires_at, datetime) and expires_at.replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        revoke_session_token(token)
        return None

    if row.get("status") != "active":
        return None

    return {
        "id": int(row["id"]),
        "name": row["name"],
        "email": row["email"],
        "role": row["role"],
        "status": row["status"],
        "token": token,
    }


def get_optional_user(authorization: Optional[str] = Header(default=None)) -> Optional[dict]:
    token = extract_bearer_token(authorization)
    return resolve_user_from_token(token)


def get_current_user(authorization: Optional[str] = Header(default=None)) -> dict:
    token = extract_bearer_token(authorization)
    user = resolve_user_from_token(token)
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired session token. Please sign in again.",
        )
    return user


def require_roles(*allowed_roles: str):
    """Dependency enforcing role-based access control."""

    def _checker(user: dict = Depends(get_current_user)) -> dict:
        if user["role"] not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Requires role: {', '.join(allowed_roles)}.",
            )
        return user

    return _checker
