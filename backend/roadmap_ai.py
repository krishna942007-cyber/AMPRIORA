"""Resume + Q&A Calibration Analyzer for accurate personalized student roadmaps."""

from __future__ import annotations

import json
import re
from typing import Any, Optional

from ai_service import generate_ai_response
from config import settings

_SECTOR_DEFAULTS: dict[str, list[str]] = {
    "Tech": [
        "Data Structures & Algorithms",
        "Python",
        "System Design",
        "SQL & Data Analytics",
        "Communication & STAR",
    ],
    "Banking": [
        "Banking & Financial Literacy",
        "Financial Risk & Accounting",
        "KYC & Compliance Operations",
        "MS Excel & Modeling",
        "Communication & STAR",
    ],
    "Sports": [
        "Sports Coaching & Tactics",
        "Strength & Conditioning",
        "Match Performance Analytics",
        "Communication & STAR",
    ],
    "Dance & Arts": [
        "Choreography & Stage Direction",
        "Classical / Contemporary Technique",
        "Portfolio & Audition Reel",
        "Communication & STAR",
    ],
}


def _infer_role_defaults(target_role: str, sector: str) -> list[str]:
    """Infer accurate company-ready skill columns from the target role/domain."""
    r = str(target_role or "").lower()
    if any(k in r for k in ("full stack", "fullstack", "mern", "mean")):
        return ["JavaScript & React", "REST APIs & Node.js", "SQL & Data Analytics", "System Design", "Git & CI/CD"]
    if any(k in r for k in ("web dev", "frontend", "front-end", "ui dev", "react", "next.js", "angular", "vue", "html")):
        return ["HTML & CSS", "JavaScript & React", "REST APIs & Node.js", "Git & CI/CD", "Communication & STAR"]
    if any(k in r for k in ("hackathon", "buildathon", "ideathon", "sprint", "mvp")):
        return ["Rapid Prototyping & MVP", "JavaScript & React", "REST APIs & Node.js", "Git & CI/CD", "Communication & STAR"]
    if any(k in r for k in ("data analyst", "data science", "analytics", "business intelligence", "power bi", "tableau")):
        return ["SQL & Data Analytics", "Python", "MS Excel & Modeling", "Data Visualization", "Communication & STAR"]
    if any(k in r for k in ("ai", "ml", "machine learning", "deep learning", "genai", "llm", "nlp")):
        return ["Python", "AI / ML & Prompt Engineering", "Data Structures & Algorithms", "SQL & Data Analytics", "System Design"]
    if any(k in r for k in ("devops", "cloud", "sre", "aws", "azure", "docker", "kubernetes")):
        return ["Git & CI/CD", "Cloud & Docker Containers", "System Design", "Python", "Communication & STAR"]
    if any(k in r for k in ("cyber", "security", "infosec", "pentest", "soc")):
        return ["Web Security & OWASP", "Networking & Linux", "Python", "System Design", "Communication & STAR"]
    if any(k in r for k in ("backend", "api", "spring", "java", "c++", "systems", "sde", "software")):
        return ["Data Structures & Algorithms", "System Design", "SQL & Data Analytics", "Git & CI/CD", "Communication & STAR"]
    if any(k in r for k in ("mobile", "android", "ios", "flutter", "react native")):
        return ["Mobile App UI", "JavaScript & React", "REST APIs & Node.js", "Git & CI/CD", "Communication & STAR"]
    if any(k in r for k in ("product", "business", "management", "consulting", "strategy", "operations")):
        return ["Product Strategy & PRDs", "SQL & Data Analytics", "MS Excel & Modeling", "Communication & STAR", "Project Execution"]
    return _SECTOR_DEFAULTS.get(sector, _SECTOR_DEFAULTS["Tech"])


def _infer_sector(raw_domain: str, profile: dict[str, Any], target_role: str) -> str:
    clean = (raw_domain or "").strip()
    if clean in _SECTOR_DEFAULTS:
        return clean
    blob = " ".join(
        [
            clean,
            target_role or "",
            str(profile.get("headline") or ""),
            " ".join(str(s.get("name", s)) for s in (profile.get("skills") or [])),
        ]
    ).lower()
    if any(k in blob for k in ("bank", "finance", "kyc", "credit", "tally", "audit", "commerce", "ca ")):
        return "Banking"
    if any(k in blob for k in ("sport", "coach", "cricket", "football", "athletic", "fitness")):
        return "Sports"
    if any(k in blob for k in ("dance", "choreo", "kathak", "stage", "music", "arts", "performing")):
        return "Dance & Arts"
    return "Tech"


def _calibrate_skills(
    raw_skills: list[dict[str, Any]],
    projects_count: int,
    experience_count: int,
    skill_ratings: dict[str, str],
    mini_checks: list[dict[str, Any]],
    sector: str,
    target_role: str = "",
) -> tuple[list[dict[str, Any]], list[str], list[str]]:
    rating_scores = {
        "beginner": 46,
        "intermediate": 72,
        "interview_ready": 85,
    }
    check_bonus: dict[str, int] = {}
    for chk in mini_checks:
        sk = str(chk.get("skill") or "").strip().lower()
        if not sk:
            continue
        is_ok = bool(chk.get("is_correct"))
        check_bonus[sk] = check_bonus.get(sk, 0) + (6 if is_ok else -6)

    evidence_boost = min(8, projects_count * 3 + experience_count * 4)
    normalized_ratings = {str(k).strip().lower(): str(v).strip().lower() for k, v in (skill_ratings or {}).items()}

    calibrated: list[dict[str, Any]] = []
    seen: set[str] = set()
    for item in raw_skills:
        if isinstance(item, dict):
            name = str(item.get("name") or "").strip()
            base_lvl = int(item.get("level") or 65)
            cat = str(item.get("category") or "Technical")
            verified = bool(item.get("verified"))
        else:
            name = str(item).strip()
            base_lvl = 65
            cat = "Technical"
            verified = False
        if not name or name.lower() in seen:
            continue
        seen.add(name.lower())

        rated_key = normalized_ratings.get(name.lower(), "")
        if rated_key in rating_scores and not verified:
            lvl = rating_scores[rated_key] + (evidence_boost // 2 if rated_key != "beginner" else 0)
        else:
            lvl = base_lvl + (evidence_boost // 3 if not verified else 0)

        lvl += check_bonus.get(name.lower(), 0)
        lvl = max(32, min(95 if verified else 89, int(lvl)))
        calibrated.append({"name": name, "level": lvl, "category": cat, "verified": verified})

    # Ensure role/sector-matched skills are represented for gap analysis
    for req in _infer_role_defaults(target_role, sector):
        if req.lower() not in seen and len(calibrated) < 10:
            rated_key = normalized_ratings.get(req.lower(), "")
            lvl = rating_scores.get(rated_key, 42)
            calibrated.append({"name": req, "level": lvl, "category": sector if sector != "Tech" else "Technical", "verified": False})
            seen.add(req.lower())

    calibrated.sort(key=lambda s: (-1 if s["verified"] else 0, -s["level"]))
    strengths = [s["name"] for s in calibrated if s["level"] >= 72][:4]
    gaps = [s["name"] for s in sorted(calibrated, key=lambda x: x["level"]) if s["level"] < 75][:4]
    return calibrated, strengths, gaps


def _build_calibrated_roadmap(
    track_id: str,
    sector: str,
    target_role: str,
    target_company: str,
    timeline: str,
    weekly_hours: int,
    primary_blocker: str,
    calibrated_skills: list[dict[str, Any]],
    priority_gaps: list[str],
    projects_count: int,
) -> list[dict[str, Any]]:
    timeline_tags = {
        "under_1m": ("Week 1 · High-Priority Fixes", "Weeks 2–3 · Proof & Testing", "Week 4 · Mock & Final Polish"),
        "1_to_3m": ("Weeks 1–3 · Core Foundation", "Weeks 4–6 · Hands-On Proof", "Weeks 7–10 · Interview Mastery"),
        "3_to_6m": ("Month 1 · Deep Skill Mastery", "Months 2–3 · Capstone Sprints", "Month 4+ · Mock Rounds & Applications"),
    }.get(timeline, ("Weeks 1–3 · Core Foundation", "Weeks 4–6 · Hands-On Proof", "Weeks 7–10 · Interview Mastery"))

    gap1 = priority_gaps[0] if priority_gaps else (_SECTOR_DEFAULTS.get(sector, ["Core Skills"])[0])
    gap2 = priority_gaps[1] if len(priority_gaps) > 1 else (_SECTOR_DEFAULTS.get(sector, ["System Design", "SQL"])[1])
    top_sk = calibrated_skills[0]["name"] if calibrated_skills else gap1
    hrs_unit = max(3, min(14, round(weekly_hours * 0.6)))

    tasks_phase1: list[dict[str, Any]] = []
    tasks_phase2: list[dict[str, Any]] = []
    tasks_phase3: list[dict[str, Any]] = []

    if primary_blocker == "projects_proof" or projects_count == 0:
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-1",
                "title": f"Complete a 48h Proof Sprint to build verified proof in {gap1}",
                "category": "Project",
                "skillBoost": gap1,
                "boostAmt": 18,
                "estHours": f"{hrs_unit}h",
                "linkView": "proof-sprints",
            }
        )
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-2",
                "title": f"Pass the {gap2} Skill Assessment (75%+ verified badge)",
                "category": "Assessment",
                "skillBoost": gap2,
                "boostAmt": 16,
                "estHours": f"{max(2, hrs_unit - 2)}h",
                "linkView": "assessments",
            }
        )
    elif primary_blocker == "resume_ats":
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-1",
                "title": f"Optimize Resume keywords & impact bullets for {target_role} in AI Resume Studio",
                "category": "Resume",
                "skillBoost": top_sk,
                "boostAmt": 14,
                "estHours": "3h",
                "linkView": "resume",
            }
        )
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-2",
                "title": f"Close skill gap in {gap1} via focused practice & assessment",
                "category": "Core Skill",
                "skillBoost": gap1,
                "boostAmt": 16,
                "estHours": f"{hrs_unit}h",
                "linkView": "assessments",
            }
        )
    elif primary_blocker == "spoken_hr":
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-1",
                "title": f"Practice {target_role} intro & STAR answers in Speaking & HR Coach",
                "category": "Interview",
                "skillBoost": "Communication & STAR",
                "boostAmt": 18,
                "estHours": "4h",
                "linkView": "personality",
            }
        )
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-2",
                "title": f"Strengthen {gap1} fundamentals with a verified skill check",
                "category": "Core Skill",
                "skillBoost": gap1,
                "boostAmt": 15,
                "estHours": f"{hrs_unit}h",
                "linkView": "assessments",
            }
        )
    else:
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-1",
                "title": f"Reach 75%+ proficiency in {gap1} & verify via proctored test",
                "category": "Core Skill",
                "skillBoost": gap1,
                "boostAmt": 18,
                "estHours": f"{hrs_unit}h",
                "linkView": "assessments",
            }
        )
        tasks_phase1.append(
            {
                "id": f"{track_id}-cal-2",
                "title": f"Bridge secondary gap in {gap2} through applied problem solving",
                "category": "Core Skill",
                "skillBoost": gap2,
                "boostAmt": 15,
                "estHours": f"{max(3, hrs_unit - 1)}h",
                "linkView": "assessments",
            }
        )

    sprint_focus = f"{gap1} & {top_sk}" if gap1.lower() != top_sk.lower() else (f"{gap1} & {gap2}" if gap1.lower() != gap2.lower() else f"{gap1} for {target_role}")
    tasks_phase2.append(
        {
            "id": f"{track_id}-cal-3",
            "title": f"Ship 1 mentor-reviewed 48h Proof Sprint showcasing {sprint_focus}",
            "category": "Project",
            "skillBoost": gap1,
            "boostAmt": 18,
            "estHours": f"{max(4, hrs_unit)}h",
            "linkView": "proof-sprints",
        }
    )
    tasks_phase2.append(
        {
            "id": f"{track_id}-cal-4",
            "title": f"Tailor ATS Resume & Portfolio QR Card for {target_company}",
            "category": "Resume",
            "skillBoost": top_sk,
            "boostAmt": 12,
            "estHours": "3h",
            "linkView": "resume",
        }
    )

    tasks_phase3.append(
        {
            "id": f"{track_id}-cal-5",
            "title": f"Complete Mock Aptitude, GD & HR Interview rounds for {target_role}",
            "category": "Interview",
            "skillBoost": "Communication & STAR",
            "boostAmt": 15,
            "estHours": "4h",
            "linkView": "interview",
        }
    )
    tasks_phase3.append(
        {
            "id": f"{track_id}-cal-6",
            "title": f"Apply to matched {sector} openings & book 1-on-1 Mentor feedback",
            "category": "Career Launch",
            "skillBoost": gap2,
            "boostAmt": 10,
            "estHours": "2h",
            "linkView": "opportunities",
        }
    )

    return [
        {"phase": f"Phase 01 · {timeline_tags[0].split('·')[1].strip()}", "tag": timeline_tags[0].split("·")[0].strip(), "tasks": tasks_phase1},
        {"phase": f"Phase 02 · {timeline_tags[1].split('·')[1].strip()}", "tag": timeline_tags[1].split("·")[0].strip(), "tasks": tasks_phase2},
        {"phase": f"Phase 03 · {timeline_tags[2].split('·')[1].strip()}", "tag": timeline_tags[2].split("·")[0].strip(), "tasks": tasks_phase3},
    ]


def _maybe_ai_diagnosis(
    target_role: str,
    target_company: str,
    sector: str,
    timeline: str,
    weekly_hours: int,
    blocker: str,
    strengths: list[str],
    gaps: list[str],
    projects_count: int,
    experience_count: int,
    fallback_summary: str,
    user_id: Optional[int],
) -> tuple[str, str]:
    # Deterministic tailored diagnosis is instantaneous (<1ms) and avoids multi-second LLM stalls.
    return fallback_summary, "rule_engine"


def analyze_resume_and_qa_roadmap(
    profile: dict[str, Any],
    answers: dict[str, Any],
    user_id: Optional[int] = None,
) -> dict[str, Any]:
    """Combine parsed resume data and calibration Q&A answers into calibrated skills & roadmap."""
    target_role = str(answers.get("target_role") or "").strip() or str(profile.get("headline") or "").strip() or "Career Readiness Candidate"
    target_company = str(answers.get("target_company") or "").strip() or "Target Role"
    sector = _infer_sector(str(answers.get("target_domain") or ""), profile, target_role)
    timeline = str(answers.get("timeline") or "1_to_3m").strip()
    try:
        weekly_hours = max(3, min(50, int(answers.get("weekly_hours") or 10)))
    except (TypeError, ValueError):
        weekly_hours = 10
    blocker = str(answers.get("primary_blocker") or "projects_proof").strip()
    goal_type = str(answers.get("goal_type") or "placement").strip()

    projects_count = len(profile.get("projects") or [])
    experience_count = len(profile.get("experience") or [])
    skill_ratings = answers.get("skill_ratings") if isinstance(answers.get("skill_ratings"), dict) else {}
    mini_checks = answers.get("mini_checks") if isinstance(answers.get("mini_checks"), list) else []

    calibrated_skills, strengths, priority_gaps = _calibrate_skills(
        raw_skills=list(profile.get("skills") or []),
        projects_count=projects_count,
        experience_count=experience_count,
        skill_ratings=skill_ratings,
        mini_checks=mini_checks,
        sector=sector,
        target_role=target_role,
    )

    track_id = f"cal-{re.sub(r'[^a-z0-9]+', '-', target_company.lower()).strip('-') or 'goal'}"
    roadmap = _build_calibrated_roadmap(
        track_id=track_id,
        sector=sector,
        target_role=target_role,
        target_company=target_company,
        timeline=timeline,
        weekly_hours=weekly_hours,
        primary_blocker=blocker,
        calibrated_skills=calibrated_skills,
        priority_gaps=priority_gaps,
        projects_count=projects_count,
    )

    blocker_labels = {
        "theory_dsa": "Core Concepts & Technical Depth",
        "projects_proof": "Hands-On Projects & Verified Proof",
        "resume_ats": "Resume Structure & ATS Shortlisting",
        "spoken_hr": "Spoken English & HR Interview Confidence",
    }
    timeline_labels = {
        "under_1m": "under 30 days",
        "1_to_3m": "1–3 months",
        "3_to_6m": "3–6+ months",
    }
    fallback_summary = (
        f"Based on your resume ({projects_count} project(s), {experience_count} experience) and calibration answers "
        f"({timeline_labels.get(timeline, '1–3 months')} goal at {weekly_hours}h/week targeting {target_role}), "
        f"your strongest areas are {', '.join(strengths[:2]) or 'core fundamentals'}, while your #1 priority is "
        f"{blocker_labels.get(blocker, 'closing priority skill gaps')} ({', '.join(priority_gaps[:2]) or sector})."
    )
    diagnosis_summary, provider_used = _maybe_ai_diagnosis(
        target_role=target_role,
        target_company=target_company,
        sector=sector,
        timeline=timeline,
        weekly_hours=weekly_hours,
        blocker=blocker,
        strengths=strengths,
        gaps=priority_gaps,
        projects_count=projects_count,
        experience_count=experience_count,
        fallback_summary=fallback_summary,
        user_id=user_id,
    )

    required_skills = [
        {"name": s["name"], "target": 85 if idx == 0 else 80 if idx < 3 else 75}
        for idx, s in enumerate(calibrated_skills[:5])
    ]

    calibration_payload = {
        "goal_type": goal_type,
        "target_domain": sector,
        "target_role": target_role,
        "target_company": target_company,
        "timeline": timeline,
        "weekly_hours": weekly_hours,
        "primary_blocker": blocker,
        "skill_ratings": skill_ratings,
        "mini_checks": mini_checks,
        "strengths": strengths,
        "priority_gaps": priority_gaps,
        "diagnosis_summary": diagnosis_summary,
        "provider_used": provider_used,
    }

    return {
        "ok": True,
        "calibration": calibration_payload,
        "skills": calibrated_skills,
        "track": {
            "id": track_id,
            "company": target_company,
            "role_title": target_role,
            "sector": sector,
            "location": "India / Hybrid",
            "avg_comp": "Calibrated Personal Roadmap",
            "required_skills": required_skills,
            "weekly_tasks": roadmap,
        },
        "diagnosis_summary": diagnosis_summary,
        "strengths": strengths,
        "priority_gaps": priority_gaps,
        "provider_used": provider_used,
    }
