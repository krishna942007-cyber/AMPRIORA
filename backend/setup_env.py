"""Interactive configuration wizard for AMPRIORA SQL + Gemini + Groq/Grok (.env)."""

from __future__ import annotations

import sys
from pathlib import Path

from dotenv import dotenv_values

from config import ENV_PATH, settings
from database import init_database


def _clean_value(raw: str) -> str:
    """Strip null bytes, newlines, and surrounding whitespace from console input."""
    return "".join(ch for ch in (raw or "") if ord(ch) >= 32 and ch != "\x7f").strip()


def _ask(label: str, current: str = "", secret: bool = False) -> str:
    clean_cur = _clean_value(current)
    if secret and clean_cur:
        hint = "(already set — press Enter to keep, or paste new value)"
    elif clean_cur:
        hint = f"[{clean_cur}]"
    else:
        hint = "(optional — press Enter to skip)"

    # Use standard input() so Ctrl+V / right-click paste in PowerShell works cleanly without \x00 bytes
    raw = input(f"{label} {hint}: ")
    cleaned = _clean_value(raw)
    return cleaned if cleaned else clean_cur


def write_env_file(values: dict[str, str], target: Path = ENV_PATH) -> None:
    def _val(key: str, default: str = "") -> str:
        return _clean_value(values.get(key, default)) or default

    lines = [
        "# AMPRIORA Backend Environment Configuration",
        f"MYSQL_HOST={_val('MYSQL_HOST', '127.0.0.1')}",
        f"MYSQL_PORT={_val('MYSQL_PORT', '3306')}",
        f"MYSQL_USER={_val('MYSQL_USER', 'root')}",
        f"MYSQL_PASSWORD={_clean_value(values.get('MYSQL_PASSWORD', ''))}",
        f"MYSQL_DATABASE={_val('MYSQL_DATABASE', 'ampriora')}",
        f"GEMINI_API_KEY={_clean_value(values.get('GEMINI_API_KEY', ''))}",
        f"GEMINI_MODEL={_val('GEMINI_MODEL', 'gemini-2.5-flash')}",
        f"GROK_API_KEY={_clean_value(values.get('GROK_API_KEY', ''))}",
        f"GROK_MODEL={_clean_value(values.get('GROK_MODEL', ''))}",
        f"GROK_BASE_URL={_clean_value(values.get('GROK_BASE_URL', ''))}",
        f"GOOGLE_CLIENT_ID={_clean_value(values.get('GOOGLE_CLIENT_ID', ''))}",
        f"BACKEND_HOST={_val('BACKEND_HOST', '127.0.0.1')}",
        f"BACKEND_PORT={_val('BACKEND_PORT', '8000')}",
    ]
    target.write_text("\n".join(lines) + "\n", encoding="utf-8")


def run_setup(fresh_db: bool = False) -> bool:
    existing: dict[str, str] = {}
    if ENV_PATH.exists():
        raw_env = ENV_PATH.read_text(encoding="utf-8", errors="ignore")
        if "\x00" in raw_env:
            ENV_PATH.write_text(raw_env.replace("\x00", ""), encoding="utf-8")
        existing = {k: _clean_value(v or "") for k, v in dotenv_values(ENV_PATH).items()}

    print("\n=== AMPRIORA Backend Setup (Python + MySQL + Gemini & Groq/Grok) ===")
    print("Tip: Paste keys normally (Ctrl+V or right-click). Leave blank to keep existing/skip.\n")

    values = {
        "MYSQL_HOST": _ask("MySQL Host", existing.get("MYSQL_HOST", "127.0.0.1")),
        "MYSQL_PORT": _ask("MySQL Port", existing.get("MYSQL_PORT", "3306")),
        "MYSQL_USER": _ask("MySQL User", existing.get("MYSQL_USER", "root")),
        "MYSQL_PASSWORD": _ask("MySQL Password", existing.get("MYSQL_PASSWORD", ""), secret=True),
        "MYSQL_DATABASE": _ask("MySQL Database Name", existing.get("MYSQL_DATABASE", "ampriora")),
        "GEMINI_API_KEY": _ask("Google Gemini API Key", existing.get("GEMINI_API_KEY", ""), secret=True),
        "GEMINI_MODEL": existing.get("GEMINI_MODEL", "gemini-2.5-flash") or "gemini-2.5-flash",
        "GROK_API_KEY": _ask("Groq (gsk_...) or xAI Grok (xai-...) API Key", existing.get("GROK_API_KEY", ""), secret=True),
        "GROK_MODEL": existing.get("GROK_MODEL", ""),
        "GROK_BASE_URL": existing.get("GROK_BASE_URL", ""),
        "GOOGLE_CLIENT_ID": _ask(
            "Google OAuth Client ID (for Sign in with Google)",
            existing.get("GOOGLE_CLIENT_ID", settings.GOOGLE_CLIENT_ID),
        ),
        "BACKEND_HOST": existing.get("BACKEND_HOST", "127.0.0.1") or "127.0.0.1",
        "BACKEND_PORT": existing.get("BACKEND_PORT", "8000") or "8000",
    }

    write_env_file(values)
    settings.reload(override=True)
    print(f"\nSaved clean configuration to {ENV_PATH}")

    try:
        init_database(drop_existing=fresh_db)
        print(f"MySQL connected and schema initialized cleanly on database '{settings.MYSQL_DATABASE}'!")
        return True
    except Exception as exc:
        print(f"\nMySQL connection failed: {exc}")
        print("Tip: If old tables from an earlier run are conflicting, run: python setup_env.py --fresh")
        return False


if __name__ == "__main__":
    fresh_flag = "--fresh" in sys.argv[1:]
    raise SystemExit(0 if run_setup(fresh_db=fresh_flag) else 1)
