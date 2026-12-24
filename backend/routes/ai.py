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
from security import get_optional_user, require_roles

router = APIRouter(prefix="/api/ai", tags=["ai"])


class AICoachRequest(BaseModel):
    mode: str = "career_coach"
    prompt: str = Field(..., min_length=1, max_length=6000)
    context: str = ""
    provider: str = "auto"  # 'auto' | 'gemini' | 'grok' | 'groq'
    history: list[dict[str, str]] = Field(default_factory=list)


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
    )
    res["rate_limit"] = quota
    return res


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
