"""Application configuration loaded safely from backend/.env."""

from __future__ import annotations

import os
from pathlib import Path
from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent
FRONTEND_DIR = BACKEND_DIR.parent / "ampriora"
ENV_PATH = BACKEND_DIR / ".env"

if ENV_PATH.exists():
    # Guard against Windows getpass null bytes written into .env
    raw_env = ENV_PATH.read_text(encoding="utf-8", errors="ignore")
    if "\x00" in raw_env:
        ENV_PATH.write_text(raw_env.replace("\x00", ""), encoding="utf-8")
    load_dotenv(dotenv_path=ENV_PATH, override=False)


DEFAULT_GOOGLE_CLIENT_ID = "184310345877-q3umnmk57fhv9kdk4mbd6f95ujq9lspg.apps.googleusercontent.com"


def _safe_int(raw: str | None, default: int) -> int:
    try:
        return int(str(raw or "").strip())
    except (TypeError, ValueError):
        return default


def _clean_env(name: str, default: str = "") -> str:
    return str(os.getenv(name, default) or "").strip()


class Settings:
    """Strongly-typed runtime settings for database, AI keys, and server."""

    def __init__(self) -> None:
        self.reload()

    def reload(self, override: bool = False) -> None:
        if ENV_PATH.exists():
            raw_env = ENV_PATH.read_text(encoding="utf-8", errors="ignore")
            if "\x00" in raw_env:
                ENV_PATH.write_text(raw_env.replace("\x00", ""), encoding="utf-8")
            load_dotenv(dotenv_path=ENV_PATH, override=override)

        self.MYSQL_HOST: str = _clean_env("MYSQL_HOST", "127.0.0.1") or "127.0.0.1"
        self.MYSQL_PORT: int = _safe_int(os.getenv("MYSQL_PORT"), 3306)
        self.MYSQL_USER: str = _clean_env("MYSQL_USER", "root") or "root"
        self.MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD", "")
        self.MYSQL_DATABASE: str = _clean_env("MYSQL_DATABASE", "ampriora") or "ampriora"
        raw_ssl = _clean_env("MYSQL_SSL", "").lower()
        if raw_ssl in ("1", "true", "yes", "require"):
            self.MYSQL_SSL: bool = True
        elif raw_ssl in ("0", "false", "no", "disable"):
            self.MYSQL_SSL = False
        else:
            self.MYSQL_SSL = (
                self.MYSQL_PORT == 4000
                or ".tidbcloud.com" in self.MYSQL_HOST.lower()
                or ".aivencloud.com" in self.MYSQL_HOST.lower()
            )
        self.MYSQL_SSL_CA: str = _clean_env("MYSQL_SSL_CA")

        self.GEMINI_API_KEY: str = _clean_env("GEMINI_API_KEY") or _clean_env("GOOGLE_API_KEY")
        self.GEMINI_MODEL: str = _clean_env("GEMINI_MODEL", "gemini-2.5-flash") or "gemini-2.5-flash"

        # Support either GROK_API_KEY or GROQ_API_KEY seamlessly
        self.GROK_API_KEY: str = _clean_env("GROK_API_KEY") or _clean_env("GROQ_API_KEY")
        self.GROK_BASE_URL: str = _clean_env("GROK_BASE_URL")
        self.GROK_MODEL: str = _clean_env("GROK_MODEL")

        self.GOOGLE_CLIENT_ID: str = _clean_env("GOOGLE_CLIENT_ID", DEFAULT_GOOGLE_CLIENT_ID) or DEFAULT_GOOGLE_CLIENT_ID
        self.ADMIN_ACCESS_KEY: str = _clean_env("ADMIN_ACCESS_KEY")
        self.TURN_SERVER_URL: str = _clean_env("TURN_SERVER_URL")
        self.TURN_USERNAME: str = _clean_env("TURN_USERNAME")
        self.TURN_CREDENTIAL: str = _clean_env("TURN_CREDENTIAL")

        # Email OTP delivery providers (Google Apps Script Gmail relay, Brevo API, Resend API, or SMTP)
        self.APPS_SCRIPT_EMAIL_URL: str = _clean_env("APPS_SCRIPT_EMAIL_URL")
        self.APPS_SCRIPT_EMAIL_SECRET: str = _clean_env("APPS_SCRIPT_EMAIL_SECRET")
        self.BREVO_API_KEY: str = _clean_env("BREVO_API_KEY")
        self.RESEND_API_KEY: str = _clean_env("RESEND_API_KEY")
        self.SMTP_HOST: str = _clean_env("SMTP_HOST", "smtp.gmail.com") or "smtp.gmail.com"
        self.SMTP_PORT: int = _safe_int(os.getenv("SMTP_PORT"), 587)
        self.SMTP_USER: str = _clean_env("SMTP_USER")
        self.SMTP_PASS: str = os.getenv("SMTP_PASS", "").strip()
        self.EMAIL_FROM: str = _clean_env("EMAIL_FROM") or self.SMTP_USER
        self.EMAIL_FROM_NAME: str = _clean_env("EMAIL_FROM_NAME", "AMPRIORA") or "AMPRIORA"
        self.OTP_TTL_MINUTES: int = max(3, min(30, _safe_int(os.getenv("OTP_TTL_MINUTES"), 10)))

        self.BACKEND_HOST: str = _clean_env("BACKEND_HOST", "127.0.0.1") or "127.0.0.1"
        self.BACKEND_PORT: int = _safe_int(os.getenv("BACKEND_PORT"), 8000)

        raw_origins = _clean_env(
            "CORS_ORIGINS",
            "http://127.0.0.1:5500,http://localhost:5500,http://127.0.0.1:8000,http://localhost:8000",
        )
        origins = [o.strip() for o in raw_origins.split(",") if o.strip()]
        render_url = _clean_env("RENDER_EXTERNAL_URL").rstrip("/")
        if render_url and render_url not in origins:
            origins.append(render_url)
        self.CORS_ORIGINS: list[str] = origins

    @property
    def grok_flavor(self) -> str:
        """Detect whether the key targets Groq Cloud (gsk_) or xAI Grok (xai-)."""
        key = self.GROK_API_KEY
        url = self.GROK_BASE_URL.lower()
        if key.startswith("gsk_") or "groq.com" in url:
            return "groq"
        if key.startswith("xai-") or "x.ai" in url:
            return "grok"
        return "groq" if key else "none"

    @property
    def resolved_grok_endpoint(self) -> str:
        if self.GROK_BASE_URL:
            base = self.GROK_BASE_URL.rstrip("/")
            return base if base.endswith("/chat/completions") else f"{base}/chat/completions"
        if self.grok_flavor == "grok":
            return "https://api.x.ai/v1/chat/completions"
        return "https://api.groq.com/openai/v1/chat/completions"

    @property
    def resolved_grok_model(self) -> str:
        if self.GROK_MODEL:
            return self.GROK_MODEL
        if self.grok_flavor == "grok":
            return "grok-2-latest"
        return "openai/gpt-oss-20b"

    @property
    def email_provider(self) -> str:
        """Return the configured Email OTP delivery backend ('apps_script' | 'brevo' | 'resend' | 'smtp' | 'none')."""
        if self.APPS_SCRIPT_EMAIL_URL:
            return "apps_script"
        if self.BREVO_API_KEY:
            return "brevo"
        if self.RESEND_API_KEY:
            return "resend"
        if self.SMTP_USER and self.SMTP_PASS:
            return "smtp"
        return "none"

    @property
    def email_otp_enabled(self) -> bool:
        return self.email_provider != "none"


settings = Settings()
