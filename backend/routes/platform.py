"""Platform routes: Live Opportunities, Community & DMs, Mentor Review Queue, Admin Portal."""

from __future__ import annotations

import io
import json
import mimetypes
import re
import time
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from pydantic import BaseModel, Field

from config import FRONTEND_DIR, settings
from database import execute, fetch_all, fetch_one
from security import get_current_user, get_optional_user, hash_password, require_roles

router = APIRouter(prefix="/api", tags=["platform"])


class OpportunityInput(BaseModel):
    id: str = ""
    type: str = "Job"
    sector: str = "Auto"
    title: str = Field(..., min_length=1, max_length=200)
    org: str = Field(..., min_length=1, max_length=160)
    location: str = "Remote"
    deadline: str = "Open"
    stipend: str = "Competitive"
    eligibility: str = ""
    req_skills: list[str] = Field(default_factory=list)
    apply_url: str = "https://ampriora.io/apply"


class OpportunityActionInput(BaseModel):
    saved: Optional[bool] = None
    applied: Optional[bool] = None


class PostInput(BaseModel):
    tag: str = "General"
    content: str = Field(..., min_length=1, max_length=3000)


class PostCommentInput(BaseModel):
    comment_text: str = Field(..., min_length=1, max_length=1200)


class MentorVerifyPatch(BaseModel):
    verification_status: str  # verified | rejected | pending


class MentorProofInput(BaseModel):
    proof_url: str = Field(..., min_length=3, max_length=300)
    years_exp: str = ""
    verification_note: str = ""


class DirectMessageInput(BaseModel):
    recipient_user_id: Optional[int] = None
    recipient_name: str = Field(..., min_length=1, max_length=160)
    recipient_role: str = ""
    message_text: str = Field(..., min_length=1, max_length=2000)


class MentorReviewInput(BaseModel):
    score: int = Field(..., ge=0, le=100)
    feedback: str = Field(..., min_length=1, max_length=2000)
    decision: str = "verified"  # verified | changes_requested


class MentorSessionInput(BaseModel):
    id: str = ""
    student_name: str = Field(..., min_length=1, max_length=160)
    topic: str = Field(..., min_length=1, max_length=220)
    scheduled_slot: str = Field(..., min_length=1, max_length=120)
    sector: str = "Tech"
    mode: str = "Video + Coaching"


class MentorSessionPatchInput(BaseModel):
    action: str = "toggle"  # toggle | approve | complete | reopen
    notes: str = ""
    scheduled_slot: str = ""
    mode: str = ""


class StudentBookSessionInput(BaseModel):
    mentor_user_id: int
    topic: str = Field(..., min_length=2, max_length=220)
    scheduled_slot: str = Field(..., min_length=2, max_length=120)
    sector: str = "Tech"
    mode: str = "Video + Whiteboard"


class CustomSprintInput(BaseModel):
    id: str = ""
    title: str = Field(..., min_length=2, max_length=220)
    sector: str = "Tech"
    difficulty: str = "Intermediate"
    reward_xp: int = Field(default=85, ge=25, le=300)
    badge_title: str = ""
    skill_boost: str = "System Design"
    brief: str = Field(..., min_length=5, max_length=2500)
    deliverable: str = "Summary note + verifiable proof URL"
    rubric: list[dict] = Field(default_factory=list)
    steps: list[str] = Field(default_factory=list)


class MentorProfileUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    title: str = ""
    org: str = ""
    domain: str = "Multi-Domain"
    bio: str = ""
    expertise: list[str] = Field(default_factory=list)
    availability_slots: str = ""
    meeting_url: str = ""
    years_exp: str = ""
    default_mode: str = "Video + Whiteboard"
    accepting_students: bool = True


class RecruiterProfileUpdate(BaseModel):
    name: str = Field(..., min_length=1, max_length=160)
    title: str = ""
    org: str = ""
    domain: str = "Tech"
    bio: str = ""
    location: str = ""
    website: str = ""
    hiring_focus: list[str] = Field(default_factory=list)
    proof_url: str = ""
    company_size: str = ""
    hiring_mode: str = ""
    contact_phone: str = ""


class MentorMenteeInput(BaseModel):
    id: str = ""
    student_name: str = Field(..., min_length=1, max_length=160)
    student_email: str = ""
    college: str = ""
    sector: str = "Tech"
    target_role: str = ""
    readiness_pct: int = Field(default=60, ge=0, le=100)
    priority_gap: str = ""
    status: str = "On Track"


class MentorAssignmentInput(BaseModel):
    id: str = ""
    student_name: str = Field(..., min_length=1, max_length=160)
    assignment_type: str = "sprint"  # sprint | assessment | milestone
    sector: str = "Tech"
    title: str = Field(..., min_length=1, max_length=220)
    due_date: str = "48 hours"
    notes: str = ""


class UserStatusPatch(BaseModel):
    status: str  # active | suspended


class AnnouncementInput(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    message: str = Field(..., min_length=1, max_length=3000)
    audience: str = "All Users"


class TeamAdminCreateInput(BaseModel):
    name: str = Field(..., min_length=2, max_length=160)
    email: str = Field(..., min_length=3, max_length=190)
    password: str = Field(..., min_length=6, max_length=128)


def _infer_sector(sector: str, title: str, org: str, skills: list[str]) -> str:
    clean = (sector or "").strip()
    if clean and clean.lower() != "auto":
        return clean
    blob = f"{title} {org} {' '.join(skills)}".lower()
    if any(k in blob for k in ("bank", "kyc", "credit", "audit", "finance", "tally", "nism", "hdfc", "icici", "sbi", "axis", "kotak")):
        return "Banking"
    if any(k in blob for k in ("sport", "coach", "athlet", "cricket", "football", "badminton", "fitness")):
        return "Sports"
    if any(k in blob for k in ("dance", "choreo", "stage", "kathak", "bharatanatyam", "performing arts")):
        return "Dance & Arts"
    return "Tech"


@router.get("/opportunities")
def list_opportunities(sector: Optional[str] = None) -> dict:
    if sector and sector.lower() != "all":
        rows = fetch_all(
            "SELECT * FROM opportunities WHERE sector = %s ORDER BY created_at DESC",
            (sector,),
        )
    else:
        rows = fetch_all("SELECT * FROM opportunities ORDER BY created_at DESC")
    for op in rows:
        raw = op.get("req_skills_json")
        if isinstance(raw, list):
            op["reqSkills"] = raw
        elif isinstance(raw, str):
            try:
                op["reqSkills"] = json.loads(raw)
            except Exception:
                op["reqSkills"] = []
        else:
            op["reqSkills"] = []
    return {"opportunities": rows}


def _parse_json_dict(val) -> dict:
    if isinstance(val, dict):
        return dict(val)
    if isinstance(val, str) and val.strip():
        try:
            parsed = json.loads(val)
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}
    return {}


@router.post("/opportunities", status_code=status.HTTP_201_CREATED)
def create_opportunity(
    payload: OpportunityInput,
    user: Optional[dict] = Depends(get_optional_user),
) -> dict:
    # Enforce the business rule: students never post company jobs/internships.
    if user and user["role"] == "student":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only verified Recruiters, Mentors, or Admins can publish opportunities.",
        )
    if user and user["role"] in ("mentor", "recruiter"):
        try:
            sp = fetch_one("SELECT links_json FROM student_profiles WHERE user_id = %s", (user["id"],))
            links = _parse_json_dict((sp or {}).get("links_json"))
            vstat = str(links.get("verification_status") or "").strip().lower()
            if vstat in ("pending", "rejected"):
                role_label = "Recruiter" if user["role"] == "recruiter" else "Mentor"
                raise HTTPException(
                    status_code=status.HTTP_403_FORBIDDEN,
                    detail=f"{role_label} account is pending Admin verification. Submit verification proof and wait for Admin approval before posting student jobs.",
                )
        except HTTPException:
            raise
        except Exception:
            pass

    poster_id = int(user["id"]) if user else None
    poster_label = f"{user['name']} ({user['role'].title()})" if user else "Company / Admin Portal"
    inferred_sector = _infer_sector(payload.sector, payload.title, payload.org, payload.req_skills)
    clean_id = (payload.id or "").strip()[:100]
    opp_id = clean_id or f"opp-{int(time.time() * 1000)}"

    execute(
        """
        INSERT INTO opportunities
            (id, posted_by_user_id, posted_by_label, opp_type, sector, title, org, location, deadline, stipend, eligibility, req_skills_json, apply_url)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            opp_id,
            poster_id,
            poster_label,
            payload.type.strip(),
            inferred_sector,
            payload.title.strip(),
            payload.org.strip(),
            payload.location.strip(),
            payload.deadline.strip(),
            payload.stipend.strip(),
            payload.eligibility.strip(),
            json.dumps(payload.req_skills or ["Python", "Communication & STAR"]),
            payload.apply_url.strip(),
        ),
    )
    return {"ok": True, "id": opp_id, "sector": inferred_sector, "posted_by_label": poster_label}


@router.delete("/opportunities/{opp_id}")
def delete_opportunity(
    opp_id: str,
    user: dict = Depends(require_roles("mentor", "recruiter", "admin")),
) -> dict:
    if user["role"] == "admin":
        execute("DELETE FROM opportunities WHERE id = %s", (opp_id,))
    else:
        execute(
            "DELETE FROM opportunities WHERE id = %s AND (posted_by_user_id = %s OR posted_by_user_id IS NULL)",
            (opp_id, user["id"]),
        )
    return {"ok": True}


@router.post("/opportunities/{opp_id}/action")
def act_on_opportunity(
    opp_id: str,
    payload: OpportunityActionInput,
    user: dict = Depends(get_current_user),
) -> dict:
    current = fetch_one(
        "SELECT saved, applied FROM opportunity_actions WHERE user_id = %s AND opportunity_id = %s",
        (user["id"], opp_id),
    )
    saved = int(payload.saved) if payload.saved is not None else int((current or {}).get("saved", 0))
    applied = int(payload.applied) if payload.applied is not None else int((current or {}).get("applied", 0))

    execute(
        """
        INSERT INTO opportunity_actions (user_id, opportunity_id, saved, applied)
        VALUES (%s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE saved = VALUES(saved), applied = VALUES(applied)
        """,
        (user["id"], opp_id, saved, applied),
    )
    return {"ok": True, "saved": bool(saved), "applied": bool(applied)}


@router.get("/community/posts")
def list_posts() -> dict:
    rows = fetch_all("SELECT * FROM community_posts ORDER BY created_at DESC LIMIT 50")
    return {"posts": rows}


@router.post("/community/posts", status_code=status.HTTP_201_CREATED)
def create_post(payload: PostInput, user: dict = Depends(get_current_user)) -> dict:
    post_id = execute(
        "INSERT INTO community_posts (user_id, author_name, tag, content) VALUES (%s, %s, %s, %s)",
        (user["id"], user["name"], payload.tag.strip(), payload.content.strip()),
    )
    return {"ok": True, "id": post_id}


@router.post("/community/posts/{post_id}/like")
def like_post(post_id: int, user: dict = Depends(get_current_user)) -> dict:
    execute("UPDATE community_posts SET likes_count = likes_count + 1 WHERE id = %s", (post_id,))
    return {"ok": True}


@router.post("/community/posts/{post_id}/comment", status_code=status.HTTP_201_CREATED)
def comment_on_post(
    post_id: int,
    payload: PostCommentInput,
    user: dict = Depends(get_current_user),
) -> dict:
    cid = execute(
        "INSERT INTO community_comments (post_id, user_id, author_name, comment_text) VALUES (%s, %s, %s, %s)",
        (post_id, user["id"], user["name"], payload.comment_text.strip()),
    )
    return {"ok": True, "id": cid}


def fetch_user_direct_messages(user: dict) -> list[dict]:
    """Return all direct messages sent by or addressed to the given user."""
    uid = int(user["id"])
    uname = str(user.get("name") or "").strip().lower()
    return fetch_all(
        """
        SELECT dm.*, u.name AS sender_name, u.role AS sender_role
        FROM direct_messages dm
        JOIN users u ON u.id = dm.sender_user_id
        WHERE dm.sender_user_id = %s
           OR dm.recipient_user_id = %s
           OR (%s <> '' AND LOWER(dm.recipient_name) = %s)
        ORDER BY dm.created_at ASC
        LIMIT 120
        """,
        (uid, uid, uname, uname),
    )


@router.get("/community/messages")
def list_direct_messages(user: dict = Depends(get_current_user)) -> dict:
    return {"messages": fetch_user_direct_messages(user)}


@router.post("/community/messages", status_code=status.HTTP_201_CREATED)
def send_direct_message(
    payload: DirectMessageInput,
    user: dict = Depends(get_current_user),
) -> dict:
    rec_name = payload.recipient_name.strip()
    rec_uid = payload.recipient_user_id
    if not rec_uid and rec_name:
        matched = fetch_one("SELECT id FROM users WHERE LOWER(name) = %s LIMIT 1", (rec_name.lower(),))
        if matched:
            rec_uid = int(matched["id"])

    msg_id = execute(
        """
        INSERT INTO direct_messages (sender_user_id, recipient_user_id, recipient_name, recipient_role, message_text)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (
            user["id"],
            rec_uid,
            rec_name,
            payload.recipient_role.strip(),
            payload.message_text.strip(),
        ),
    )
    return {"ok": True, "id": msg_id, "recipient_user_id": rec_uid}


@router.get("/mentor/queue")
def mentor_review_queue(user: dict = Depends(require_roles("mentor", "admin"))) -> dict:
    rows = fetch_all(
        """
        SELECT ss.*, u.name AS student_name, u.email AS student_email
        FROM sprint_submissions ss
        JOIN users u ON u.id = ss.user_id
        ORDER BY FIELD(ss.status, 'Pending', 'Active', 'Verified'), ss.submitted_at DESC
        """
    )
    return {"queue": rows}


@router.post("/mentor/review/{submission_id}")
def submit_mentor_review(
    submission_id: int,
    payload: MentorReviewInput,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    sub = fetch_one("SELECT * FROM sprint_submissions WHERE id = %s", (submission_id,))
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")

    is_revision = payload.decision.strip().lower() in ("changes_requested", "revision", "needs_revision")
    next_status = "Needs Revision" if is_revision else "Verified"
    execute(
        """
        UPDATE sprint_submissions
        SET status = %s, score = %s, feedback = %s, reviewed_by = %s, reviewed_at = NOW()
        WHERE id = %s
        """,
        (next_status, payload.score, payload.feedback.strip(), user["id"], submission_id),
    )
    if not is_revision:
        execute("UPDATE student_profiles SET xp = xp + 180 WHERE user_id = %s", (sub["user_id"],))
    return {"ok": True, "status": next_status}


@router.get("/mentor/sessions")
def list_mentor_sessions(user: dict = Depends(require_roles("mentor", "admin"))) -> dict:
    if user["role"] == "admin":
        rows = fetch_all("SELECT * FROM mentor_sessions ORDER BY created_at DESC")
    else:
        rows = fetch_all(
            "SELECT * FROM mentor_sessions WHERE mentor_user_id = %s ORDER BY created_at DESC",
            (user["id"],),
        )
    return {"sessions": rows}


@router.post("/mentor/sessions", status_code=status.HTTP_201_CREATED)
def create_mentor_session(
    payload: MentorSessionInput,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    sess_id = payload.id.strip()[:100] or f"ms-{int(time.time() * 1000)}"
    execute(
        """
        INSERT INTO mentor_sessions (id, mentor_user_id, student_name, sector, topic, scheduled_slot, mode, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, 'Confirmed')
        """,
        (
            sess_id,
            user["id"],
            payload.student_name.strip()[:160],
            (payload.sector or "Tech").strip()[:80],
            payload.topic.strip()[:220],
            payload.scheduled_slot.strip()[:120],
            (payload.mode or "Video + Coaching").strip()[:120],
        ),
    )
    return {"ok": True, "id": sess_id}


@router.patch("/mentor/sessions/{session_id}")
def toggle_mentor_session_status(
    session_id: str,
    payload: Optional[MentorSessionPatchInput] = None,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    row = fetch_one(
        "SELECT id, mentor_user_id, status, mentor_notes, scheduled_slot, mode FROM mentor_sessions WHERE id = %s",
        (session_id,),
    )
    if not row:
        return {"ok": True}
    if user["role"] != "admin" and row.get("mentor_user_id") not in (None, user["id"]):
        raise HTTPException(status_code=403, detail="Cannot modify another mentor's session.")
    cur_status = row["status"]
    action = (payload.action if payload else "toggle").strip().lower()
    if action == "approve":
        next_status = "Confirmed"
    elif action == "complete":
        next_status = "Completed"
    elif action == "reopen":
        next_status = "Confirmed"
    else:
        next_status = "Confirmed" if cur_status == "Completed" else "Completed" if cur_status in ("Confirmed", "Upcoming") else "Confirmed"
    notes = (payload.notes.strip()[:2000] if payload and payload.notes else (row.get("mentor_notes") or ""))
    scheduled_slot = (payload.scheduled_slot.strip()[:120] if payload and payload.scheduled_slot and payload.scheduled_slot.strip() else (row.get("scheduled_slot") or ""))
    mode = (payload.mode.strip()[:120] if payload and payload.mode and payload.mode.strip() else (row.get("mode") or ""))
    execute(
        "UPDATE mentor_sessions SET status = %s, mentor_notes = %s, scheduled_slot = %s, mode = %s WHERE id = %s",
        (next_status, notes, scheduled_slot, mode, session_id),
    )
    return {"ok": True, "status": next_status, "mentor_notes": notes, "scheduled_slot": scheduled_slot, "mode": mode}


@router.post("/student/book-session", status_code=status.HTTP_201_CREATED)
def student_book_session(
    payload: StudentBookSessionInput,
    user: dict = Depends(get_current_user),
) -> dict:
    mentor = fetch_one(
        "SELECT id, name FROM users WHERE id = %s AND role = 'mentor' AND status = 'active'",
        (payload.mentor_user_id,),
    )
    if not mentor:
        raise HTTPException(status_code=404, detail="Active mentor not found.")
    sess_id = f"ms-req-{int(time.time() * 1000)}"
    execute(
        """
        INSERT INTO mentor_sessions (id, mentor_user_id, student_name, sector, topic, scheduled_slot, mode, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, 'Pending')
        """,
        (
            sess_id,
            int(mentor["id"]),
            user["name"][:160],
            (payload.sector or "Tech").strip()[:80],
            payload.topic.strip()[:220],
            payload.scheduled_slot.strip()[:120],
            (payload.mode or "Video + Whiteboard").strip()[:120],
        ),
    )
    return {"ok": True, "id": sess_id, "mentor_name": mentor["name"], "status": "Pending"}


@router.put("/mentor/profile")
def update_mentor_profile(
    payload: MentorProfileUpdate,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    execute("UPDATE users SET name = %s WHERE id = %s", (payload.name.strip()[:160], user["id"]))
    existing = fetch_one("SELECT user_id, links_json FROM student_profiles WHERE user_id = %s", (user["id"],))
    old_links = _parse_json_dict((existing or {}).get("links_json"))
    merged_links = {
        **old_links,
        "org": payload.org.strip(),
        "expertise": payload.expertise,
        "availability_slots": payload.availability_slots.strip(),
        "meeting_url": payload.meeting_url.strip(),
        "years_exp": payload.years_exp.strip(),
        "default_mode": payload.default_mode.strip() or "Video + Whiteboard",
        "accepting_students": bool(payload.accepting_students),
    }
    meta_links = json.dumps(merged_links)
    if existing:
        execute(
            """
            UPDATE student_profiles
            SET university = %s, headline = %s, bio = %s, links_json = %s
            WHERE user_id = %s
            """,
            (
                payload.domain.strip()[:200],
                payload.title.strip()[:255],
                payload.bio.strip(),
                meta_links,
                user["id"],
            ),
        )
    else:
        execute(
            """
            INSERT INTO student_profiles (user_id, handle, university, headline, bio, links_json)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                user["id"],
                f"mentor-{user['id']}",
                payload.domain.strip()[:200],
                payload.title.strip()[:255],
                payload.bio.strip(),
                meta_links,
            ),
        )
    return {"ok": True}


def _save_verification_proof(user: dict, payload: MentorProofInput, handle_prefix: str) -> dict:
    sp = fetch_one("SELECT user_id, links_json FROM student_profiles WHERE user_id = %s", (user["id"],))
    links = _parse_json_dict((sp or {}).get("links_json"))
    cur_stat = str(links.get("verification_status") or "pending").lower()
    next_stat = "verified" if cur_stat == "verified" else "pending"
    links.update(
        {
            "verification_status": next_stat,
            "proof_url": payload.proof_url.strip()[:300],
            "years_exp": payload.years_exp.strip()[:60],
            "verification_note": payload.verification_note.strip()[:500],
        }
    )
    if sp:
        execute("UPDATE student_profiles SET links_json = %s WHERE user_id = %s", (json.dumps(links), user["id"]))
    else:
        execute(
            "INSERT INTO student_profiles (user_id, handle, links_json) VALUES (%s, %s, %s)",
            (user["id"], f"{handle_prefix}-{user['id']}", json.dumps(links)),
        )
    return {"ok": True, "verification_status": next_stat}


@router.post("/mentor/verification-proof")
def submit_mentor_verification_proof(
    payload: MentorProofInput,
    user: dict = Depends(require_roles("mentor")),
) -> dict:
    return _save_verification_proof(user, payload, "mentor")


@router.put("/recruiter/profile")
def update_recruiter_profile(
    payload: RecruiterProfileUpdate,
    user: dict = Depends(require_roles("recruiter")),
) -> dict:
    execute("UPDATE users SET name = %s WHERE id = %s", (payload.name.strip()[:160], user["id"]))
    existing = fetch_one("SELECT user_id, links_json FROM student_profiles WHERE user_id = %s", (user["id"],))
    old_links = _parse_json_dict((existing or {}).get("links_json"))
    merged_links = {
        **old_links,
        "org": payload.org.strip()[:160],
        "location": payload.location.strip()[:160],
        "website": payload.website.strip()[:300],
        "hiring_focus": payload.hiring_focus,
        "proof_url": payload.proof_url.strip()[:300] or old_links.get("proof_url", ""),
        "company_size": payload.company_size.strip()[:80],
        "hiring_mode": payload.hiring_mode.strip()[:80],
        "contact_phone": payload.contact_phone.strip()[:60],
    }
    meta_links = json.dumps(merged_links)
    if existing:
        execute(
            """
            UPDATE student_profiles
            SET university = %s, headline = %s, bio = %s, links_json = %s
            WHERE user_id = %s
            """,
            (
                payload.domain.strip()[:200],
                payload.title.strip()[:255],
                payload.bio.strip(),
                meta_links,
                user["id"],
            ),
        )
    else:
        execute(
            """
            INSERT INTO student_profiles (user_id, handle, university, headline, bio, links_json)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (
                user["id"],
                f"recruiter-{user['id']}",
                payload.domain.strip()[:200],
                payload.title.strip()[:255],
                payload.bio.strip(),
                meta_links,
            ),
        )
    return {"ok": True}


@router.post("/recruiter/verification-proof")
def submit_recruiter_verification_proof(
    payload: MentorProofInput,
    user: dict = Depends(require_roles("recruiter")),
) -> dict:
    return _save_verification_proof(user, payload, "recruiter")


def fetch_recruiter_applicants_and_talent(user: dict) -> tuple[list[dict], list[dict]]:
    """Return applicants to this recruiter's openings plus active student talent pool with skills."""
    uid = int(user["id"])
    students = fetch_all(
        """
        SELECT u.id, u.name, u.email, sp.handle, sp.university, sp.headline,
               sp.target_company_id, sp.xp, sp.streak_days
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role = 'student' AND u.status = 'active'
        ORDER BY sp.xp DESC, u.created_at DESC
        LIMIT 80
        """
    )
    student_ids = [int(s["id"]) for s in students if s.get("id")]
    skills_by_uid: dict[int, list[dict]] = {}
    if student_ids:
        placeholders = ", ".join(["%s"] * len(student_ids))
        skill_rows = fetch_all(
            f"""
            SELECT user_id, name, level, verified
            FROM user_skills
            WHERE user_id IN ({placeholders})
            ORDER BY verified DESC, level DESC
            """,
            tuple(student_ids),
        )
        for sr in skill_rows:
            skills_by_uid.setdefault(int(sr["user_id"]), []).append(
                {
                    "name": sr["name"],
                    "level": int(sr.get("level") or 60),
                    "verified": bool(sr.get("verified")),
                }
            )

    talent_pool = []
    for st_row in students:
        sid = int(st_row["id"])
        sks = skills_by_uid.get(sid, [])
        clean_handle = (st_row.get("handle") or "").strip()
        portfolio_slug = f"{clean_handle}-{sid}" if clean_handle else str(sid)
        talent_pool.append(
            {
                "id": sid,
                "name": st_row.get("name") or "Student",
                "email": st_row.get("email") or "",
                "handle": clean_handle,
                "portfolio_slug": portfolio_slug,
                "university": st_row.get("university") or "AMPRIORA Student",
                "headline": st_row.get("headline") or "",
                "target_company_id": st_row.get("target_company_id") or "",
                "xp": int(st_row.get("xp") or 0),
                "streak_days": int(st_row.get("streak_days") or 1),
                "verified_count": sum(1 for sk in sks if sk["verified"]),
                "skills": sks[:10],
            }
        )

    if user["role"] == "admin":
        app_rows = fetch_all(
            """
            SELECT oa.user_id AS student_id, oa.opportunity_id, oa.updated_at,
                   o.title AS opp_title, o.org AS opp_org, o.opp_type, o.sector, o.req_skills_json,
                   u.name AS student_name, u.email AS student_email,
                   sp.handle, sp.university, sp.headline, sp.xp
            FROM opportunity_actions oa
            JOIN opportunities o ON o.id = oa.opportunity_id
            JOIN users u ON u.id = oa.user_id
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            WHERE oa.applied = 1 AND u.status = 'active'
            ORDER BY oa.updated_at DESC
            LIMIT 120
            """
        )
    else:
        app_rows = fetch_all(
            """
            SELECT oa.user_id AS student_id, oa.opportunity_id, oa.updated_at,
                   o.title AS opp_title, o.org AS opp_org, o.opp_type, o.sector, o.req_skills_json,
                   u.name AS student_name, u.email AS student_email,
                   sp.handle, sp.university, sp.headline, sp.xp
            FROM opportunity_actions oa
            JOIN opportunities o ON o.id = oa.opportunity_id
            JOIN users u ON u.id = oa.user_id
            LEFT JOIN student_profiles sp ON sp.user_id = u.id
            WHERE oa.applied = 1 AND o.posted_by_user_id = %s AND u.status = 'active'
            ORDER BY oa.updated_at DESC
            LIMIT 120
            """,
            (uid,),
        )

    applicants = []
    for ar in app_rows:
        sid = int(ar["student_id"])
        sks = skills_by_uid.get(sid, [])
        clean_handle = (ar.get("handle") or "").strip()
        portfolio_slug = f"{clean_handle}-{sid}" if clean_handle else str(sid)
        raw_req = ar.get("req_skills_json")
        if isinstance(raw_req, str):
            try:
                raw_req = json.loads(raw_req)
            except Exception:
                raw_req = []
        req_skills = raw_req if isinstance(raw_req, list) else []
        applicants.append(
            {
                "student_id": sid,
                "student_name": ar.get("student_name") or "Student",
                "student_email": ar.get("student_email") or "",
                "portfolio_slug": portfolio_slug,
                "university": ar.get("university") or "AMPRIORA Student",
                "headline": ar.get("headline") or "",
                "xp": int(ar.get("xp") or 0),
                "opportunity_id": ar["opportunity_id"],
                "opp_title": ar.get("opp_title") or "Opening",
                "opp_org": ar.get("opp_org") or "",
                "opp_type": ar.get("opp_type") or "Job",
                "sector": ar.get("sector") or "Tech",
                "req_skills": req_skills,
                "applied_at": str(ar.get("updated_at") or "")[:10],
                "verified_count": sum(1 for sk in sks if sk["verified"]),
                "skills": sks[:8],
            }
        )
    return applicants, talent_pool


@router.get("/recruiter/candidates")
def list_recruiter_candidates(
    user: dict = Depends(require_roles("recruiter", "admin")),
) -> dict:
    applicants, talent = fetch_recruiter_applicants_and_talent(user)
    return {"applicants": applicants, "talent_pool": talent}


@router.get("/mentor/mentees")
def list_mentor_mentees(user: dict = Depends(require_roles("mentor", "admin"))) -> dict:
    assigned = fetch_all(
        "SELECT * FROM mentor_mentees WHERE mentor_user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    )
    registered_students = fetch_all(
        """
        SELECT u.id, u.name, u.email, sp.university, sp.headline, sp.target_company_id, sp.xp, sp.streak_days
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role = 'student' AND u.status = 'active'
        ORDER BY u.created_at DESC
        LIMIT 50
        """
    )
    return {"mentees": assigned, "registered_students": registered_students}


@router.post("/mentor/mentees", status_code=status.HTTP_201_CREATED)
def add_mentor_mentee(
    payload: MentorMenteeInput,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    mentee_id = payload.id.strip()[:100] or f"m-{int(time.time() * 1000)}"
    execute(
        """
        INSERT INTO mentor_mentees
            (id, mentor_user_id, student_name, student_email, college, sector, target_role, readiness_pct, priority_gap, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        ON DUPLICATE KEY UPDATE
            target_role = VALUES(target_role),
            priority_gap = VALUES(priority_gap),
            status = VALUES(status)
        """,
        (
            mentee_id,
            user["id"],
            payload.student_name.strip()[:160],
            payload.student_email.strip()[:190],
            payload.college.strip()[:180],
            payload.sector.strip()[:80],
            payload.target_role.strip()[:200],
            payload.readiness_pct,
            payload.priority_gap.strip()[:160],
            payload.status.strip()[:60],
        ),
    )
    return {"ok": True, "id": mentee_id}


@router.delete("/mentor/mentees/{mentee_id}")
def remove_mentor_mentee(
    mentee_id: str,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    execute(
        "DELETE FROM mentor_mentees WHERE id = %s AND mentor_user_id = %s",
        (mentee_id, user["id"]),
    )
    return {"ok": True}


@router.get("/mentor/assignments")
def list_mentor_assignments(user: dict = Depends(require_roles("mentor", "admin"))) -> dict:
    rows = fetch_all(
        "SELECT * FROM mentor_assignments WHERE mentor_user_id = %s ORDER BY created_at DESC",
        (user["id"],),
    )
    return {"assignments": rows}


@router.post("/mentor/assignments", status_code=status.HTTP_201_CREATED)
def create_mentor_assignment(
    payload: MentorAssignmentInput,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    clean_type = payload.assignment_type.strip().lower()
    if clean_type not in ("sprint", "assessment", "milestone"):
        clean_type = "sprint"
    assign_id = payload.id.strip()[:100] or f"ma-{int(time.time() * 1000)}"
    execute(
        """
        INSERT INTO mentor_assignments
            (id, mentor_user_id, student_name, assignment_type, sector, title, due_date, notes, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Assigned')
        """,
        (
            assign_id,
            user["id"],
            payload.student_name.strip()[:160],
            clean_type,
            payload.sector.strip()[:80],
            payload.title.strip()[:220],
            payload.due_date.strip()[:80],
            payload.notes.strip(),
        ),
    )
    return {"ok": True, "id": assign_id}


@router.patch("/mentor/assignments/{assign_id}")
def toggle_mentor_assignment(
    assign_id: str,
    user: dict = Depends(get_current_user),
) -> dict:
    row = fetch_one("SELECT status FROM mentor_assignments WHERE id = %s", (assign_id,))
    if not row:
        return {"ok": True}
    next_status = "Assigned" if row["status"] == "Completed" else "Completed"
    execute("UPDATE mentor_assignments SET status = %s WHERE id = %s", (next_status, assign_id))
    return {"ok": True, "status": next_status}


@router.get("/mentor/students/{student_user_id}/progress")
def get_student_progress_for_mentor(
    student_user_id: int,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    stu = fetch_one(
        "SELECT id, name, email, role, status, created_at FROM users WHERE id = %s AND role = 'student'",
        (student_user_id,),
    )
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    sp = fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (student_user_id,)) or {}
    skills = fetch_all("SELECT name, level, category, verified FROM user_skills WHERE user_id = %s ORDER BY level DESC", (student_user_id,))
    items = fetch_all(
        "SELECT item_type, title, subtitle, period FROM profile_items WHERE user_id = %s ORDER BY id DESC LIMIT 12",
        (student_user_id,),
    )
    submissions = fetch_all(
        "SELECT id, sprint_id, sector, title, status, score, submitted_at FROM sprint_submissions WHERE user_id = %s ORDER BY submitted_at DESC LIMIT 8",
        (student_user_id,),
    )
    return {
        "student": stu,
        "profile": {
            "university": sp.get("university", ""),
            "headline": sp.get("headline", ""),
            "target_company_id": sp.get("target_company_id", ""),
            "xp": int(sp.get("xp") or 0),
            "streak_days": int(sp.get("streak_days") or 0),
        },
        "skills": skills,
        "items": items,
        "submissions": submissions,
    }


@router.post("/sprints/custom", status_code=status.HTTP_201_CREATED)
def create_custom_sprint_route(
    payload: CustomSprintInput,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    sprint_id = payload.id.strip()[:100] or f"sprint-custom-{int(time.time() * 1000)}"
    badge_title = payload.badge_title.strip()[:180] or f"48h Project · {payload.title.strip()[:28]}"
    execute(
        """
        INSERT INTO custom_sprints
            (id, created_by_user_id, posted_by, sector, difficulty, title, reward_xp, badge_title, skill_boost, brief, deliverable, rubric_json, steps_json)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            sprint_id,
            user["id"],
            user["name"][:160],
            payload.sector.strip()[:80] or "Tech",
            payload.difficulty.strip()[:60] or "Intermediate",
            payload.title.strip()[:220],
            payload.reward_xp,
            badge_title,
            payload.skill_boost.strip()[:160] or "System Design",
            payload.brief.strip()[:2500],
            payload.deliverable.strip()[:255],
            json.dumps(payload.rubric),
            json.dumps(payload.steps),
        ),
    )
    return {"ok": True, "id": sprint_id}


@router.delete("/sprints/custom/{sprint_id}")
def delete_custom_sprint_route(
    sprint_id: str,
    user: dict = Depends(require_roles("mentor", "admin")),
) -> dict:
    if user["role"] == "admin":
        execute("DELETE FROM custom_sprints WHERE id = %s", (sprint_id,))
    else:
        execute("DELETE FROM custom_sprints WHERE id = %s AND created_by_user_id = %s", (sprint_id, user["id"]))
    return {"ok": True}


def _format_verification_applicants(rows: list[dict], default_headline: str, default_domain: str) -> list[dict]:
    apps = []
    for m in rows:
        links = _parse_json_dict(m.get("links_json"))
        hiring_focus = links.get("hiring_focus")
        apps.append(
            {
                "id": int(m["id"]),
                "name": m["name"],
                "email": m["email"],
                "org": links.get("org") or m.get("university") or "",
                "domain": m.get("university") or default_domain,
                "headline": m.get("headline") or default_headline,
                "bio": m.get("bio") or "",
                "location": links.get("location") or "",
                "website": links.get("website") or "",
                "hiring_focus": hiring_focus if isinstance(hiring_focus, list) else [],
                "company_size": links.get("company_size") or "",
                "hiring_mode": links.get("hiring_mode") or "",
                "contact_phone": links.get("contact_phone") or "",
                "verification_status": links.get("verification_status") or "verified",
                "email_domain_type": links.get("email_domain_type") or "corporate",
                "proof_url": links.get("proof_url") or "",
                "years_exp": links.get("years_exp") or "",
                "verification_note": links.get("verification_note") or "",
            }
        )
    return apps


@router.get("/admin/overview")
def admin_overview(user: dict = Depends(require_roles("admin"))) -> dict:
    users = fetch_all(
        "SELECT id, name, email, role, status, created_at FROM users ORDER BY created_at DESC"
    )
    mentor_rows = fetch_all(
        """
        SELECT u.id, u.name, u.email, u.status, u.created_at, sp.headline, sp.university, sp.bio, sp.links_json
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role = 'mentor'
        ORDER BY u.created_at DESC
        """
    )
    recruiter_rows = fetch_all(
        """
        SELECT u.id, u.name, u.email, u.status, u.created_at, sp.headline, sp.university, sp.bio, sp.links_json
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role = 'recruiter'
        ORDER BY u.created_at DESC
        """
    )
    mentor_apps = _format_verification_applicants(mentor_rows, "Mentor Applicant", "Multi-Domain")
    recruiter_apps = _format_verification_applicants(recruiter_rows, "Recruiter Applicant", "Tech")
    opp_count = fetch_one("SELECT COUNT(*) AS cnt FROM opportunities") or {"cnt": 0}
    sprint_count = fetch_one("SELECT COUNT(*) AS cnt FROM sprint_submissions") or {"cnt": 0}
    ai_count = fetch_one("SELECT COUNT(*) AS cnt FROM ai_request_logs") or {"cnt": 0}

    # 1. Career conversion funnel (Students)
    stu_count_row = fetch_one("SELECT COUNT(*) AS cnt FROM users WHERE role = 'student'") or {"cnt": 0}
    setup_row = fetch_one(
        """
        SELECT COUNT(*) AS cnt
        FROM users u
        JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.role = 'student' AND sp.calibration_completed = 1
        """
    ) or {"cnt": 0}
    ver_badge_row = fetch_one(
        """
        SELECT COUNT(DISTINCT us.user_id) AS cnt
        FROM user_skills us
        JOIN users u ON u.id = us.user_id
        WHERE u.role = 'student' AND us.verified = 1
        """
    ) or {"cnt": 0}
    applied_stu_row = fetch_one(
        """
        SELECT COUNT(DISTINCT oa.user_id) AS cnt
        FROM opportunity_actions oa
        JOIN users u ON u.id = oa.user_id
        WHERE u.role = 'student' AND oa.applied = 1
        """
    ) or {"cnt": 0}

    funnel = {
        "registered_students": int(stu_count_row.get("cnt") or 0),
        "setup_completed": int(setup_row.get("cnt") or 0),
        "verified_badge_students": int(ver_badge_row.get("cnt") or 0),
        "applied_students": int(applied_stu_row.get("cnt") or 0),
    }

    # 2. Domain breakdown across Tech, Banking, Sports, Dance & Arts
    domain_counts = {"Tech": 0, "Banking": 0, "Sports": 0, "Dance & Arts": 0}
    for row in fetch_all("SELECT sector, COUNT(*) AS cnt FROM opportunities GROUP BY sector"):
        sec = row.get("sector") or "Tech"
        if sec in domain_counts:
            domain_counts[sec] += int(row.get("cnt") or 0)
    for row in fetch_all("SELECT sector, COUNT(*) AS cnt FROM assessment_records GROUP BY sector"):
        sec = row.get("sector") or "Tech"
        if sec in domain_counts:
            domain_counts[sec] += int(row.get("cnt") or 0)
    for row in fetch_all("SELECT sector, COUNT(*) AS cnt FROM sprint_submissions GROUP BY sector"):
        sec = row.get("sector") or "Tech"
        if sec in domain_counts:
            domain_counts[sec] += int(row.get("cnt") or 0)
    domain_breakdown = [{"sector": sec, "count": cnt} for sec, cnt in domain_counts.items()]

    # 3. Top verified placement-ready students leaderboard
    top_talent_rows = fetch_all(
        """
        SELECT u.id, u.name, u.email, sp.handle, sp.university, sp.headline, sp.xp, sp.streak_days,
               COALESCE(SUM(CASE WHEN us.verified = 1 THEN 1 ELSE 0 END), 0) AS verified_count
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        LEFT JOIN user_skills us ON us.user_id = u.id
        WHERE u.role = 'student' AND u.status = 'active'
        GROUP BY u.id, u.name, u.email, sp.handle, sp.university, sp.headline, sp.xp, sp.streak_days
        ORDER BY verified_count DESC, sp.xp DESC, u.id DESC
        LIMIT 8
        """
    )
    top_talent = []
    for tr in top_talent_rows:
        sid = int(tr["id"])
        clean_handle = str(tr.get("handle") or "").strip()
        top_talent.append(
            {
                "id": sid,
                "name": tr.get("name") or "Student",
                "email": tr.get("email") or "",
                "university": tr.get("university") or "AMPRIORA Student",
                "headline": tr.get("headline") or "",
                "xp": int(tr.get("xp") or 0),
                "streak_days": int(tr.get("streak_days") or 1),
                "verified_count": int(tr.get("verified_count") or 0),
                "portfolio_slug": f"{clean_handle}-{sid}" if clean_handle else str(sid),
            }
        )

    # 4. Hiring demand pulse (top opportunities by student applications)
    hot_opp_rows = fetch_all(
        """
        SELECT o.id, o.title, o.org, o.opp_type, o.sector, o.posted_by_label,
               COALESCE(SUM(CASE WHEN oa.applied = 1 THEN 1 ELSE 0 END), 0) AS applicant_count,
               COALESCE(SUM(CASE WHEN oa.saved = 1 THEN 1 ELSE 0 END), 0) AS saved_count
        FROM opportunities o
        LEFT JOIN opportunity_actions oa ON oa.opportunity_id = o.id
        GROUP BY o.id, o.title, o.org, o.opp_type, o.sector, o.posted_by_label, o.created_at
        ORDER BY applicant_count DESC, o.created_at DESC
        LIMIT 6
        """
    )
    hot_opportunities = [
        {
            "id": r["id"],
            "title": r["title"],
            "org": r["org"],
            "opp_type": r["opp_type"],
            "sector": r["sector"],
            "posted_by": r.get("posted_by_label") or r["org"],
            "applicant_count": int(r.get("applicant_count") or 0),
            "saved_count": int(r.get("saved_count") or 0),
        }
        for r in hot_opp_rows
    ]

    # 5. Live cross-platform audit feed
    audit_events = []
    for u in users[:6]:
        audit_events.append(
            {
                "type": "Account",
                "text": f"New {str(u.get('role') or 'student').title()} account: {u['name']} ({u['email']})",
                "ts": str(u.get("created_at") or ""),
            }
        )
    for op in fetch_all("SELECT title, org, posted_by_label, created_at FROM opportunities ORDER BY created_at DESC LIMIT 4"):
        audit_events.append(
            {
                "type": "Job",
                "text": f"Opportunity published: {op['title']} at {op['org']} ({op.get('posted_by_label') or 'Portal'})",
                "ts": str(op.get("created_at") or ""),
            }
        )
    for sb in fetch_all(
        """
        SELECT ss.title, ss.status, ss.submitted_at, u.name AS student_name
        FROM sprint_submissions ss
        JOIN users u ON u.id = ss.user_id
        ORDER BY ss.submitted_at DESC LIMIT 4
        """
    ):
        audit_events.append(
            {
                "type": "Sprint",
                "text": f"48h Mini Project ({sb['status']}): {sb['student_name']} — {sb['title']}",
                "ts": str(sb.get("submitted_at") or ""),
            }
        )
    for ann in fetch_all("SELECT title, audience, created_at FROM admin_announcements ORDER BY created_at DESC LIMIT 3"):
        audit_events.append(
            {
                "type": "Notice",
                "text": f"Broadcast ({ann.get('audience') or 'All Users'}): {ann['title']}",
                "ts": str(ann.get("created_at") or ""),
            }
        )
    audit_events.sort(key=lambda ev: ev.get("ts") or "", reverse=True)
    audit_feed = [
        {"type": ev["type"], "text": ev["text"], "time": ev["ts"][:16].replace("T", " ") or "Recent"}
        for ev in audit_events[:10]
    ]

    # 6. Exam security & AI / system telemetry
    assess_stats = fetch_one(
        """
        SELECT COUNT(*) AS taken,
               COALESCE(SUM(CASE WHEN passed = 1 THEN 1 ELSE 0 END), 0) AS passed,
               COALESCE(SUM(violations), 0) AS violations
        FROM assessment_records
        """
    ) or {"taken": 0, "passed": 0, "violations": 0}
    assess_taken = int(assess_stats.get("taken") or 0)
    assess_passed = int(assess_stats.get("passed") or 0)
    telemetry = {
        "db_connected": True,
        "gemini_configured": bool(settings.GEMINI_API_KEY),
        "grok_configured": bool(settings.GROK_API_KEY),
        "grok_flavor": settings.grok_flavor,
        "email_otp_enabled": settings.email_otp_enabled,
        "email_provider": settings.email_provider,
        "ai_requests_total": int(ai_count["cnt"]),
        "assessments_taken": assess_taken,
        "assessments_passed": assess_passed,
        "assessment_pass_rate": round((assess_passed / assess_taken) * 100) if assess_taken else 0,
        "proctor_violations": int(assess_stats.get("violations") or 0),
    }

    return {
        "users": users,
        "mentor_applications": mentor_apps,
        "recruiter_applications": recruiter_apps,
        "funnel": funnel,
        "domain_breakdown": domain_breakdown,
        "top_talent": top_talent,
        "hot_opportunities": hot_opportunities,
        "audit_feed": audit_feed,
        "telemetry": telemetry,
        "metrics": {
            "total_users": len(users),
            "opportunities": int(opp_count["cnt"]),
            "sprint_submissions": int(sprint_count["cnt"]),
            "ai_requests": int(ai_count["cnt"]),
            "pending_mentors": sum(1 for a in mentor_apps if a["verification_status"] == "pending"),
            "pending_recruiters": sum(1 for a in recruiter_apps if a["verification_status"] == "pending"),
        },
    }


@router.get("/admin/recruiters/{target_user_id}/profile")
def get_admin_recruiter_profile(
    target_user_id: int,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    rec = fetch_one(
        """
        SELECT u.id, u.name, u.email, u.role, u.status, u.created_at,
               sp.headline, sp.university, sp.bio, sp.links_json
        FROM users u
        LEFT JOIN student_profiles sp ON sp.user_id = u.id
        WHERE u.id = %s AND u.role = 'recruiter'
        """,
        (target_user_id,),
    )
    if not rec:
        raise HTTPException(status_code=404, detail="Recruiter profile not found.")
    links = _parse_json_dict(rec.get("links_json"))
    hiring_focus = links.get("hiring_focus")
    posting_rows = fetch_all(
        """
        SELECT o.id, o.title, o.org, o.opp_type, o.sector, o.location, o.stipend, o.created_at,
               COALESCE(SUM(CASE WHEN oa.applied = 1 THEN 1 ELSE 0 END), 0) AS applicant_count,
               COALESCE(SUM(CASE WHEN oa.saved = 1 THEN 1 ELSE 0 END), 0) AS saved_count
        FROM opportunities o
        LEFT JOIN opportunity_actions oa ON oa.opportunity_id = o.id
        WHERE o.posted_by_user_id = %s
        GROUP BY o.id, o.title, o.org, o.opp_type, o.sector, o.location, o.stipend, o.created_at
        ORDER BY o.created_at DESC
        """,
        (target_user_id,),
    )
    postings = [
        {
            "id": r["id"],
            "title": r["title"],
            "org": r["org"],
            "opp_type": r["opp_type"],
            "sector": r["sector"],
            "location": r.get("location") or "",
            "stipend": r.get("stipend") or "",
            "applicant_count": int(r.get("applicant_count") or 0),
            "saved_count": int(r.get("saved_count") or 0),
            "created_at": str(r.get("created_at") or "")[:10],
        }
        for r in posting_rows
    ]
    return {
        "id": int(rec["id"]),
        "name": rec["name"],
        "email": rec["email"],
        "status": rec.get("status") or "active",
        "created_at": str(rec.get("created_at") or "")[:10],
        "title": rec.get("headline") or "Talent Acquisition Lead",
        "org": links.get("org") or rec.get("university") or "",
        "domain": rec.get("university") or "Tech",
        "bio": rec.get("bio") or "",
        "location": links.get("location") or "",
        "website": links.get("website") or "",
        "proof_url": links.get("proof_url") or "",
        "hiring_focus": hiring_focus if isinstance(hiring_focus, list) else [],
        "company_size": links.get("company_size") or "",
        "hiring_mode": links.get("hiring_mode") or "",
        "contact_phone": links.get("contact_phone") or "",
        "verification_status": links.get("verification_status") or "pending",
        "email_domain_type": links.get("email_domain_type") or "corporate",
        "verification_note": links.get("verification_note") or "",
        "postings": postings,
        "stats": {
            "total_postings": len(postings),
            "total_applicants": sum(p["applicant_count"] for p in postings),
            "total_saved": sum(p["saved_count"] for p in postings),
        },
    }


@router.patch("/admin/mentors/{target_user_id}/verify")
@router.patch("/admin/recruiters/{target_user_id}/verify")
def verify_mentor_account(
    target_user_id: int,
    payload: MentorVerifyPatch,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    clean = payload.verification_status.strip().lower()
    if clean not in ("verified", "rejected", "pending"):
        raise HTTPException(status_code=400, detail="verification_status must be 'verified', 'rejected', or 'pending'.")
    target_u = fetch_one("SELECT role FROM users WHERE id = %s", (target_user_id,))
    handle_prefix = "recruiter" if (target_u or {}).get("role") == "recruiter" else "mentor"
    sp = fetch_one("SELECT user_id, links_json FROM student_profiles WHERE user_id = %s", (target_user_id,))
    links = _parse_json_dict((sp or {}).get("links_json"))
    links["verification_status"] = clean
    if sp:
        execute("UPDATE student_profiles SET links_json = %s WHERE user_id = %s", (json.dumps(links), target_user_id))
    else:
        execute(
            "INSERT INTO student_profiles (user_id, handle, links_json) VALUES (%s, %s, %s)",
            (target_user_id, f"{handle_prefix}-{target_user_id}", json.dumps(links)),
        )
    return {"ok": True, "verification_status": clean}


@router.patch("/admin/users/{target_user_id}/status")
def update_user_status(
    target_user_id: int,
    payload: UserStatusPatch,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    clean_status = payload.status.strip().lower()
    if clean_status not in ("active", "suspended"):
        raise HTTPException(status_code=400, detail="Status must be 'active' or 'suspended'.")
    if int(target_user_id) == int(user["id"]) and clean_status == "suspended":
        raise HTTPException(status_code=400, detail="You cannot suspend your own active Admin account.")
    execute("UPDATE users SET status = %s WHERE id = %s", (clean_status, target_user_id))
    return {"ok": True, "status": clean_status}


@router.post("/admin/team-admins", status_code=status.HTTP_201_CREATED)
def create_team_admin(
    payload: TeamAdminCreateInput,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    clean_name = payload.name.strip()[:160]
    clean_email = payload.email.strip().lower()[:190]
    if "@" not in clean_email or "." not in clean_email.split("@")[-1]:
        raise HTTPException(status_code=400, detail="Please enter a valid teammate email address.")
    existing = fetch_one("SELECT id, role FROM users WHERE LOWER(email) = %s", (clean_email,))
    if existing:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"An account with {clean_email} already exists ({existing['role']}). Use a dedicated admin email.",
        )
    pw_hash = hash_password(payload.password)
    new_uid = execute(
        "INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES (%s, %s, %s, 'admin', 'active', 1)",
        (clean_name, clean_email, pw_hash),
    )
    execute(
        """
        INSERT INTO student_profiles (user_id, handle, university, headline, bio, calibration_completed)
        VALUES (%s, %s, %s, %s, %s, 1)
        """,
        (
            new_uid,
            f"admin-{new_uid}",
            "AMPRIORA Operations HQ",
            "Team Administrator",
            f"Team Admin invited by {user['name']}.",
        ),
    )
    return {
        "ok": True,
        "user": {
            "id": int(new_uid),
            "name": clean_name,
            "email": clean_email,
            "role": "admin",
            "status": "active",
            "created_at": "Just now",
        },
    }


@router.get("/admin/announcements")
def list_announcements() -> dict:
    rows = fetch_all("SELECT * FROM admin_announcements ORDER BY created_at DESC LIMIT 20")
    return {"announcements": rows}


@router.post("/admin/announcements", status_code=status.HTTP_201_CREATED)
def publish_announcement(
    payload: AnnouncementInput,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    ann_id = execute(
        "INSERT INTO admin_announcements (author_user_id, title, message, audience) VALUES (%s, %s, %s, %s)",
        (user["id"], payload.title.strip(), payload.message.strip(), payload.audience.strip()),
    )
    return {"ok": True, "id": ann_id}


@router.delete("/admin/announcements/{ann_id}")
def delete_announcement(
    ann_id: int,
    user: dict = Depends(require_roles("admin")),
) -> dict:
    execute("DELETE FROM admin_announcements WHERE id = %s", (ann_id,))
    return {"ok": True}


_GALLERY_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}


def _humanize_gallery_title(filename: str) -> str:
    stem = Path(filename).stem
    cleaned = re.sub(r"[_\-]+", " ", stem).strip()
    return cleaned.title() if cleaned else "Group Moment"


@router.get("/gallery")
def list_group_gallery() -> dict:
    """Auto-discover group photos stored in ampriora/images/gallery/ merged with captions.json."""
    gallery_dir = FRONTEND_DIR / "images" / "gallery"
    captions_map: dict = {}
    if gallery_dir.exists():
        captions_file = gallery_dir / "captions.json"
        if captions_file.exists():
            try:
                raw_json = json.loads(captions_file.read_text(encoding="utf-8"))
                if isinstance(raw_json, dict):
                    captions_map = {
                        str(k): v
                        for k, v in raw_json.items()
                        if not str(k).startswith("_") and isinstance(v, dict)
                    }
            except Exception:
                captions_map = {}

    photos: list[dict] = []
    if gallery_dir.exists():
        for item in sorted(gallery_dir.iterdir(), key=lambda p: p.name.lower()):
            if not item.is_file():
                continue
            if item.name.startswith(".") or item.suffix.lower() not in _GALLERY_EXTS:
                continue
            meta = captions_map.get(item.name, {})
            photos.append(
                {
                    "file": item.name,
                    "src": f"/api/gallery/frame/{item.name}",
                    "title": str(meta.get("title") or _humanize_gallery_title(item.name)),
                    "category": str(meta.get("category") or "Team & Builders"),
                    "date": str(meta.get("date") or "2026"),
                    "location": str(meta.get("location") or "AMPRIORA"),
                    "caption": str(meta.get("caption") or "Shared memory from the AMPRIORA team."),
                    "featured": bool(meta.get("featured", False)),
                    "layout": str(meta.get("layout") or ""),
                    "order": int(meta.get("order")) if str(meta.get("order", "")).isdigit() else 999,
                }
            )

    # Sort by explicit order first, then featured, then filename
    photos.sort(key=lambda p: (p["order"], 0 if p["featured"] else 1, p["file"].lower()))
    return {"photos": photos, "count": len(photos)}


@router.get("/gallery/frame/{filename}")
def get_protected_gallery_frame(filename: str, request: Request):
    """Serve gallery frames only to in-page canvas viewer, stripping EXIF/GPS metadata."""
    if request.headers.get("x-amp-gallery-view") != "1" or request.headers.get("sec-fetch-mode") == "navigate":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Direct photo downloads are blocked. Open Group Gallery to view protected photos.",
        )

    gallery_root = (FRONTEND_DIR / "images" / "gallery").resolve()
    safe_name = Path(filename).name
    target = (gallery_root / safe_name).resolve()
    if (
        not safe_name
        or safe_name.startswith(".")
        or target.parent != gallery_root
        or not target.exists()
        or not target.is_file()
        or target.suffix.lower() not in _GALLERY_EXTS
    ):
        raise HTTPException(status_code=404, detail="Photo not found.")

    mime, _ = mimetypes.guess_type(str(target))
    raw_bytes = target.read_bytes()
    # Strip EXIF, GPS, camera model, and comment metadata on the fly
    if target.suffix.lower() in {".jpg", ".jpeg", ".png", ".webp"}:
        try:
            from PIL import Image, ImageOps

            with Image.open(io.BytesIO(raw_bytes)) as img:
                clean = ImageOps.exif_transpose(img)
                out_buf = io.BytesIO()
                fmt = "JPEG" if target.suffix.lower() in {".jpg", ".jpeg"} else target.suffix.lstrip(".").upper()
                if fmt == "JPEG" and clean.mode not in ("RGB", "L"):
                    clean = clean.convert("RGB")
                clean.save(out_buf, format=fmt, quality=92)
                raw_bytes = out_buf.getvalue()
        except Exception:
            pass

    return Response(
        content=raw_bytes,
        media_type=mime or "image/jpeg",
        headers={
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
            "Content-Disposition": "inline",
        },
    )


@router.get("/admin/proctor-logs")
def list_proctor_audit_logs(
    user: dict = Depends(require_roles("admin", "mentor")),
) -> dict:
    """Return recent exam & interview security audit logs for Admin/Mentor integrity review."""
    rows = fetch_all(
        """
        SELECT
            l.id,
            l.user_id,
            u.name AS student_name,
            u.email AS student_email,
            l.exam_key,
            l.exam_title,
            l.event_type,
            l.severity,
            l.details,
            l.strike_count,
            l.created_at
        FROM proctor_audit_logs l
        JOIN users u ON u.id = l.user_id
        ORDER BY l.created_at DESC
        LIMIT 60
        """
    )
    summary_row = fetch_one(
        """
        SELECT
            COUNT(*) AS total_events,
            SUM(CASE WHEN severity = 'locked' THEN 1 ELSE 0 END) AS auto_locks,
            SUM(CASE WHEN LEFT(event_type, 5) = 'face_' OR event_type = 'multi_face' THEN 1 ELSE 0 END) AS camera_flags
        FROM proctor_audit_logs
        """
    ) or {}
    return {
        "logs": rows,
        "summary": {
            "total_events": int(summary_row.get("total_events") or 0),
            "auto_locks": int(summary_row.get("auto_locks") or 0),
            "camera_flags": int(summary_row.get("camera_flags") or 0),
        },
    }
