"""Authentication endpoints (Student & Mentor only — Admin is DB-provisioned only)."""

from __future__ import annotations

import base64
import hashlib
import hmac
import json
import re
import secrets
import time
from datetime import datetime, timedelta, timezone
from typing import Optional

import requests
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from config import settings
from database import execute, fetch_all, fetch_one, resolve_student_calibration_completed
from email_service import EmailDeliveryError, send_otp_email
from security import (
    create_session_token,
    get_current_user,
    get_optional_user,
    hash_password,
    revoke_session_token,
    verify_password,
)

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    email: str
    password: str
    role: str = "student"


class AdminLoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=190)
    password: str = Field(..., min_length=1, max_length=128)
    access_key: str = Field(..., min_length=1, max_length=128)


class SignupRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    email: str = Field(..., min_length=3, max_length=190)
    password: str = Field(default="ampriora2026", min_length=4, max_length=128)
    role: str = "student"
    university: str = ""
    headline: str = ""
    bio: str = ""
    target_company_id: str = ""
    skills: list[str] = Field(default_factory=list)
    project_title: str = ""
    proof_url: str = ""
    years_exp: str = ""
    verification_note: str = ""
    otp_token: str = ""
    onboarding_mode: str = "resume"


class ResetPasswordRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=190)
    registered_name: str = Field(default="", max_length=160)
    role: str = "student"
    new_password: str = Field(..., min_length=6, max_length=128)
    otp_token: str = ""


class SendOtpRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=190)
    purpose: str = Field(default="signup")
    role: str = Field(default="student")
    name: str = Field(default="", max_length=160)


class VerifyOtpRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=190)
    otp: str = Field(..., min_length=4, max_length=12)
    purpose: str = Field(default="signup")


class LoginOtpRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=190)
    otp: str = Field(..., min_length=4, max_length=12)
    role: str = "student"


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=6, max_length=128)


class GoogleAuthRequest(BaseModel):
    credential: str = Field(..., min_length=20, max_length=8192)
    role: str = "student"


class GuestAuthRequest(BaseModel):
    name: str = Field(default="", max_length=80)


_PERSONAL_EMAIL_DOMAINS = {
    "gmail.com",
    "yahoo.com",
    "outlook.com",
    "hotmail.com",
    "icloud.com",
    "proton.me",
    "protonmail.com",
}


def _email_domain_type(email: str) -> str:
    domain = (email.split("@")[-1] if "@" in email else "").strip().lower()
    return "personal" if domain in _PERSONAL_EMAIL_DOMAINS or not domain else "corporate"


def _slugify(name: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", (name or "").lower()).strip("-")
    return slug or "student"


_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_OTP_COOLDOWN_SECONDS = 45
_OTP_MAX_ATTEMPTS = 5
_OTP_VERIFIED_TOKEN_TTL_MINUTES = 30


def _hash_otp_code(clean_email: str, clean_purpose: str, otp_code: str) -> str:
    """Fast salted SHA-256 digest for short-lived 6-digit OTPs (keeps 0.1 vCPU hosts snappy)."""
    salt = secrets.token_bytes(16)
    msg = f"{clean_email}:{clean_purpose}:{otp_code}".encode("utf-8")
    digest = hashlib.sha256(salt + msg).hexdigest()
    salt_b64 = base64.b64encode(salt).decode("ascii")
    return f"otp_sha256${salt_b64}${digest}"


def _verify_otp_hash(clean_email: str, clean_purpose: str, otp_code: str, stored_hash: str) -> bool:
    raw = f"{clean_email}:{clean_purpose}:{otp_code}"
    if stored_hash.startswith("otp_sha256$"):
        parts = stored_hash.split("$", 2)
        if len(parts) != 3:
            return False
        try:
            salt = base64.b64decode(parts[1].encode("ascii"))
        except Exception:
            return False
        actual = hashlib.sha256(salt + raw.encode("utf-8")).hexdigest()
        return hmac.compare_digest(actual, parts[2])
    return verify_password(raw, stored_hash)


def _utcnow_naive() -> datetime:
    return datetime.now(timezone.utc).replace(tzinfo=None)


def _normalize_dt(val) -> Optional[datetime]:
    if val is None:
        return None
    if isinstance(val, datetime):
        return val.replace(tzinfo=None) if val.tzinfo else val
    try:
        return datetime.fromisoformat(str(val).replace("Z", "+00:00")).replace(tzinfo=None)
    except Exception:
        return None


def _validate_email_address(raw_email: str) -> str:
    clean = (raw_email or "").strip().lower()
    if not _EMAIL_RE.match(clean):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid email address.",
        )
    return clean


def _consume_verified_otp_token(clean_email: str, purpose: str, otp_token: str) -> None:
    token = (otp_token or "").strip()
    if not token:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please verify your email with the 6-digit OTP code before continuing.",
        )
    row = fetch_one(
        """
        SELECT id, verified_at, used_at
        FROM email_otps
        WHERE email = %s AND purpose = %s AND verify_token = %s
        ORDER BY id DESC
        LIMIT 1
        """,
        (clean_email, purpose, token),
    )
    if not row or not row.get("verified_at"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Email verification is invalid or missing. Please request and verify a new OTP.",
        )
    if row.get("used_at"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This verification code has already been used. Please request a new OTP.",
        )
    verified_dt = _normalize_dt(row.get("verified_at"))
    now = _utcnow_naive()
    if not verified_dt or (now - verified_dt) > timedelta(minutes=_OTP_VERIFIED_TOKEN_TTL_MINUTES):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Your email verification expired. Please verify a fresh OTP code.",
        )
    execute(
        "UPDATE email_otps SET used_at = %s WHERE id = %s",
        (now.strftime("%Y-%m-%d %H:%M:%S"), row["id"]),
    )


@router.get("/otp-config")
def otp_config() -> dict:
    return {
        "email_otp_enabled": settings.email_otp_enabled,
        "provider": settings.email_provider,
        "ttl_minutes": settings.OTP_TTL_MINUTES,
    }


@router.post("/send-otp")
def send_email_otp(payload: SendOtpRequest) -> dict:
    clean_purpose = (payload.purpose or "signup").strip().lower()
    if clean_purpose not in ("signup", "reset", "login"):
        raise HTTPException(status_code=400, detail="Invalid OTP purpose.")

    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot use public OTP flows.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=400, detail="Invalid role.")

    clean_email = _validate_email_address(payload.email)

    existing = fetch_one(
        "SELECT id, name, role, status FROM users WHERE LOWER(email) = %s",
        (clean_email,),
    )
    recipient_name = payload.name.strip()
    if clean_purpose == "signup":
        if existing:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists. Try logging in instead.",
            )
    elif clean_purpose in ("reset", "login"):
        if not existing:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No account found with that email.",
            )
        if existing["role"] == "admin":
            raise HTTPException(status_code=403, detail="Admin accounts cannot use public OTP flows.")
        if existing["role"] != clean_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This email is registered as a {existing['role'].title()} account. Switch to the {existing['role'].title()} tab.",
            )
        if existing["status"] != "active":
            raise HTTPException(status_code=403, detail="This account is currently suspended.")
        recipient_name = recipient_name or str(existing.get("name") or "")

    if not settings.email_otp_enabled:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Email OTP sender is not configured yet. Add BREVO_API_KEY (with EMAIL_FROM) or SMTP_USER + SMTP_PASS in Render Environment.",
        )

    now = _utcnow_naive()
    recent = fetch_one(
        """
        SELECT id, created_at
        FROM email_otps
        WHERE email = %s AND purpose = %s AND used_at IS NULL
        ORDER BY id DESC
        LIMIT 1
        """,
        (clean_email, clean_purpose),
    )
    if recent and recent.get("created_at"):
        created_dt = _normalize_dt(recent["created_at"])
        if created_dt:
            elapsed = (now - created_dt).total_seconds()
            if 0 <= elapsed < _OTP_COOLDOWN_SECONDS:
                wait_sec = int(_OTP_COOLDOWN_SECONDS - elapsed) + 1
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail=f"Please wait {wait_sec}s before requesting another OTP.",
                )

    otp_code = f"{secrets.randbelow(1_000_000):06d}"
    try:
        send_otp_email(clean_email, otp_code, purpose=clean_purpose, recipient_name=recipient_name)
    except EmailDeliveryError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    expires_str = (now + timedelta(minutes=settings.OTP_TTL_MINUTES)).strftime("%Y-%m-%d %H:%M:%S")
    execute(
        "UPDATE email_otps SET used_at = %s WHERE email = %s AND purpose = %s AND used_at IS NULL",
        (now_str, clean_email, clean_purpose),
    )
    execute(
        """
        INSERT INTO email_otps (email, purpose, code_hash, verify_token, attempts, expires_at, created_at)
        VALUES (%s, %s, %s, '', 0, %s, %s)
        """,
        (
            clean_email,
            clean_purpose,
            _hash_otp_code(clean_email, clean_purpose, otp_code),
            expires_str,
            now_str,
        ),
    )
    return {
        "ok": True,
        "message": f"6-digit OTP sent to {clean_email}. Check your inbox (and spam folder).",
        "expires_in_minutes": settings.OTP_TTL_MINUTES,
        "cooldown_seconds": _OTP_COOLDOWN_SECONDS,
    }


def _verify_otp_code_row(clean_email: str, clean_purpose: str, raw_otp: str) -> tuple[dict, datetime]:
    """Validate an active 6-digit OTP code against MySQL with expiry and attempt limits."""
    clean_otp = re.sub(r"\D+", "", raw_otp or "")
    if len(clean_otp) != 6:
        raise HTTPException(status_code=400, detail="Enter the 6-digit OTP code from your email.")

    row = fetch_one(
        """
        SELECT id, code_hash, attempts, expires_at, verified_at, verify_token
        FROM email_otps
        WHERE email = %s AND purpose = %s AND used_at IS NULL
        ORDER BY id DESC
        LIMIT 1
        """,
        (clean_email, clean_purpose),
    )
    if not row:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active OTP found for this email. Click Send OTP first.",
        )

    now = _utcnow_naive()
    expires_dt = _normalize_dt(row.get("expires_at"))
    if not expires_dt or now > expires_dt:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="OTP has expired. Please click Resend OTP to get a new code.",
        )

    attempts = int(row.get("attempts") or 0)
    if attempts >= _OTP_MAX_ATTEMPTS:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many wrong OTP attempts. Please request a new code.",
        )

    if not _verify_otp_hash(clean_email, clean_purpose, clean_otp, row["code_hash"]):
        new_attempts = attempts + 1
        execute("UPDATE email_otps SET attempts = %s WHERE id = %s", (new_attempts, row["id"]))
        remaining = max(0, _OTP_MAX_ATTEMPTS - new_attempts)
        hint = f"{remaining} attempt{'s' if remaining == 1 else ''} left." if remaining else "Request a new OTP."
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Incorrect OTP code. {hint}",
        )
    return row, now


@router.post("/verify-otp")
def verify_email_otp(payload: VerifyOtpRequest) -> dict:
    clean_purpose = (payload.purpose or "signup").strip().lower()
    if clean_purpose not in ("signup", "reset", "login"):
        raise HTTPException(status_code=400, detail="Invalid OTP purpose.")
    clean_email = _validate_email_address(payload.email)
    row, now = _verify_otp_code_row(clean_email, clean_purpose, payload.otp)

    verify_token = (row.get("verify_token") or "").strip() or secrets.token_urlsafe(32)
    execute(
        "UPDATE email_otps SET verify_token = %s, verified_at = %s WHERE id = %s",
        (verify_token, now.strftime("%Y-%m-%d %H:%M:%S"), row["id"]),
    )
    return {
        "ok": True,
        "verified": True,
        "email": clean_email,
        "otp_token": verify_token,
        "message": "Email verified successfully!",
    }


@router.post("/login-otp")
def login_with_otp(payload: LoginOtpRequest) -> dict:
    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin portal login is disabled publicly. Admin access is provisioned directly via SQL.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role.")

    clean_email = _validate_email_address(payload.email)
    user = fetch_one(
        "SELECT id, name, email, role, status FROM users WHERE LOWER(email) = %s",
        (clean_email,),
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No account found with that email.",
        )
    if user["role"] == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot sign in through the public portal.",
        )
    if user["role"] != clean_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This email is registered as a {user['role'].title()} account. Switch to the {user['role'].title()} tab.",
        )
    if user["status"] != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently suspended.",
        )

    row, now = _verify_otp_code_row(clean_email, "login", payload.otp)
    now_str = now.strftime("%Y-%m-%d %H:%M:%S")
    execute(
        "UPDATE email_otps SET verified_at = COALESCE(verified_at, %s), used_at = %s WHERE id = %s",
        (now_str, now_str, row["id"]),
    )
    execute("UPDATE users SET email_verified = 1 WHERE id = %s", (user["id"],))

    token = create_session_token(int(user["id"]), user["role"])
    cal_done = resolve_student_calibration_completed(int(user["id"])) if user["role"] == "student" else True
    return {
        "token": token,
        "user": {
            "id": int(user["id"]),
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "calibration_completed": cal_done,
        },
    }


@router.post("/guest")
def guest_login(payload: Optional[GuestAuthRequest] = None) -> dict:
    """Create a temporary Student Guest session for instant dashboard preview & AMPRIORA Bridge access."""
    raw_name = (payload.name if payload else "") or ""
    clean_name = raw_name.strip()[:80] or "Guest Explorer"

    # Best-effort cleanup of stale guest accounts older than 24 hours
    try:
        stale_rows = fetch_all(
            "SELECT id FROM users WHERE email LIKE %s AND created_at < DATE_SUB(UTC_TIMESTAMP(), INTERVAL 24 HOUR) LIMIT 25",
            ("%@guest.ampriora.local",),
        )
        for sr in stale_rows:
            sid = int(sr["id"])
            execute("DELETE FROM auth_sessions WHERE user_id = %s", (sid,))
            execute("DELETE FROM users WHERE id = %s", (sid,))
    except Exception:
        pass

    guest_email = f"guest.{secrets.token_hex(4)}@guest.ampriora.local"
    pw_hash = hash_password(secrets.token_urlsafe(24))
    user_id = execute(
        "INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES (%s, %s, %s, %s, %s, %s)",
        (clean_name, guest_email, pw_hash, "student", "active", 1),
    )
    execute(
        """
        INSERT INTO student_profiles
            (user_id, handle, university, headline, bio, target_company_id, weekly_study_hours, xp, streak_days, calibration_completed, links_json)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            user_id,
            f"guest-{secrets.token_hex(3)}",
            "",
            "Guest Explorer · Temporary Session",
            "",
            "",
            10,
            150,
            1,
            1,
            json.dumps({"is_guest": True}),
        ),
    )
    token = create_session_token(user_id, "student")
    return {
        "token": token,
        "is_guest": True,
        "user": {
            "id": user_id,
            "name": clean_name,
            "email": guest_email,
            "role": "student",
            "is_guest": True,
            "calibration_completed": True,
        },
    }


@router.post("/login")
def login(payload: LoginRequest) -> dict:
    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin portal login is disabled publicly. Admin access is provisioned directly via SQL.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role.")

    clean_email = payload.email.strip().lower()
    user = fetch_one(
        "SELECT id, name, email, password_hash, role, status FROM users WHERE LOWER(email) = %s",
        (clean_email,),
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No account found with that email.",
        )
    if user["role"] == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot sign in through the public portal.",
        )
    if user["role"] != clean_role:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"This email is registered as a {user['role'].title()} account. Switch to the {user['role'].title()} tab or create a {clean_role.title()} account.",
        )
    if user["status"] != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This account is currently suspended.",
        )
    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect password.",
        )

    token = create_session_token(int(user["id"]), user["role"])
    cal_done = resolve_student_calibration_completed(int(user["id"])) if user["role"] == "student" else True
    return {
        "token": token,
        "user": {
            "id": int(user["id"]),
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
            "calibration_completed": cal_done,
        },
    }


@router.post("/admin-login")
def admin_login(payload: AdminLoginRequest) -> dict:
    """Private founder-only login guarded by server ADMIN_ACCESS_KEY + SQL admin credentials."""
    if not settings.ADMIN_ACCESS_KEY:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="ADMIN_ACCESS_KEY is not set on the server yet. Add it in Render Environment Variables.",
        )
    if not hmac.compare_digest(payload.access_key.strip(), settings.ADMIN_ACCESS_KEY):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Invalid Admin Access Key.",
        )

    clean_email = payload.email.strip().lower()
    user = fetch_one(
        "SELECT id, name, email, password_hash, role, status FROM users WHERE LOWER(email) = %s AND role = 'admin'",
        (clean_email,),
    )
    if not user:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="No admin account found with that email.",
        )
    if user["status"] != "active":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This admin account is inactive.",
        )
    if not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect admin password.",
        )

    token = create_session_token(int(user["id"]), "admin")
    return {
        "token": token,
        "user": {
            "id": int(user["id"]),
            "name": user["name"],
            "email": user["email"],
            "role": "admin",
            "calibration_completed": True,
        },
    }


def _verify_google_id_token(credential: str, expected_client_id: str) -> dict:
    """Verify a Google Identity Services ID token server-side and return claims."""
    try:
        from google.auth.transport import requests as g_requests  # type: ignore
        from google.oauth2 import id_token as g_id_token  # type: ignore

        claims = g_id_token.verify_oauth2_token(
            credential, g_requests.Request(), expected_client_id
        )
        return dict(claims)
    except ImportError:
        pass
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Invalid Google sign-in token: {exc}",
        ) from exc

    resp_status = 0
    claims: dict = {}
    try:
        resp = requests.get(
            "https://oauth2.googleapis.com/tokeninfo",
            params={"id_token": credential},
            timeout=10,
        )
        resp_status = resp.status_code
        if resp_status == 200:
            claims = resp.json()
    except requests.exceptions.SSLError:
        # Windows antivirus/HTTPS scanners inject a Windows Trusted Root CA not in certifi;
        # fall back to urllib with Windows system SSL store (full cert verification intact).
        import ssl
        import urllib.error
        import urllib.parse
        import urllib.request

        url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": credential})
        ctx = ssl.create_default_context()
        try:
            with urllib.request.urlopen(url, context=ctx, timeout=10) as uresp:
                resp_status = int(uresp.status)
                claims = json.loads(uresp.read().decode("utf-8"))
        except urllib.error.HTTPError as herr:
            resp_status = int(herr.code)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="Unable to reach Google verification service right now.",
            ) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Unable to reach Google verification service right now.",
        ) from exc

    if resp_status != 200:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google token verification failed or expired.",
        )
    if claims.get("aud") != expected_client_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google token audience does not match this AMPRIORA Client ID.",
        )
    if claims.get("iss") not in ("accounts.google.com", "https://accounts.google.com"):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token issuer.",
        )
    if str(claims.get("email_verified")).lower() != "true":
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Google account email is not verified.",
        )
    try:
        if int(claims.get("exp", 0)) < int(time.time()):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Google session expired. Please click Continue with Google again.",
            )
    except (TypeError, ValueError):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid Google token expiration.",
        )
    return claims


@router.get("/google-config")
def google_auth_config() -> dict:
    return {
        "enabled": bool(settings.GOOGLE_CLIENT_ID),
        "client_id": settings.GOOGLE_CLIENT_ID,
    }


@router.post("/google")
def google_login(payload: GoogleAuthRequest) -> dict:
    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin portal login is disabled publicly. Admin access is provisioned directly via SQL.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role.")

    if not settings.GOOGLE_CLIENT_ID:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Google Sign-In is not configured yet. Add GOOGLE_CLIENT_ID in backend/.env.",
        )

    claims = _verify_google_id_token(payload.credential, settings.GOOGLE_CLIENT_ID)
    clean_email = str(claims.get("email") or "").strip().lower()
    if not clean_email or "@" not in clean_email:
        raise HTTPException(status_code=400, detail="Google account did not return an email address.")
    clean_name = str(claims.get("name") or clean_email.split("@")[0]).strip()[:160]
    avatar_url = str(claims.get("picture") or "").strip()[:500]

    user = fetch_one(
        "SELECT id, name, email, role, status FROM users WHERE LOWER(email) = %s",
        (clean_email,),
    )
    is_new_user = False
    if user:
        if user["role"] == "admin":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Admin accounts cannot sign in through the public portal.",
            )
        if user["role"] != clean_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"This email is registered as a {user['role'].title()} account. Switch to the {user['role'].title()} tab or use a different Google account.",
            )
        if user["status"] != "active":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="This account is currently suspended.",
            )
        user_id = int(user["id"])
        resolved_name = user["name"]
        execute("UPDATE users SET email_verified = 1 WHERE id = %s", (user_id,))
        if clean_name and clean_name.strip().lower() != (resolved_name or "").strip().lower():
            execute("UPDATE users SET name = %s WHERE id = %s", (clean_name, user_id))
            execute("UPDATE student_profiles SET handle = %s WHERE user_id = %s", (_slugify(clean_name), user_id))
            resolved_name = clean_name
    else:
        is_new_user = True
        pw_hash = hash_password(secrets.token_urlsafe(32))
        user_id = execute(
            "INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES (%s, %s, %s, %s, %s, %s)",
            (clean_name, clean_email, pw_hash, clean_role, "active", 1),
        )
        handle = _slugify(clean_name)
        links_seed: dict = {}
        if avatar_url:
            links_seed["avatar"] = avatar_url
        if clean_role in ("mentor", "recruiter"):
            links_seed.update(
                {
                    "verification_status": "pending",
                    "email_domain_type": _email_domain_type(clean_email),
                }
            )
        default_headline = (
            "Mentor · Pending Verification"
            if clean_role == "mentor"
            else "Recruiter · Pending Verification"
            if clean_role == "recruiter"
            else "Student · AMPRIORA Member"
        )
        execute(
            """
            INSERT INTO student_profiles
                (user_id, handle, university, headline, bio, target_company_id, weekly_study_hours, xp, streak_days, links_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                handle,
                "",
                default_headline,
                "",
                "",
                10,
                150,
                1,
                json.dumps(links_seed),
            ),
        )
        resolved_name = clean_name

    token = create_session_token(user_id, clean_role)
    cal_done = resolve_student_calibration_completed(user_id) if clean_role == "student" else True
    return {
        "token": token,
        "is_new_user": is_new_user,
        "user": {
            "id": user_id,
            "name": resolved_name,
            "email": clean_email,
            "role": clean_role,
            "calibration_completed": cal_done,
        },
    }


@router.post("/signup", status_code=status.HTTP_201_CREATED)
def signup(payload: SignupRequest) -> dict:
    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin signup is disabled. Admin accounts must be provisioned directly in SQL.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid role.")

    clean_email = _validate_email_address(payload.email)
    existing = fetch_one("SELECT id FROM users WHERE LOWER(email) = %s", (clean_email,))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    email_verified_flag = 0
    if settings.email_otp_enabled:
        _consume_verified_otp_token(clean_email, "signup", payload.otp_token)
        email_verified_flag = 1

    pw_hash = hash_password(payload.password)
    user_id = execute(
        "INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES (%s, %s, %s, %s, %s, %s)",
        (payload.name.strip(), clean_email, pw_hash, clean_role, "active", email_verified_flag),
    )

    handle = _slugify(payload.name)
    links_seed: dict = {}
    mentor_ver_status = "verified"
    if clean_role in ("mentor", "recruiter"):
        domain_type = _email_domain_type(clean_email)
        # Newly registered mentors & recruiters stay pending until Admin approves proof.
        mentor_ver_status = "pending"
        links_seed.update(
            {
                "verification_status": mentor_ver_status,
                "email_domain_type": domain_type,
                "org": payload.university.strip()[:160],
                "proof_url": payload.proof_url.strip()[:300],
                "years_exp": payload.years_exp.strip()[:60],
                "verification_note": payload.verification_note.strip()[:500],
            }
        )

    initial_cal_done = 1 if (clean_role != "student" or (payload.onboarding_mode or "").strip().lower() == "manual") else 0
    execute(
        """
        INSERT INTO student_profiles
            (user_id, handle, university, headline, bio, target_company_id, weekly_study_hours, xp, streak_days, calibration_completed, links_json)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            user_id,
            handle,
            payload.university.strip(),
            payload.headline.strip() or f"{clean_role.title()} · AMPRIORA Member",
            payload.bio.strip(),
            payload.target_company_id.strip(),
            10,
            150,
            1,
            initial_cal_done,
            json.dumps(links_seed),
        ),
    )

    for skill_name in payload.skills:
        clean_skill = str(skill_name).strip()
        if clean_skill:
            execute(
                """
                INSERT IGNORE INTO user_skills (user_id, name, level, category, verified)
                VALUES (%s, %s, %s, %s, %s)
                """,
                (user_id, clean_skill[:150], 68, "Extracted", 0),
            )

    if payload.project_title.strip():
        execute(
            """
            INSERT INTO profile_items (user_id, item_type, external_id, title, subtitle, description)
            VALUES (%s, 'project', %s, %s, %s, %s)
            """,
            (
                user_id,
                f"proj-{user_id}-1",
                payload.project_title.strip(),
                ", ".join(payload.skills[:3]),
                "Built and added during AMPRIORA onboarding.",
            ),
        )

    token = create_session_token(user_id, clean_role)
    return {
        "token": token,
        "user": {
            "id": user_id,
            "name": payload.name.strip(),
            "email": clean_email,
            "role": clean_role,
            "verification_status": mentor_ver_status if clean_role in ("mentor", "recruiter") else "verified",
            "calibration_completed": bool(initial_cal_done),
        },
    }


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest) -> dict:
    clean_role = (payload.role or "student").strip().lower()
    if clean_role == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin passwords cannot be reset through the public portal.",
        )
    if clean_role not in ("student", "mentor", "recruiter"):
        raise HTTPException(status_code=400, detail="Invalid role.")

    clean_email = payload.email.strip().lower()
    user = fetch_one(
        "SELECT id, name, role, status FROM users WHERE LOWER(email) = %s",
        (clean_email,),
    )
    if not user or user["role"] != clean_role:
        raise HTTPException(status_code=404, detail="No matching account found for that email and role.")
    if user["role"] == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts cannot be reset publicly.")
    if user["status"] != "active":
        raise HTTPException(status_code=403, detail="This account is suspended.")

    if settings.email_otp_enabled:
        _consume_verified_otp_token(clean_email, "reset", payload.otp_token)
    else:
        reg_clean = re.sub(r"\s+", " ", (payload.registered_name or "").strip().lower())
        db_clean = re.sub(r"\s+", " ", (user.get("name") or "").strip().lower())
        if not reg_clean or reg_clean != db_clean:
            raise HTTPException(
                status_code=401,
                detail="Registered full name does not match this account.",
            )

    new_hash = hash_password(payload.new_password)
    if settings.email_otp_enabled:
        execute(
            "UPDATE users SET password_hash = %s, email_verified = 1 WHERE id = %s",
            (new_hash, user["id"]),
        )
    else:
        execute("UPDATE users SET password_hash = %s WHERE id = %s", (new_hash, user["id"]))
    execute("DELETE FROM auth_sessions WHERE user_id = %s", (user["id"],))
    return {"ok": True, "message": "Password reset successfully. You can log in now."}


@router.post("/change-password")
def change_password(
    payload: ChangePasswordRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    if str(user.get("email") or "").lower().endswith("@guest.ampriora.local"):
        raise HTTPException(status_code=403, detail="Guest sessions do not have a password. Create a free account instead.")
    if user.get("role") == "admin":
        raise HTTPException(status_code=403, detail="Admin password changes are restricted to SQL console.")
    row = fetch_one("SELECT id, password_hash FROM users WHERE id = %s", (user["id"],))
    if not row or not verify_password(payload.current_password, row["password_hash"]):
        raise HTTPException(status_code=401, detail="Current password is incorrect.")
    new_hash = hash_password(payload.new_password)
    execute("UPDATE users SET password_hash = %s WHERE id = %s", (new_hash, user["id"]))
    return {"ok": True}


@router.delete("/account")
@router.post("/delete-account")
def delete_own_account(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") == "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin accounts cannot be deleted via the public UI.",
        )
    uid = int(user["id"])
    clean_email = str(user.get("email") or "").strip().lower()
    try:
        # Detach optional foreign keys or non-cascading references before deleting the user row
        for sql, params in [
            ("UPDATE opportunities SET posted_by_user_id = NULL WHERE posted_by_user_id = %s", (uid,)),
            ("UPDATE mentor_sessions SET mentor_user_id = NULL WHERE mentor_user_id = %s", (uid,)),
            ("UPDATE custom_sprints SET created_by_user_id = NULL WHERE created_by_user_id = %s", (uid,)),
            ("UPDATE admin_announcements SET author_user_id = NULL WHERE author_user_id = %s", (uid,)),
            ("DELETE FROM auth_sessions WHERE user_id = %s", (uid,)),
            ("DELETE FROM proctor_audit_logs WHERE user_id = %s", (uid,)),
            ("DELETE FROM ai_request_logs WHERE user_id = %s", (uid,)),
            ("DELETE FROM ai_resume_feedback WHERE user_id = %s", (uid,)),
            ("DELETE FROM ai_coach_feedback WHERE user_id = %s", (uid,)),
        ]:
            try:
                execute(sql, params)
            except Exception:
                pass
        if clean_email:
            try:
                execute("DELETE FROM email_otps WHERE LOWER(email) = %s", (clean_email,))
            except Exception:
                pass
        execute("DELETE FROM users WHERE id = %s", (uid,))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Database could not delete this account cleanly: {exc}",
        ) from exc
    return {"ok": True, "deleted_email": user.get("email", "")}


@router.post("/logout")
def logout(user: Optional[dict] = Depends(get_optional_user)) -> dict:
    if user and user.get("token"):
        revoke_session_token(user["token"])
    if user and str(user.get("email") or "").lower().endswith("@guest.ampriora.local"):
        try:
            uid = int(user["id"])
            execute("DELETE FROM auth_sessions WHERE user_id = %s", (uid,))
            execute("DELETE FROM users WHERE id = %s", (uid,))
        except Exception:
            pass
    return {"ok": True}


@router.get("/me")
def me(user: dict = Depends(get_current_user)) -> dict:
    profile = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],))
    skills = fetch_all(
        "SELECT name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY level DESC",
        (user["id"],),
    )
    return {
        "user": {
            "id": user["id"],
            "name": user["name"],
            "email": user["email"],
            "role": user["role"],
        },
        "profile": profile,
        "skills": skills,
    }
