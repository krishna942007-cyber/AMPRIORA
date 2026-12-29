"""Student workspace API routes: profile, skills, roadmap, Dream Tracks, assessments, speech, interviews, sprints."""

from __future__ import annotations

import json
import re
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from database import db_cursor, execute, fetch_all, fetch_one, resolve_student_calibration_completed
from roadmap_ai import analyze_resume_and_qa_roadmap
from security import get_current_user

router = APIRouter(prefix="/api", tags=["student"])


class SkillInput(BaseModel):
    name: str = Field(..., min_length=1, max_length=150)
    level: int = Field(default=65, ge=0, le=100)
    category: str = "Technical"
    verified: bool = False


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    university: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    target_company_id: Optional[str] = None
    weekly_study_hours: Optional[int] = Field(default=None, ge=1, le=80)
    links: Optional[dict[str, str]] = None


class ProfileItemInput(BaseModel):
    item_type: str  # project | experience | achievement | education | certification
    external_id: str = ""
    title: str = Field(..., min_length=1, max_length=220)
    subtitle: str = ""
    period: str = ""
    description: str = ""
    metadata: dict[str, Any] = Field(default_factory=dict)


class RoadmapToggleRequest(BaseModel):
    task_id: str = Field(..., min_length=1, max_length=120)
    completed: bool = True


class DreamTrackInput(BaseModel):
    id: str = ""
    company: str = Field(..., min_length=1, max_length=160)
    role_title: str = Field(..., min_length=1, max_length=180)
    sector: str = "Tech"
    location: str = "India / Hybrid"
    avg_comp: str = "Competitive"
    required_skills: list[dict[str, Any]] = Field(default_factory=list)
    weekly_tasks: list[dict[str, Any]] = Field(default_factory=list)


class AssessmentRecordRequest(BaseModel):
    assessment_id: str = Field(..., min_length=1, max_length=100)
    sector: str = "Tech"
    score_pct: int = Field(..., ge=0, le=100)
    passed: bool = False
    violations: int = Field(default=0, ge=0)
    skill_name: Optional[str] = None
    badge_title: Optional[str] = None


class SpeechRecordRequest(BaseModel):
    module_id: str = "pitch"
    score: int = Field(..., ge=0, le=100)
    wpm: int = Field(default=130, ge=20, le=350)
    fillers: int = Field(default=0, ge=0)
    transcript: str = ""


class InterviewRecordRequest(BaseModel):
    round_type: str = Field(..., min_length=1, max_length=80)
    sector: str = "Tech"
    score: int = Field(default=0, ge=0, le=100)
    notes: str = ""


class SprintSubmitRequest(BaseModel):
    sector: str = "Tech"
    title: str = Field(..., min_length=1, max_length=220)
    summary: str = Field(..., min_length=1, max_length=5000)
    proof_link: str = ""


class CalibrateRoadmapRequest(BaseModel):
    answers: dict[str, Any] = Field(default_factory=dict)
    profile: Optional[dict[str, Any]] = None


@router.get("/profile")
def get_profile(user: dict = Depends(get_current_user)) -> dict:
    profile = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],))
    skills = fetch_all(
        "SELECT id, name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY level DESC",
        (user["id"],),
    )
    items = fetch_all(
        "SELECT id, item_type, external_id, title, subtitle, period, description, metadata_json "
        "FROM profile_items WHERE user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    )
    return {"user": user, "profile": profile, "skills": skills, "items": items}


@router.put("/profile")
def update_profile(payload: ProfileUpdate, user: dict = Depends(get_current_user)) -> dict:
    if payload.name and payload.name.strip():
        execute("UPDATE users SET name = %s WHERE id = %s", (payload.name.strip(), user["id"]))

    current = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],))
    if not current:
        execute(
            "INSERT INTO student_profiles (user_id, handle) VALUES (%s, %s)",
            (user["id"], re.sub(r"[^a-z0-9]+", "-", user["name"].lower()).strip("-") or "student"),
        )
        current = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],))

    links_json = (
        json.dumps(payload.links)
        if payload.links is not None
        else (current.get("links_json") if isinstance(current.get("links_json"), str) else json.dumps(current.get("links_json") or {}))
    )

    execute(
        """
        UPDATE student_profiles
        SET university = %s,
            headline = %s,
            bio = %s,
            target_company_id = %s,
            weekly_study_hours = %s,
            links_json = %s
        WHERE user_id = %s
        """,
        (
            payload.university if payload.university is not None else current.get("university", ""),
            payload.headline if payload.headline is not None else current.get("headline", ""),
            payload.bio if payload.bio is not None else current.get("bio", ""),
            payload.target_company_id if payload.target_company_id is not None else current.get("target_company_id", ""),
            payload.weekly_study_hours if payload.weekly_study_hours is not None else current.get("weekly_study_hours", 10),
            links_json,
            user["id"],
        ),
    )
    return {"ok": True}


@router.post("/profile/skills")
def upsert_skill(payload: SkillInput, user: dict = Depends(get_current_user)) -> dict:
    clean_name = payload.name.strip()
    existing = fetch_one(
        "SELECT id, level, verified FROM user_skills WHERE user_id = %s AND LOWER(name) = %s",
        (user["id"], clean_name.lower()),
    )
    if existing:
        new_level = max(int(existing["level"]), payload.level)
        new_verified = 1 if (existing["verified"] or payload.verified) else 0
        execute(
            "UPDATE user_skills SET level = %s, category = %s, verified = %s WHERE id = %s",
            (new_level, payload.category, new_verified, existing["id"]),
        )
    else:
        execute(
            "INSERT INTO user_skills (user_id, name, level, category, verified) VALUES (%s, %s, %s, %s, %s)",
            (user["id"], clean_name, payload.level, payload.category, 1 if payload.verified else 0),
        )
        execute("UPDATE student_profiles SET xp = xp + 40 WHERE user_id = %s", (user["id"],))
    return {"ok": True, "name": clean_name}


@router.delete("/profile/skills/{skill_name}")
def delete_skill(skill_name: str, user: dict = Depends(get_current_user)) -> dict:
    execute(
        "DELETE FROM user_skills WHERE user_id = %s AND LOWER(name) = %s",
        (user["id"], skill_name.strip().lower()),
    )
    return {"ok": True}


@router.post("/profile/items", status_code=status.HTTP_201_CREATED)
def add_profile_item(payload: ProfileItemInput, user: dict = Depends(get_current_user)) -> dict:
    valid_types = {"project", "experience", "achievement", "education", "certification"}
    clean_type = payload.item_type.strip().lower()
    if clean_type not in valid_types:
        raise HTTPException(status_code=400, detail=f"item_type must be one of {sorted(valid_types)}")

    item_id = execute(
        """
        INSERT INTO profile_items (user_id, item_type, external_id, title, subtitle, period, description, metadata_json)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            user["id"],
            clean_type,
            payload.external_id.strip(),
            payload.title.strip(),
            payload.subtitle.strip(),
            payload.period.strip(),
            payload.description.strip(),
            json.dumps(payload.metadata),
        ),
    )
    return {"ok": True, "id": item_id}


@router.delete("/profile/items/{item_id}")
def delete_profile_item(item_id: int, user: dict = Depends(get_current_user)) -> dict:
    execute(
        "DELETE FROM profile_items WHERE id = %s AND user_id = %s",
        (item_id, user["id"]),
    )
    return {"ok": True}


@router.post("/roadmap/toggle")
def toggle_roadmap(payload: RoadmapToggleRequest, user: dict = Depends(get_current_user)) -> dict:
    if payload.completed:
        execute(
            """
            INSERT INTO roadmap_progress (user_id, task_id, completed)
            VALUES (%s, %s, 1)
            ON DUPLICATE KEY UPDATE completed = 1
            """,
            (user["id"], payload.task_id),
        )
        execute("UPDATE student_profiles SET xp = xp + 120 WHERE user_id = %s", (user["id"],))
    else:
        execute(
            "DELETE FROM roadmap_progress WHERE user_id = %s AND task_id = %s",
            (user["id"], payload.task_id),
        )
        execute(
            "UPDATE student_profiles SET xp = GREATEST(0, xp - 120) WHERE user_id = %s",
            (user["id"],),
        )
    return {"ok": True, "task_id": payload.task_id, "completed": payload.completed}


@router.post("/student/reset-calibration")
def reset_calibration(user: dict = Depends(get_current_user)) -> dict:
    if user.get("role") != "student":
        return {"ok": True}
    execute("UPDATE student_profiles SET calibration_completed = 0 WHERE user_id = %s", (user["id"],))
    return {"ok": True}


@router.post("/student/calibrate-roadmap")
def calibrate_student_roadmap(
    payload: CalibrateRoadmapRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    uid = int(user["id"])
    if user.get("role") != "student":
        raise HTTPException(status_code=403, detail="Roadmap calibration is for student accounts.")

    sp = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (uid,)) or {}
    if not sp:
        handle = re.sub(r"[^a-z0-9]+", "-", (user.get("name") or "student").lower()).strip("-") or "student"
        execute("INSERT INTO student_profiles (user_id, handle) VALUES (%s, %s)", (uid, handle))
        sp = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (uid,)) or {}

    db_skills = fetch_all(
        "SELECT name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY level DESC",
        (uid,),
    )
    db_items = fetch_all(
        "SELECT item_type, title FROM profile_items WHERE user_id = %s",
        (uid,),
    )
    client_profile = payload.profile if isinstance(payload.profile, dict) else {}
    merged_skills = client_profile.get("skills") if client_profile.get("skills") else db_skills
    merged_projects = (
        client_profile.get("projects")
        if isinstance(client_profile.get("projects"), list) and client_profile.get("projects")
        else [it for it in db_items if it.get("item_type") == "project"]
    )
    merged_experience = (
        client_profile.get("experience")
        if isinstance(client_profile.get("experience"), list) and client_profile.get("experience")
        else [it for it in db_items if it.get("item_type") == "experience"]
    )

    merged_profile = {
        "headline": client_profile.get("headline") or sp.get("headline") or "",
        "university": client_profile.get("university") or sp.get("university") or "",
        "skills": merged_skills or [],
        "projects": merged_projects or [],
        "experience": merged_experience or [],
    }

    result = analyze_resume_and_qa_roadmap(merged_profile, payload.answers, user_id=uid)
    cal = result["calibration"]
    track = result["track"]

    existing_verified = {
        str(r["name"]).lower(): bool(r.get("verified"))
        for r in (db_skills or [])
        if r.get("name")
    }
    skill_rows = [
        (
            uid,
            sk["name"][:150],
            int(sk["level"]),
            sk["category"][:80],
            1 if (existing_verified.get(sk["name"].lower()) or sk.get("verified")) else 0,
        )
        for sk in result["skills"]
        if str(sk.get("name") or "").strip()
    ]

    cur_headline = (sp.get("headline") or "").strip()
    next_headline = (
        cal["target_role"]
        if not cur_headline or "AMPRIORA Member" in cur_headline or "Student Candidate" in cur_headline
        else cur_headline
    )

    with db_cursor() as cur:
        if skill_rows:
            cur.executemany(
                """
                INSERT INTO user_skills (user_id, name, level, category, verified)
                VALUES (%s, %s, %s, %s, %s)
                ON DUPLICATE KEY UPDATE
                    level = VALUES(level),
                    category = VALUES(category),
                    verified = GREATEST(verified, VALUES(verified))
                """,
                skill_rows,
            )

        cur.execute(
            """
            INSERT INTO dream_tracks
                (id, user_id, company, role_title, sector, location, avg_comp, required_skills_json, weekly_tasks_json)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
                company = VALUES(company),
                role_title = VALUES(role_title),
                sector = VALUES(sector),
                required_skills_json = VALUES(required_skills_json),
                weekly_tasks_json = VALUES(weekly_tasks_json)
            """,
            (
                track["id"][:120],
                uid,
                track["company"][:160],
                track["role_title"][:180],
                track["sector"][:80],
                track["location"][:150],
                track["avg_comp"][:120],
                json.dumps(track["required_skills"]),
                json.dumps(track["weekly_tasks"]),
            ),
        )

        cur.execute(
            """
            UPDATE student_profiles
            SET calibration_completed = 1,
                calibration_json = %s,
                weekly_study_hours = %s,
                target_company_id = %s,
                headline = %s
            WHERE user_id = %s
            """,
            (
                json.dumps(cal),
                int(cal["weekly_hours"]),
                track["id"][:120],
                next_headline[:255],
                uid,
            ),
        )
    return result


@router.get("/tracks")
def list_tracks(user: dict = Depends(get_current_user)) -> dict:
    rows = fetch_all(
        "SELECT * FROM dream_tracks WHERE user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    )
    return {"tracks": rows}


@router.post("/tracks", status_code=status.HTTP_201_CREATED)
def create_track(payload: DreamTrackInput, user: dict = Depends(get_current_user)) -> dict:
    track_id = payload.id.strip() or f"goal-{user['id']}-{re.sub(r'[^a-z0-9]+', '-', payload.company.lower()).strip('-')}"
    execute(
        """
        INSERT INTO dream_tracks
            (id, user_id, company, role_title, sector, location, avg_comp, required_skills_json, weekly_tasks_json)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            role_title = VALUES(role_title),
            sector = VALUES(sector),
            required_skills_json = VALUES(required_skills_json),
            weekly_tasks_json = VALUES(weekly_tasks_json)
        """,
        (
            track_id[:120],
            user["id"],
            payload.company.strip(),
            payload.role_title.strip(),
            payload.sector.strip(),
            payload.location.strip(),
            payload.avg_comp.strip(),
            json.dumps(payload.required_skills),
            json.dumps(payload.weekly_tasks),
        ),
    )
    return {"ok": True, "id": track_id}


@router.delete("/tracks/{track_id}")
def delete_track(track_id: str, user: dict = Depends(get_current_user)) -> dict:
    execute(
        "DELETE FROM dream_tracks WHERE id = %s AND user_id = %s",
        (track_id, user["id"]),
    )
    return {"ok": True}


@router.post("/assessments/record")
def record_assessment(payload: AssessmentRecordRequest, user: dict = Depends(get_current_user)) -> dict:
    effective_passed = bool(payload.passed and payload.violations <= 2 and payload.score_pct >= 60)
    execute(
        """
        INSERT INTO assessment_records (user_id, assessment_id, sector, score_pct, passed, violations)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (
            user["id"],
            payload.assessment_id,
            payload.sector,
            payload.score_pct,
            1 if effective_passed else 0,
            payload.violations,
        ),
    )
    if effective_passed:
        execute("UPDATE student_profiles SET xp = xp + 250 WHERE user_id = %s", (user["id"],))
        if payload.skill_name:
            execute(
                """
                INSERT INTO user_skills (user_id, name, level, category, verified)
                VALUES (%s, %s, %s, %s, 1)
                ON DUPLICATE KEY UPDATE level = GREATEST(level, VALUES(level)), verified = 1
                """,
                (user["id"], payload.skill_name, max(82, payload.score_pct), payload.sector),
            )
    return {"ok": True, "passed": effective_passed}


@router.get("/assessments")
def list_assessments(user: dict = Depends(get_current_user)) -> dict:
    rows = fetch_all(
        "SELECT assessment_id, sector, score_pct, passed, violations, taken_at "
        "FROM assessment_records WHERE user_id = %s ORDER BY taken_at DESC",
        (user["id"],),
    )
    return {"assessments": rows}


@router.post("/speech/record")
def record_speech(payload: SpeechRecordRequest, user: dict = Depends(get_current_user)) -> dict:
    execute(
        """
        INSERT INTO speech_sessions (user_id, module_id, score, wpm, fillers, transcript)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (
            user["id"],
            payload.module_id,
            payload.score,
            payload.wpm,
            payload.fillers,
            payload.transcript,
        ),
    )
    execute("UPDATE student_profiles SET xp = xp + 60 WHERE user_id = %s", (user["id"],))
    return {"ok": True}


@router.get("/speech/history")
def list_speech_history(user: dict = Depends(get_current_user)) -> dict:
    rows = fetch_all(
        "SELECT id, module_id, score, wpm, fillers, transcript, recorded_at "
        "FROM speech_sessions WHERE user_id = %s ORDER BY recorded_at DESC LIMIT 30",
        (user["id"],),
    )
    return {"sessions": rows}


@router.post("/interviews/record")
def record_interview(payload: InterviewRecordRequest, user: dict = Depends(get_current_user)) -> dict:
    execute(
        """
        INSERT INTO interview_records (user_id, round_type, sector, score, notes)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (user["id"], payload.round_type, payload.sector, payload.score, payload.notes),
    )
    execute("UPDATE student_profiles SET xp = xp + 50 WHERE user_id = %s", (user["id"],))
    return {"ok": True}


@router.post("/sprints/{sprint_id}/submit")
def submit_sprint(
    sprint_id: str,
    payload: SprintSubmitRequest,
    user: dict = Depends(get_current_user),
) -> dict:
    sub_id = execute(
        """
        INSERT INTO sprint_submissions (user_id, sprint_id, sector, title, summary, proof_link, status)
        VALUES (%s, %s, %s, %s, %s, %s, 'Pending')
        """,
        (
            user["id"],
            sprint_id,
            payload.sector,
            payload.title.strip(),
            payload.summary.strip(),
            payload.proof_link.strip(),
        ),
    )
    return {"ok": True, "submission_id": sub_id, "status": "Pending"}


@router.get("/sprints/submissions")
def list_sprint_submissions(user: dict = Depends(get_current_user)) -> dict:
    rows = fetch_all(
        "SELECT * FROM sprint_submissions WHERE user_id = %s ORDER BY submitted_at DESC",
        (user["id"],),
    )
    return {"submissions": rows}


class ProfileFullSync(BaseModel):
    name: Optional[str] = None
    university: Optional[str] = None
    headline: Optional[str] = None
    bio: Optional[str] = None
    target_company_id: Optional[str] = None
    weekly_study_hours: Optional[int] = Field(default=None, ge=1, le=80)
    links: Optional[dict[str, Any]] = None
    skills: Optional[list[SkillInput]] = None
    items: Optional[list[ProfileItemInput]] = None


def _parse_json_field(val: Any, default: Any):
    if val is None:
        return default
    if isinstance(val, (dict, list)):
        return val
    try:
        return json.loads(val)
    except Exception:
        return default


@router.post("/profile/sync")
def sync_full_profile(payload: ProfileFullSync, user: dict = Depends(get_current_user)) -> dict:
    """Persist full profile basics, skills, and projects/experience/education/certs cleanly."""
    if payload.name and payload.name.strip():
        execute("UPDATE users SET name = %s WHERE id = %s", (payload.name.strip()[:160], user["id"]))

    current = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],))
    if not current:
        handle = re.sub(r"[^a-z0-9]+", "-", (payload.name or user["name"]).lower()).strip("-") or "student"
        execute("INSERT INTO student_profiles (user_id, handle) VALUES (%s, %s)", (user["id"], handle[:120]))
        current = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (user["id"],)) or {}

    old_links = _parse_json_field(current.get("links_json"), {})
    if not isinstance(old_links, dict):
        old_links = {}
    if payload.links is not None:
        merged_links = {**old_links, **payload.links}
        # Server-managed mentor verification flags cannot be self-elevated via profile sync
        for protected_key in ("verification_status", "email_domain_type"):
            if protected_key in old_links:
                merged_links[protected_key] = old_links[protected_key]
        links_json = json.dumps(merged_links)
    else:
        links_json = json.dumps(old_links)
    with db_cursor() as cur:
        cur.execute(
            """
            UPDATE student_profiles
            SET university = %s,
                headline = %s,
                bio = %s,
                target_company_id = %s,
                weekly_study_hours = %s,
                links_json = %s
            WHERE user_id = %s
            """,
            (
                (payload.university if payload.university is not None else current.get("university", ""))[:200],
                (payload.headline if payload.headline is not None else current.get("headline", ""))[:255],
                payload.bio if payload.bio is not None else current.get("bio", ""),
                (payload.target_company_id if payload.target_company_id is not None else current.get("target_company_id", ""))[:120],
                payload.weekly_study_hours if payload.weekly_study_hours is not None else int(current.get("weekly_study_hours") or 10),
                links_json,
                user["id"],
            ),
        )

        if payload.skills is not None:
            cur.execute("DELETE FROM user_skills WHERE user_id = %s", (user["id"],))
            skill_rows = [
                (user["id"], sk.name.strip()[:150], sk.level, sk.category[:80], 1 if sk.verified else 0)
                for sk in payload.skills
                if sk.name.strip()
            ]
            if skill_rows:
                cur.executemany(
                    """
                    INSERT INTO user_skills (user_id, name, level, category, verified)
                    VALUES (%s, %s, %s, %s, %s)
                    ON DUPLICATE KEY UPDATE level = VALUES(level), category = VALUES(category), verified = VALUES(verified)
                    """,
                    skill_rows,
                )

        if payload.items is not None:
            valid_types = {"project", "experience", "achievement", "education", "certification"}
            cur.execute("DELETE FROM profile_items WHERE user_id = %s", (user["id"],))
            item_rows = [
                (
                    user["id"],
                    it.item_type.strip().lower(),
                    it.external_id[:100],
                    it.title.strip()[:220],
                    it.subtitle[:220],
                    it.period[:120],
                    it.description,
                    json.dumps(it.metadata),
                )
                for it in payload.items
                if it.item_type.strip().lower() in valid_types and it.title.strip()
            ]
            if item_rows:
                cur.executemany(
                    """
                    INSERT INTO profile_items (user_id, item_type, external_id, title, subtitle, period, description, metadata_json)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """,
                    item_rows,
                )

    return {"ok": True}


@router.get("/state/bootstrap")
def bootstrap_state(user: dict = Depends(get_current_user)) -> dict:
    """Return full hydrated workspace state from MySQL for the active user."""
    uid = user["id"]
    profile = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (uid,)) or {}
    if profile:
        profile["links"] = _parse_json_field(profile.get("links_json"), {})
        profile["calibration"] = _parse_json_field(profile.get("calibration_json"), None)
        if user.get("role") == "student":
            profile["calibration_completed"] = resolve_student_calibration_completed(int(uid), profile)
        else:
            profile["calibration_completed"] = bool(profile.get("calibration_completed"))

    skills = fetch_all(
        "SELECT id, name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY level DESC",
        (uid,),
    )
    items = fetch_all(
        "SELECT id, item_type, external_id, title, subtitle, period, description, metadata_json "
        "FROM profile_items WHERE user_id = %s ORDER BY id ASC",
        (uid,),
    )
    for it in items:
        it["metadata"] = _parse_json_field(it.get("metadata_json"), {})

    tracks = fetch_all("SELECT * FROM dream_tracks WHERE user_id = %s ORDER BY created_at DESC", (uid,))
    for tr in tracks:
        tr["requiredSkills"] = _parse_json_field(tr.get("required_skills_json"), [])
        tr["weeklyTasks"] = _parse_json_field(tr.get("weekly_tasks_json"), [])

    roadmap_rows = fetch_all(
        "SELECT task_id FROM roadmap_progress WHERE user_id = %s AND completed = 1",
        (uid,),
    )
    assessments = fetch_all(
        "SELECT assessment_id, sector, score_pct, passed, violations, taken_at "
        "FROM assessment_records WHERE user_id = %s ORDER BY taken_at DESC",
        (uid,),
    )
    opps = fetch_all("SELECT * FROM opportunities ORDER BY created_at DESC")
    for op in opps:
        op["reqSkills"] = _parse_json_field(op.get("req_skills_json"), [])

    opp_actions = fetch_all(
        "SELECT opportunity_id, saved, applied FROM opportunity_actions WHERE user_id = %s",
        (uid,),
    )
    sprints = fetch_all(
        "SELECT * FROM sprint_submissions WHERE user_id = %s ORDER BY submitted_at DESC",
        (uid,),
    )
    speech = fetch_all(
        "SELECT id, module_id, score, wpm, fillers, transcript, recorded_at "
        "FROM speech_sessions WHERE user_id = %s ORDER BY recorded_at DESC LIMIT 30",
        (uid,),
    )
    posts = fetch_all("SELECT * FROM community_posts ORDER BY created_at DESC LIMIT 40")
    comments_by_post: dict[int, list[dict]] = {}
    try:
        comment_rows = fetch_all("SELECT * FROM community_comments ORDER BY created_at ASC LIMIT 300")
        for cm in comment_rows:
            pid = int(cm["post_id"])
            comments_by_post.setdefault(pid, []).append(
                {"by": cm["author_name"], "text": cm["comment_text"]}
            )
    except Exception:
        pass
    for pt in posts:
        pt["comments"] = comments_by_post.get(int(pt["id"]), [])

    direct_messages = []
    try:
        from routes.platform import fetch_user_direct_messages

        direct_messages = fetch_user_direct_messages(user)
    except Exception:
        pass

    announcements = fetch_all("SELECT * FROM admin_announcements ORDER BY created_at DESC LIMIT 15")

    mentor_queue = []
    mentor_sessions = []
    mentor_mentees = []
    mentor_assignments = []
    registered_students = []
    recruiter_applicants = []
    student_sessions = []
    mentors_directory = []
    custom_sprints = []

    try:
        cs_rows = fetch_all("SELECT * FROM custom_sprints ORDER BY created_at DESC LIMIT 60")
        for cs in cs_rows:
            custom_sprints.append(
                {
                    "id": cs["id"],
                    "isCustom": True,
                    "postedBy": cs.get("posted_by") or "Verified Mentor",
                    "sector": cs.get("sector") or "Tech",
                    "difficulty": cs.get("difficulty") or "Intermediate",
                    "title": cs["title"],
                    "duration": "48 Hours",
                    "rewardXp": int(cs.get("reward_xp") or 85),
                    "badgeTitle": cs.get("badge_title") or f"48h Project · {cs['title'][:28]}",
                    "skillBoost": cs.get("skill_boost") or "System Design",
                    "brief": cs.get("brief") or "",
                    "deliverable": cs.get("deliverable") or "Summary note + proof URL",
                    "rubric": _parse_json_field(cs.get("rubric_json"), []),
                    "steps": _parse_json_field(cs.get("steps_json"), []),
                }
            )
    except Exception:
        custom_sprints = []

    try:
        mentor_rows = fetch_all(
            """
            SELECT u.id, u.name, sp.university AS domain, sp.headline AS title, sp.links_json
            FROM users u
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            WHERE u.role = 'mentor' AND u.status = 'active'
            ORDER BY u.id ASC LIMIT 30
            """
        )
        for mr in mentor_rows:
            links = mr.get("links_json")
            if isinstance(links, str):
                try:
                    links = json.loads(links)
                except Exception:
                    links = {}
            links = links if isinstance(links, dict) else {}
            if str(links.get("verification_status") or "verified").lower() == "verified":
                mentors_directory.append(
                    {
                        "id": int(mr["id"]),
                        "name": mr["name"],
                        "title": mr.get("title") or "Industry Mentor",
                        "domain": mr.get("domain") or "Multi-Domain",
                        "org": links.get("org") or "",
                        "availability_slots": links.get("availability_slots") or "Tue & Thu · 18:00–20:00 IST",
                        "meeting_url": links.get("meeting_url") or "",
                    }
                )
    except Exception:
        mentors_directory = []

    if user["role"] in ("mentor", "admin"):
        mentor_queue = fetch_all(
            """
            SELECT ss.*, u.name AS student_name, u.email AS student_email
            FROM sprint_submissions ss
            JOIN users u ON u.id = ss.user_id
            ORDER BY FIELD(ss.status, 'Pending', 'Active', 'Needs Revision', 'Verified'), ss.submitted_at DESC
            """
        )
        if user["role"] == "admin":
            mentor_sessions = fetch_all("SELECT * FROM mentor_sessions ORDER BY created_at DESC")
        else:
            mentor_sessions = fetch_all(
                "SELECT * FROM mentor_sessions WHERE mentor_user_id = %s ORDER BY created_at DESC",
                (uid,),
            )
        mentor_mentees = fetch_all(
            "SELECT * FROM mentor_mentees WHERE mentor_user_id = %s ORDER BY created_at DESC",
            (uid,),
        )
        mentor_assignments = fetch_all(
            "SELECT * FROM mentor_assignments WHERE mentor_user_id = %s ORDER BY created_at DESC",
            (uid,),
        )
        registered_students = fetch_all(
            """
            SELECT u.id, u.name, u.email, sp.university, sp.headline, sp.target_company_id, sp.xp, sp.streak_days
            FROM users u
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            WHERE u.role = 'student' AND u.status = 'active'
            ORDER BY u.created_at DESC
            LIMIT 60
            """
        )
    elif user["role"] == "recruiter":
        try:
            from routes.platform import fetch_recruiter_applicants_and_talent

            recruiter_applicants, registered_students = fetch_recruiter_applicants_and_talent(user)
        except Exception:
            recruiter_applicants, registered_students = [], []
    else:
        mentor_assignments = fetch_all(
            "SELECT * FROM mentor_assignments WHERE LOWER(student_name) = %s ORDER BY created_at DESC",
            (user["name"].strip().lower(),),
        )
        student_sessions = fetch_all(
            """
            SELECT ms.*, u.name AS mentor_name
            FROM mentor_sessions ms
            LEFT JOIN users u ON u.id = ms.mentor_user_id
            WHERE LOWER(ms.student_name) = %s
            ORDER BY ms.created_at DESC
            """,
            (user["name"].strip().lower(),),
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
        "items": items,
        "tracks": tracks,
        "completed_roadmap_tasks": [r["task_id"] for r in roadmap_rows],
        "assessments": assessments,
        "opportunities": opps,
        "opportunity_actions": opp_actions,
        "sprint_submissions": sprints,
        "custom_sprints": custom_sprints,
        "speech_sessions": speech,
        "community_posts": posts,
        "direct_messages": direct_messages,
        "announcements": announcements,
        "mentors_directory": mentors_directory,
        "student_sessions": student_sessions,
        "mentor_queue": mentor_queue,
        "mentor_sessions": mentor_sessions,
        "mentor_mentees": mentor_mentees,
        "mentor_assignments": mentor_assignments,
        "registered_students": registered_students,
        "recruiter_applicants": recruiter_applicants,
    }


@router.get("/public/portfolio/{slug}")
def get_public_portfolio(slug: str) -> dict:
    """Public unauthenticated read-only Digital Portfolio & QR Proof Pass endpoint."""
    clean_slug = re.sub(r"[^a-z0-9-]+", "", (slug or "").strip().lower()).strip("-")
    if not clean_slug:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Portfolio not found.")

    base_select = """
        SELECT u.id, u.name, u.role, u.status,
               sp.handle, sp.university, sp.headline, sp.bio,
               sp.target_company_id, sp.xp, sp.streak_days, sp.links_json
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
    """

    row = None
    if clean_slug.isdigit():
        row = fetch_one(
            base_select + " WHERE u.id = %s AND u.role = 'student' AND u.status = 'active'",
            (int(clean_slug),),
        )
    else:
        id_match = re.search(r"-(\d+)$", clean_slug)
        if id_match:
            uid_candidate = int(id_match.group(1))
            candidate = fetch_one(
                base_select + " WHERE u.id = %s AND u.role = 'student' AND u.status = 'active'",
                (uid_candidate,),
            )
            if candidate:
                stored_handle = re.sub(r"[^a-z0-9-]+", "", str(candidate.get("handle") or "").lower())
                if clean_slug == f"{stored_handle}-{uid_candidate}" or clean_slug.startswith(stored_handle or "u"):
                    row = candidate
        if not row:
            row = fetch_one(
                base_select
                + " WHERE LOWER(sp.handle) = %s AND u.role = 'student' AND u.status = 'active' ORDER BY u.id DESC LIMIT 1",
                (clean_slug,),
            )

    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="AMPRIORA Digital Portfolio not found.")

    uid = int(row["id"])
    raw_links = _parse_json_field(row.get("links_json"), {})
    if not isinstance(raw_links, dict):
        raw_links = {}

    safe_links = {
        k: str(raw_links.get(k) or "").strip()
        for k in ("github", "linkedin", "portfolio", "availability", "location", "gpa")
        if str(raw_links.get(k) or "").strip()
    }

    skills = fetch_all(
        "SELECT name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY verified DESC, level DESC",
        (uid,),
    )
    items = fetch_all(
        "SELECT id, item_type, external_id, title, subtitle, period, description, metadata_json "
        "FROM profile_items WHERE user_id = %s ORDER BY id ASC",
        (uid,),
    )
    projects, experience, education, certifications, achievements = [], [], [], [], []
    for it in items:
        meta = _parse_json_field(it.get("metadata_json"), {})
        if not isinstance(meta, dict):
            meta = {}
        itype = it.get("item_type")
        if itype == "project":
            stack = meta.get("stack") if isinstance(meta.get("stack"), list) else [
                s.strip() for s in str(it.get("subtitle") or "").split(",") if s.strip()
            ]
            projects.append(
                {
                    "title": it.get("title") or "",
                    "stack": stack,
                    "impact": it.get("description") or "",
                    "link": str(meta.get("link") or it.get("period") or ""),
                }
            )
        elif itype == "experience":
            bullets = meta.get("bullets") if isinstance(meta.get("bullets"), list) else [
                b.strip() for b in str(it.get("description") or "").splitlines() if b.strip()
            ]
            experience.append(
                {
                    "role": it.get("title") or "",
                    "org": it.get("subtitle") or "",
                    "period": it.get("period") or "",
                    "bullets": bullets,
                }
            )
        elif itype == "education":
            education.append(
                {
                    "school": it.get("title") or "",
                    "degree": it.get("subtitle") or "",
                    "period": it.get("period") or "",
                    "detail": it.get("description") or "",
                }
            )
        elif itype == "certification":
            certifications.append(
                {
                    "title": it.get("title") or "",
                    "issuer": it.get("subtitle") or "",
                    "year": it.get("period") or "",
                }
            )
        elif itype == "achievement":
            if it.get("title"):
                achievements.append(it["title"])

    passed_assessments = fetch_all(
        "SELECT assessment_id, sector, score_pct, taken_at "
        "FROM assessment_records WHERE user_id = %s AND passed = 1 ORDER BY taken_at DESC LIMIT 30",
        (uid,),
    )
    verified_sprints = fetch_all(
        "SELECT sprint_id, sector, title, summary, proof_link, score, feedback, submitted_at, reviewed_at "
        "FROM sprint_submissions WHERE user_id = %s AND status = 'Verified' ORDER BY submitted_at DESC LIMIT 20",
        (uid,),
    )
    latest_speech = fetch_one(
        "SELECT score, wpm, fillers, transcript, recorded_at "
        "FROM speech_sessions WHERE user_id = %s ORDER BY recorded_at DESC LIMIT 1",
        (uid,),
    )

    target_track = None
    target_id = str(row.get("target_company_id") or "").strip()
    if target_id:
        custom_tr = fetch_one(
            "SELECT id, company, role_title, sector FROM dream_tracks WHERE id = %s AND user_id = %s",
            (target_id, uid),
        )
        if custom_tr:
            target_track = custom_tr

    raw_handle = re.sub(r"[^a-z0-9-]+", "", str(row.get("handle") or "").lower()).strip("-") or "student"
    canonical_slug = raw_handle if raw_handle.endswith(f"-{uid}") else f"{raw_handle}-{uid}"

    return {
        "slug": canonical_slug,
        "user_id": uid,
        "handle": raw_handle,
        "name": row.get("name") or "AMPRIORA Student",
        "university": row.get("university") or "",
        "headline": row.get("headline") or "",
        "bio": row.get("bio") or "",
        "avatar_url": str(raw_links.get("avatar") or "").strip(),
        "target_company_id": target_id,
        "target_track": target_track,
        "xp": int(row.get("xp") or 0),
        "streak_days": int(row.get("streak_days") or 1),
        "links": safe_links,
        "skills": [
            {
                "name": s["name"],
                "level": int(s.get("level") or 60),
                "category": s.get("category") or "Technical",
                "verified": bool(s.get("verified")),
            }
            for s in skills
        ],
        "projects": projects,
        "experience": experience,
        "education": education,
        "certifications": certifications,
        "achievements": achievements,
        "passed_assessments": passed_assessments,
        "verified_sprints": verified_sprints,
        "latest_speech": latest_speech,
    }


class ProctorAuditInput(BaseModel):
    exam_key: str = Field(..., min_length=1, max_length=120)
    exam_title: str = Field(default="", max_length=220)
    event_type: str = Field(..., min_length=1, max_length=60)
    severity: str = Field(default="warning", max_length=24)
    details: str = Field(default="", max_length=500)
    strike_count: int = Field(default=0, ge=0, le=99)


@router.post("/student/proctor-log", status_code=status.HTTP_201_CREATED)
def record_proctor_audit_log(
    payload: ProctorAuditInput,
    user: dict = Depends(get_current_user),
) -> dict:
    """Persist proctoring security events (look-away, multi-face, tab-switch, voice, locks) in TiDB."""
    sev = payload.severity.strip().lower()
    if sev not in {"info", "warning", "locked"}:
        sev = "warning"
    log_id = execute(
        """
        INSERT INTO proctor_audit_logs
            (user_id, exam_key, exam_title, event_type, severity, details, strike_count)
        VALUES (%s, %s, %s, %s, %s, %s, %s)
        """,
        (
            user["id"],
            payload.exam_key.strip()[:120],
            payload.exam_title.strip()[:220],
            payload.event_type.strip()[:60],
            sev,
            payload.details.strip()[:500],
            int(payload.strike_count),
        ),
    )
    return {"ok": True, "id": log_id}


@router.get("/student/proctor-logs")
def get_my_proctor_logs(user: dict = Depends(get_current_user)) -> dict:
    rows = fetch_all(
        """
        SELECT id, exam_key, exam_title, event_type, severity, details, strike_count, created_at
        FROM proctor_audit_logs
        WHERE user_id = %s
        ORDER BY created_at DESC
        LIMIT 30
        """,
        (user["id"],),
    )
    return {"logs": rows}
