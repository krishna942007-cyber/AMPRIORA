"""AI Privacy (DPDP PII Redaction) and Per-User Sliding-Window Rate Limiting."""

from __future__ import annotations

import copy
import re
import threading
import time
from collections import deque
from typing import Any, Optional

from fastapi import HTTPException, Request

# Pre-compiled patterns for scrubbing PII before sending resume text to external LLMs
_EMAIL_RE = re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b")
_PHONE_RE = re.compile(r"(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,5}\b")
_PINCODE_RE = re.compile(r"\b[1-9]\d{5}\b")

_RATE_LOCK = threading.Lock()
_REQUEST_BUCKETS: dict[str, deque[float]] = {}

DEFAULT_WINDOW_SECONDS = 60
DEFAULT_MAX_REQUESTS = 20


def redact_pii_text(text: str) -> str:
    """Scrub emails and phone-like sequences while keeping metrics and years intact."""
    if not text:
        return ""
    cleaned = _EMAIL_RE.sub("[REDACTED_EMAIL]", str(text))

    def _phone_repl(match: re.Match[str]) -> str:
        raw = match.group(0)
        digits = re.sub(r"\D", "", raw)
        # Preserve small numbers, percentages, and 4-digit years; only redact 9-13 digit phone numbers
        if 9 <= len(digits) <= 13:
            return "[REDACTED_PHONE]"
        return raw

    cleaned = _PHONE_RE.sub(_phone_repl, cleaned)
    return cleaned


def redact_pii_from_profile(profile: dict[str, Any]) -> dict[str, Any]:
    """Return a deep copy of student profile with direct PII fields scrubbed for external LLM safety."""
    safe = copy.deepcopy(profile or {})
    for field in ("email", "phone", "mobile", "address", "location"):
        if field in safe and safe[field]:
            safe[field] = f"[REDACTED_{field.upper()}]"
    if safe.get("name"):
        safe["name"] = "[CANDIDATE]"
    if safe.get("headline"):
        safe["headline"] = redact_pii_text(str(safe["headline"]))
    if safe.get("bio"):
        safe["bio"] = redact_pii_text(str(safe["bio"]))
    for ex in safe.get("experience") or []:
        if isinstance(ex, dict) and isinstance(ex.get("bullets"), list):
            ex["bullets"] = [redact_pii_text(str(b)) for b in ex["bullets"]]
    for pr in safe.get("projects") or []:
        if isinstance(pr, dict) and pr.get("impact"):
            pr["impact"] = redact_pii_text(str(pr["impact"]))
    if isinstance(safe.get("achievements"), list):
        safe["achievements"] = [redact_pii_text(str(a)) for a in safe["achievements"]]
    return safe


def _bucket_key(user: Optional[dict], request: Optional[Request], scope: str) -> str:
    if user and user.get("id") is not None:
        return f"{scope}:user:{user['id']}"
    host = "local"
    if request and request.client and request.client.host:
        host = request.client.host
    return f"{scope}:ip:{host}"


def enforce_ai_rate_limit(
    user: Optional[dict] = None,
    request: Optional[Request] = None,
    scope: str = "ai",
    max_requests: int = DEFAULT_MAX_REQUESTS,
    window_seconds: int = DEFAULT_WINDOW_SECONDS,
) -> dict[str, int]:
    """Sliding-window per-user/IP rate limiter. Raises HTTP 429 when exhausted."""
    now = time.monotonic()
    key = _bucket_key(user, request, scope)
    with _RATE_LOCK:
        bucket = _REQUEST_BUCKETS.setdefault(key, deque())
        cutoff = now - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.popleft()
        if len(bucket) >= max_requests:
            retry_after = max(1, int(bucket[0] + window_seconds - now))
            raise HTTPException(
                status_code=429,
                detail=f"AI rate limit exceeded ({max_requests} requests / {window_seconds}s). Try again in {retry_after}s.",
                headers={"Retry-After": str(retry_after)},
            )
        bucket.append(now)
        remaining = max(0, max_requests - len(bucket))
    return {"limit": max_requests, "remaining": remaining, "window_seconds": window_seconds}


def reset_rate_limits() -> None:
    """Clear in-memory rate-limit counters (useful in automated tests)."""
    with _RATE_LOCK:
        _REQUEST_BUCKETS.clear()
