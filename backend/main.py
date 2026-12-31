"""AMPRIORA FastAPI Backend — Python + MySQL + Google Gemini & Groq/xAI Grok."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from config import FRONTEND_DIR, settings
from database import check_connection, init_database
from routes.ai import router as ai_router
from routes.auth import router as auth_router
from routes.live import router as live_router
from routes.platform import router as platform_router
from routes.student import router as student_router


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_database()
    yield


app = FastAPI(
    title="AMPRIORA API",
    version="2.0.0",
    description="Python + MySQL backend with Google Gemini and Groq/xAI Grok AI coaching.",
    lifespan=lifespan,
)

app.add_middleware(GZipMiddleware, minimum_size=800)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def disable_static_cache(request: Request, call_next):
    path = request.url.path or ""
    if path.startswith("/images/gallery/"):
        return JSONResponse(
            status_code=403,
            content={"detail": "Direct access or download of Group Gallery photos is disabled."},
        )
    response = await call_next(request)
    if not path.startswith("/api/"):
        is_versioned_asset = (
            bool(request.query_params.get("v"))
            and (path.startswith("/js/") or path.startswith("/css/"))
        )
        is_icon = path.startswith("/favicon")
        if is_versioned_asset or is_icon:
            response.headers["Cache-Control"] = "public, max-age=604800"
        else:
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"
    return response


@app.get("/api/health")
def health_check() -> dict:
    db_status = {"connected": False}
    try:
        db_status = check_connection()
    except Exception as exc:
        db_status = {"connected": False, "error": str(exc)}

    return {
        "status": "ok" if db_status.get("connected") else "degraded",
        "database": db_status,
        "ai": {
            "gemini_configured": bool(settings.GEMINI_API_KEY),
            "gemini_model": settings.GEMINI_MODEL,
            "grok_or_groq_configured": bool(settings.GROK_API_KEY),
            "grok_flavor": settings.grok_flavor,
            "grok_model": settings.resolved_grok_model if settings.GROK_API_KEY else "",
        },
    }


app.include_router(auth_router)
app.include_router(student_router)
app.include_router(platform_router)
app.include_router(ai_router)
app.include_router(live_router)

if FRONTEND_DIR.exists():
    @app.get("/u/{slug}", include_in_schema=False)
    @app.get("/u/{slug}/", include_in_schema=False)
    def serve_public_portfolio(slug: str):
        portfolio_page = FRONTEND_DIR / "u.html"
        target = portfolio_page if portfolio_page.exists() else (FRONTEND_DIR / "index.html")
        return FileResponse(str(target))

    @app.get("/", include_in_schema=False)
    def serve_loading_entry():
        loading_page = FRONTEND_DIR / "loading.html"
        target = loading_page if loading_page.exists() else (FRONTEND_DIR / "index.html")
        return FileResponse(str(target))

    app.mount("/", StaticFiles(directory=str(FRONTEND_DIR), html=True), name="frontend")
