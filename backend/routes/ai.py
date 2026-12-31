"""AI coaching & generation endpoints powered by Google Gemini and Groq/xAI Grok."""

from __future__ import annotations

from typing import Any, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Request, UploadFile
from fastapi.responses import PlainTextResponse
from pydantic import BaseModel, Field

from ai_guardrails import enforce_ai_rate_limit
from ai_service import generate_ai_response
from config import settings
from resume_ai import (
    analyze_ats_readability,
    analyze_jd_semantic,
    build_sft_examples,
    generate_cover_note,
    generate_interview_questions,
    generate_resume_package,
    record_resume_feedback,
)
from resume_extractor import extract_resume_text_from_bytes
from roadmap_ai import analyze_resume_and_qa_roadmap
from security import get_current_user, get_optional_user, require_roles

router = APIRouter(prefix="/api/ai", tags=["ai"])


class AICoachRequest(BaseModel):
    mode: str = "career_coach"
    prompt: str = Field(..., min_length=1, max_length=6000)
    context: str = ""
    provider: str = "auto"  # 'auto' | 'gemini' | 'grok' | 'groq'
    language: str = Field("auto", max_length=16)  # 'auto' | 'en' | 'hi'
    history: list[dict[str, str]] = Field(default_factory=list)


class AIChatHistorySaveRequest(BaseModel):
    assistant_type: str = Field("coach", max_length=16)
    session_id: str = Field(..., min_length=2, max_length=120)
    title: str = Field("New Conversation", max_length=220)
    language: str = Field("en", max_length=16)
    messages: list[dict[str, Any]] = Field(default_factory=list)


class AICoachFeedbackRequest(BaseModel):
    mode: str = Field("career_coach", max_length=80)
    prompt: str = Field(..., min_length=1, max_length=6000)
    reply: str = Field(..., min_length=1, max_length=12000)
    rating: str = Field("up", max_length=10)
    provider_used: str = Field("", max_length=40)
    model_used: str = Field("", max_length=120)


class ResumeBuildRequest(BaseModel):
    target_jd: str = Field("", max_length=8000)
    target_role: str = Field("", max_length=200)
    target_company: str = Field("", max_length=200)
    sector: str = Field("Auto", max_length=60)
    provider: str = "auto"
    profile: dict[str, Any] = Field(default_factory=dict)


class ResumeAnalyzeJDRequest(BaseModel):
    target_jd: str = Field("", max_length=8000)
    sector: str = Field("Auto", max_length=60)
    profile: dict[str, Any] = Field(default_factory=dict)


class CoverNoteRequest(BaseModel):
    target_jd: str = Field("", max_length=8000)
    target_role: str = Field("", max_length=200)
    target_company: str = Field("", max_length=200)
    sector: str = Field("Auto", max_length=60)
    tone: str = Field("cover_note", max_length=40)
    verified_proofs: list[str] = Field(default_factory=list)
    provider: str = "auto"
    profile: dict[str, Any] = Field(default_factory=dict)


class ResumeFeedbackRequest(BaseModel):
    action: str = Field("accepted", max_length=40)
    original_text: str = Field("", max_length=2000)
    suggested_text: str = Field("", max_length=2000)
    final_text: str = Field("", max_length=2000)
    sector: str = Field("Tech", max_length=80)
    target_role: str = Field("", max_length=200)
    target_company: str = Field("", max_length=200)
    source_type: str = Field("experience", max_length=40)
    mentor_rating: Optional[int] = Field(default=None, ge=1, le=5)
    provider_used: str = Field("", max_length=40)
    model_used: str = Field("", max_length=120)


class InterviewQuestionsRequest(BaseModel):
    position: str = Field("", max_length=200)
    company: str = Field("", max_length=200)
    sector: str = Field("Auto", max_length=60)
    target_jd: str = Field("", max_length=8000)
    count: int = Field(5, ge=3, le=6)
    provider: str = "auto"
    profile: dict[str, Any] = Field(default_factory=dict)


@router.get("/status")
def ai_status() -> dict:
    return {
        "gemini": {
            "configured": bool(settings.GEMINI_API_KEY),
            "model": settings.GEMINI_MODEL,
        },
        "grok_or_groq": {
            "configured": bool(settings.GROK_API_KEY),
            "flavor": settings.grok_flavor,
            "model": settings.resolved_grok_model if settings.GROK_API_KEY else "",
        },
    }


@router.post("/coach")
def ai_coach(
    payload: AICoachRequest,
    request: Request,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    quota = enforce_ai_rate_limit(user=user, request=request, scope="ai_coach", max_requests=25, window_seconds=60)
    uid = int(user["id"]) if user else None
    res = generate_ai_response(
        prompt=payload.prompt,
        mode=payload.mode,
        context=payload.context,
        provider=payload.provider,
        user_id=uid,
        history=payload.history,
        language=payload.language,
    )
    res["rate_limit"] = quota
    return res


@router.get("/history")
def get_ai_chat_history(
    assistant_type: str = "",
    user: dict = Depends(get_current_user),
) -> dict:
    import json
    from database import fetch_all

    uid = int(user["id"])
    clean_type = assistant_type.strip().lower()
    if clean_type in ("coach", "guide"):
        rows = fetch_all(
            """
            SELECT session_id, assistant_type, title, language, messages_json, updated_at, created_at
            FROM ai_chat_history
            WHERE user_id = %s AND assistant_type = %s
            ORDER BY updated_at DESC
            LIMIT 30
            """,
            (uid, clean_type),
        )
    else:
        rows = fetch_all(
            """
            SELECT session_id, assistant_type, title, language, messages_json, updated_at, created_at
            FROM ai_chat_history
            WHERE user_id = %s
            ORDER BY updated_at DESC
            LIMIT 50
            """,
            (uid,),
        )
    items = []
    for r in rows:
        raw_msgs = r.get("messages_json")
        if isinstance(raw_msgs, str):
            try:
                msgs = json.loads(raw_msgs)
            except Exception:
                msgs = []
        elif isinstance(raw_msgs, list):
            msgs = raw_msgs
        else:
            msgs = []
        items.append(
            {
                "session_id": r["session_id"],
                "assistant_type": r["assistant_type"],
                "title": r["title"],
                "language": r.get("language") or "en",
                "messages": msgs,
                "updated_at": str(r.get("updated_at") or ""),
                "created_at": str(r.get("created_at") or ""),
            }
        )
    return {"items": items}


@router.post("/history")
def save_ai_chat_history(
    payload: AIChatHistorySaveRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    import json
    from database import execute

    uid = int(user["id"])
    atype = "guide" if payload.assistant_type.strip().lower() == "guide" else "coach"
    lang = "hi" if payload.language.strip().lower().startswith("hi") else "en"
    clean_title = (payload.title or "New Conversation").strip()[:220] or "New Conversation"
    clean_msgs = []
    for m in (payload.messages or [])[-40:]:
        if not isinstance(m, dict):
            continue
        role = "assistant" if str(m.get("role") or "").strip().lower() == "assistant" else "user"
        content = str(m.get("content") or "").strip()[:12000]
        if not content:
            continue
        entry: dict[str, Any] = {"role": role, "content": content}
        if isinstance(m.get("actions"), list):
            entry["actions"] = m["actions"][:4]
        clean_msgs.append(entry)
    execute(
        """
        INSERT INTO ai_chat_history (user_id, assistant_type, session_id, title, language, messages_json)
        VALUES (%s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            title = VALUES(title),
            language = VALUES(language),
            messages_json = VALUES(messages_json)
        """,
        (uid, atype, payload.session_id.strip()[:120], clean_title, lang, json.dumps(clean_msgs, ensure_ascii=False)),
    )
    return {"ok": True, "session_id": payload.session_id}


@router.delete("/history/{session_id}")
def delete_ai_chat_history(
    session_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    from database import execute

    uid = int(user["id"])
    execute("DELETE FROM ai_chat_history WHERE user_id = %s AND session_id = %s", (uid, session_id.strip()[:120]))
    return {"ok": True}


@router.post("/coach-feedback")
def ai_coach_feedback(
    payload: AICoachFeedbackRequest,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    from database import execute

    clean_rating = "down" if str(payload.rating or "").strip().lower() in ("down", "bad", "0") else "up"
    uid = int(user["id"]) if user else None
    fid = execute(
        """
        INSERT INTO ai_coach_feedback (user_id, mode, prompt_text, reply_text, rating, provider_used, model_used)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (
            uid,
            (payload.mode or "career_coach")[:80],
            payload.prompt[:6000],
            payload.reply[:12000],
            clean_rating,
            (payload.provider_used or "")[:40],
            (payload.model_used or "")[:120],
        ),
    )
    return {"ok": True, "id": fid, "rating": clean_rating}


@router.post("/resume-analyze-jd")
def ai_resume_analyze_jd(payload: ResumeAnalyzeJDRequest) -> dict:
    sem = analyze_jd_semantic(
        target_jd=payload.target_jd,
        profile=payload.profile,
        sector=payload.sector,
    )
    sem["ats_readability"] = analyze_ats_readability(payload.profile)
    return sem


@router.post("/resume-build")
def ai_resume_build(
    payload: ResumeBuildRequest,
    request: Request,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    quota = enforce_ai_rate_limit(user=user, request=request, scope="resume_build", max_requests=15, window_seconds=60)
    uid = int(user["id"]) if user else None
    res = generate_resume_package(
        profile=payload.profile,
        target_jd=payload.target_jd,
        target_role=payload.target_role,
        target_company=payload.target_company,
        sector=payload.sector,
        provider=payload.provider,
        user_id=uid,
    )
    res["rate_limit"] = quota
    return res


@router.post("/cover-note")
def ai_cover_note(
    payload: CoverNoteRequest,
    request: Request,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    quota = enforce_ai_rate_limit(user=user, request=request, scope="cover_note", max_requests=15, window_seconds=60)
    res = generate_cover_note(
        profile=payload.profile,
        target_jd=payload.target_jd,
        target_role=payload.target_role,
        target_company=payload.target_company,
        sector=payload.sector,
        tone=payload.tone,
        verified_proofs=payload.verified_proofs,
        provider=payload.provider,
    )
    res["rate_limit"] = quota
    return res


@router.post("/resume-feedback")
def ai_resume_feedback(
    payload: ResumeFeedbackRequest,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    uid = int(user["id"]) if user else None
    return record_resume_feedback(
        action=payload.action,
        original_text=payload.original_text,
        suggested_text=payload.suggested_text,
        final_text=payload.final_text,
        sector=payload.sector,
        target_role=payload.target_role,
        target_company=payload.target_company,
        source_type=payload.source_type,
        mentor_rating=payload.mentor_rating,
        provider_used=payload.provider_used,
        model_used=payload.model_used,
        user_id=uid,
    )


@router.get("/resume-dataset")
def ai_resume_dataset(
    limit: int = 500,
    fmt: str = "json",
    _staff: dict = Depends(require_roles("mentor", "admin")),
):
    """Export PII-redacted SFT JSONL training dataset (Mentor/Admin only)."""
    import json

    examples = build_sft_examples(limit=limit, include_corpus_seed=True)
    if fmt.lower() == "jsonl":
        body = "\n".join(json.dumps({"messages": ex["messages"]}, ensure_ascii=False) for ex in examples)
        return PlainTextResponse(body, media_type="application/x-ndjson")
    return {"count": len(examples), "examples": examples}


@router.post("/interview-questions")
def ai_interview_questions(
    payload: InterviewQuestionsRequest,
    request: Request,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    quota = enforce_ai_rate_limit(user=user, request=request, scope="interview_questions", max_requests=15, window_seconds=60)
    uid = int(user["id"]) if user else None
    res = generate_interview_questions(
        position=payload.position,
        company=payload.company,
        sector=payload.sector,
        target_jd=payload.target_jd,
        profile=payload.profile,
        count=payload.count,
        provider=payload.provider,
        user_id=uid,
    )
    res["rate_limit"] = quota
    return res


@router.post("/resume-extract-text")
async def ai_resume_extract_text(file: UploadFile = File(...)) -> dict:
    raw = await file.read()
    if len(raw) > 6 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Resume file exceeds 6 MB limit.")
    return extract_resume_text_from_bytes(raw, file.filename or "")


class RoadmapAnalyzeRequest(BaseModel):
    profile: dict[str, Any] = Field(default_factory=dict)
    answers: dict[str, Any] = Field(default_factory=dict)


@router.post("/roadmap-analyze")
def ai_roadmap_analyze(
    payload: RoadmapAnalyzeRequest,
    request: Request,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    quota = enforce_ai_rate_limit(user=user, request=request, scope="roadmap_analyze", max_requests=20, window_seconds=60)
    uid = int(user["id"]) if user else None
    res = analyze_resume_and_qa_roadmap(payload.profile, payload.answers, user_id=uid)
    res["rate_limit"] = quota
    return res
