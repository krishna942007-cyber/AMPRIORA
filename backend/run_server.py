"""Single-command launcher: checks .env & MySQL, initializes schema, starts FastAPI."""

from __future__ import annotations

import sys
import uvicorn

from config import BACKEND_DIR, ENV_PATH, settings
from database import init_database
from setup_env import run_setup

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))


def main() -> int:
    if not ENV_PATH.exists():
        print("No backend/.env file found yet — starting interactive setup...\n")
        if not run_setup():
            return 1
    else:
        try:
            init_database()
        except Exception as exc:
            print("\n[AMPRIORA] Could not connect to MySQL:")
            print(f"  {exc}\n")
            print("How to fix:")
            print("  1. Make sure Windows service 'MySQL' is running.")
            print("  2. Verify MYSQL_USER and MYSQL_PASSWORD in:")
            print(f"     {ENV_PATH}")
            print("  3. Or run: python setup_env.py")
            return 1

    print(f"\nAMPRIORA Backend ready at http://{settings.BACKEND_HOST}:{settings.BACKEND_PORT}")
    print(f"API Docs:        http://{settings.BACKEND_HOST}:{settings.BACKEND_PORT}/docs")
    print(f"Health Check:    http://{settings.BACKEND_HOST}:{settings.BACKEND_PORT}/api/health\n")

    from main import app as ampriora_app

    uvicorn.run(
        ampriora_app,
        host=settings.BACKEND_HOST,
        port=settings.BACKEND_PORT,
        reload=False,
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
