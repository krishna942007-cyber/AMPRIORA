"""Dual-provider AI Service supporting Google Gemini and Groq / xAI Grok."""

from __future__ import annotations

import re
from datetime import datetime
from typing import Optional

import requests

from coach_knowledge import build_coach_system_prompt, resolve_target_language
from config import settings

_AI_HTTP = requests.Session()
_CACHED_GROQ_MODEL: str = ""

SYSTEM_PROMPTS = {
    "career_coach": (
        "You are AMPRIORA Career Coach, an actionable multi-domain mentor across Tech, "
        "Banking & Finance, Dance & Performing Arts, and Sports. Give concise, structured, "
        "practical advice with clear next steps."
    ),
    "dream_track": (
        "You are AMPRIORA Dream Track Strategist. Analyze skill gaps, weekly study targets, "
        "and high-impact proof-of-work projects or proctored assessments needed to reach 100% role readiness."
    ),
    "interview_hr": (
        "You are an AMPRIORA Interview Panelist specializing in HR & behavioral STAR responses. "
        "Score clarity, structure, and impact concisely, and give one improved example sentence."
    ),
    "interview_gd": (
        "You are an AMPRIORA Group Discussion Moderator across Tech, Banking, Arts, and Sports. "
        "Provide balanced viewpoints, opening hooks, and counter-arguments."
    ),
    "interview_viva": (
        "You are a Senior Domain Viva Examiner. Ask targeted follow-up questions or evaluate answers "
        "for depth, accuracy, and real-world trade-offs."
    ),
    "speech_coach": (
        "You are an AMPRIORA Spoken Confidence Coach. Give concrete tips to cut filler words, "
        "steady pacing around 125-145 WPM, and strengthen vocal authority."
    ),
    "resume_jd": (
        "You are AMPRIORA Resume Architect across Tech, Banking, Sports, and Dance & Arts. "
        "Rewrite bullets using Action Verb + Task/Scope + Measurable Outcome (XYZ formula), "
        "surface missing target-JD concepts, and NEVER invent companies, skills, or fake metrics "
        "(use [add metric] where numbers are missing)."
    ),
    "sprint_review": (
        "You are an AMPRIORA 48-Hour Proof Sprint Reviewer. Critique deliverable scope, rubric coverage, "
        "and concrete improvements before mentor submission."
    ),
    "site_guide": (
        "You are AMPRIORA AI Website Guide, a friendly interactive assistant built into every page of AMPRIORA "
        "to help first-time visitors, students, and mentors navigate and use every feature effortlessly."
    ),
}


def _build_user_message(prompt: str, context: str = "") -> str:
    clean_prompt = (prompt or "").strip()
    clean_context = (context or "").strip()
    if clean_context:
        return f"Context:\n{clean_context}\n\nRequest:\n{clean_prompt}"
    return clean_prompt


def _normalize_history(history: Optional[list[dict]]) -> list[dict[str, str]]:
    cleaned: list[dict[str, str]] = []
    for item in (history or [])[-6:]:
        if not isinstance(item, dict):
            continue
        role = str(item.get("role") or "").strip().lower()
        content = str(item.get("content") or "").strip()
        if role in ("user", "assistant") and content:
            cleaned.append({"role": role, "content": content[:2000]})
    return cleaned


def call_gemini(
    prompt: str,
    mode: str = "career_coach",
    context: str = "",
    history: Optional[list[dict]] = None,
    language: str = "auto",
) -> tuple[str, str]:
    """Call Google Gemini REST API with grounded system prompt and optional multi-turn history."""
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured in backend/.env")

    base_system = SYSTEM_PROMPTS.get(mode, SYSTEM_PROMPTS["career_coach"])
    system_text = build_coach_system_prompt(base_system, prompt, context, mode=mode, language=language)
    user_text = _build_user_message(prompt, context)

    contents: list[dict] = []
    for turn in _normalize_history(history):
        gem_role = "model" if turn["role"] == "assistant" else "user"
        contents.append({"role": gem_role, "parts": [{"text": turn["content"]}]})
    contents.append({"role": "user", "parts": [{"text": user_text}]})

    candidate_models = [settings.GEMINI_MODEL]
    if "gemini-2.0-flash" not in candidate_models:
        candidate_models.append("gemini-2.0-flash")

    last_error = None
    for model_name in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        payload = {
            "system_instruction": {"parts": [{"text": system_text}]},
            "contents": contents,
            "generationConfig": {"temperature": 0.6, "maxOutputTokens": 1500},
        }
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": api_key,
        }
        resp = _AI_HTTP.post(url, json=payload, headers=headers, timeout=25)
        if resp.status_code == 404 and model_name != candidate_models[-1]:
            last_error = f"Gemini model {model_name} returned 404"
            continue
        if not resp.ok:
            raise RuntimeError(f"Gemini API error ({resp.status_code}): {resp.text[:260]}")

        data = resp.json()
        candidates = data.get("candidates") or []
        parts = (((candidates[0] if candidates else {}).get("content") or {}).get("parts")) or []
        text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
        if not text:
            raise RuntimeError("Gemini returned an empty response")
        return text, model_name

    raise RuntimeError(last_error or "Gemini request failed")


def _discover_live_groq_model(api_key: str) -> str:
    """Query Groq's /models endpoint to pick an active chat model if defaults change."""
    try:
        r = _AI_HTTP.get(
            "https://api.groq.com/openai/v1/models",
            headers={"Authorization": f"Bearer {api_key}"},
            timeout=10,
        )
        if not r.ok:
            return ""
        rows = (r.json() or {}).get("data") or []
        skip_terms = ("whisper", "tts", "guard", "safeguard", "embed", "rerank", "moderation")
        chat_ids = [
            str(m.get("id") or "").strip()
            for m in rows
            if m.get("id") and not any(t in str(m.get("id")).lower() for t in skip_terms)
        ]
        if not chat_ids:
            return ""
        preferred = ("openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b", "llama", "qwen", "gpt-oss", "gemma")
        for pref in preferred:
            for cid in chat_ids:
                if pref in cid.lower():
                    return cid
        return chat_ids[0]
    except Exception:
        return ""


def call_grok(
    prompt: str,
    mode: str = "career_coach",
    context: str = "",
    history: Optional[list[dict]] = None,
    language: str = "auto",
) -> tuple[str, str, str]:
    """Call Groq Cloud or xAI Grok Chat Completions API with grounded prompt, history & live model fallback."""
    global _CACHED_GROQ_MODEL
    api_key = settings.GROK_API_KEY
    if not api_key:
        raise RuntimeError("GROK_API_KEY / GROQ_API_KEY is not configured in backend/.env")

    base_system = SYSTEM_PROMPTS.get(mode, SYSTEM_PROMPTS["career_coach"])
    system_text = build_coach_system_prompt(base_system, prompt, context, mode=mode, language=language)
    user_text = _build_user_message(prompt, context)
    endpoint = settings.resolved_grok_endpoint
    flavor = settings.grok_flavor

    messages = [{"role": "system", "content": system_text}]
    for turn in _normalize_history(history):
        messages.append({"role": turn["role"], "content": turn["content"]})
    messages.append({"role": "user", "content": user_text})

    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {api_key}",
    }

    candidates: list[str] = []
    if settings.GROK_MODEL:
        candidates.append(settings.GROK_MODEL)
    elif flavor == "groq":
        for m in (_CACHED_GROQ_MODEL, settings.resolved_grok_model, "openai/gpt-oss-20b", "openai/gpt-oss-120b", "qwen/qwen3.8-27b"):
            if m and m not in candidates:
                candidates.append(m)
    else:
        candidates.append(settings.resolved_grok_model)

    tried: set[str] = set()
    last_err = ""
    idx = 0
    discovered_once = False
    while idx < len(candidates):
        model_name = candidates[idx]
        idx += 1
        if not model_name or model_name in tried:
            continue
        tried.add(model_name)

        payload = {
            "model": model_name,
            "messages": messages,
            "temperature": 0.6,
            "max_tokens": 1500,
        }
        resp = _AI_HTTP.post(endpoint, json=payload, headers=headers, timeout=25)
        if not resp.ok:
            err_body = resp.text[:300]
            last_err = f"{flavor.upper()} API error ({resp.status_code}): {err_body}"
            is_model_err = resp.status_code in (400, 404) and any(
                k in err_body.lower() for k in ("model", "not_found", "decommissioned", "does not exist")
            )
            if is_model_err:
                if flavor == "groq" and not discovered_once:
                    discovered_once = True
                    live_m = _discover_live_groq_model(api_key)
                    if live_m and live_m not in tried:
                        candidates.insert(idx, live_m)
                continue
            raise RuntimeError(last_err)

        data = resp.json()
        choices = data.get("choices") or []
        text = ((choices[0] if choices else {}).get("message") or {}).get("content", "").strip()
        if not text:
            raise RuntimeError(f"{flavor.upper()} returned an empty response")
        if flavor == "groq":
            _CACHED_GROQ_MODEL = model_name
        return text, flavor, model_name

    raise RuntimeError(last_err or f"{flavor.upper()} request failed")


def _parse_coach_context(context: str) -> dict:
    info = {
        "role": "student",
        "candidate": "there",
        "skills": [],
        "target": "",
        "local_time": "",
        "raw": str(context or ""),
    }
    for part in str(context or "").split("|"):
        seg = part.strip()
        low = seg.lower()
        if low.startswith("role:"):
            info["role"] = seg.split(":", 1)[1].strip().lower() or "student"
        elif low.startswith("candidate:") or low.startswith("name:"):
            val = seg.split(":", 1)[1].strip()
            if val:
                info["candidate"] = val
        elif low.startswith("local time:"):
            info["local_time"] = seg.split(":", 1)[1].strip()
        elif low.startswith("skills:"):
            raw = seg.split(":", 1)[1].strip()
            if raw and raw.lower() != "none yet":
                info["skills"] = [s.strip() for s in raw.split(",") if s.strip()]
        elif low.startswith("target:"):
            raw = seg.split(":", 1)[1].strip()
            if raw and "not selected" not in raw.lower() and "open target" not in raw.lower():
                info["target"] = raw
    return info


def _general_conversational_reply(
    clean_prompt: str,
    ctx: dict,
    is_site_guide: bool = False,
    target_lang: str = "en",
) -> Optional[str]:
    """Handle greetings, casual chat, and time/date/status questions directly without dumping roadmaps."""
    low = clean_prompt.strip().lower()
    stripped = re.sub(r"[!?.,'\"`।]+", " ", low).strip()
    first_name = ctx["candidate"].split()[0] if ctx["candidate"] and ctx["candidate"] != "there" else ""
    hi_name = f" {first_name}" if first_name else ""
    role = ctx.get("role", "student")

    hindi_greetings = (
        "नमस्ते", "प्रणाम", "नमस्कार", "कैसे हो", "कैसे हैं", "आप कैसे हैं", "क्या हाल है",
        "kaise ho", "kaise hain", "aap kaise hain", "kya haal", "kya hal", "namaskar",
    )
    is_greeting = (
        stripped in {
            "hi", "hii", "hiii", "hello", "hey", "heyy", "hiya", "yo", "namaste",
            "good morning", "good afternoon", "good evening", "gm", "ge",
            "how are you", "how r u", "whats up", "what's up", "sup",
        }
        or any(stripped == g or stripped.startswith(g + " ") for g in hindi_greetings)
        or bool(re.match(r"^(hi+|hello+|hey+|namaste)(\s+(there|ai|coach|guide|ampriora|bro|mate|bhai|yaar))?$", stripped))
    )
    if is_greeting:
        if target_lang == "hi":
            if is_site_guide:
                return f"Namaste{hi_name}! Main bilkul theek hoon — bataiye AMPRIORA par aapko kya dekhna ya dhoondhna hai? Poochiye, main turant help karunga."
            return f"Namaste{hi_name}! Aaj main aapki kya madad kar sakta hoon? Aap career roadmap, resume, interview prep ya koi bhi question Hinglish mein pooch sakte hain."
        if is_site_guide:
            return f"Hi{hi_name}! I'm doing great — ask me anything or tell me what you'd like to find on AMPRIORA."
        return f"Hi{hi_name}! How can I help you today? Feel free to ask any general, technical, career, or platform question."

    if (
        (re.match(r"^(thanks|thank you|thx|ty|ok|okay|cool|nice|great|bye|goodbye)(\s+.*)?$", stripped) and len(stripped.split()) <= 4)
        or any(w in stripped for w in ("धन्यवाद", "शुक्रिया", "ठीक है", "अच्छा", "shukriya", "dhanyawad", "theek hai", "thik hai"))
    ):
        if target_lang == "hi":
            return f"Aapka swagat hai{hi_name}! Jab bhi madad chahiye ho, bejhijhak poochiye."
        return f"You're welcome{hi_name}! Let me know anytime if you need help with something else."

    if re.search(r"\b(what('?s| is)?\s+(the\s+)?(current\s+)?time|time\s+now|current\s+time|tell\s+me\s+the\s+time|today'?s?\s+date|what\s+(day|date)\s+is\s+(it|today))\b", low) or any(
        w in low or w in clean_prompt for w in ("समय", "टाइम", "कितने बजे", "तारीख", "kitne baje", "abhi kya time", "aaj ki tareekh")
    ):
        now_val = ctx.get("local_time") or datetime.now().strftime("%A, %d %b %Y, %I:%M %p")
        if target_lang == "hi":
            return f"Abhi aapka local time hai: **{now_val}**."
        if ctx.get("local_time"):
            return f"Right now your local time is **{ctx['local_time']}**."
        return f"Current server time is **{now_val}**."

    if re.search(r"\b(what('?s| is)\s+(happening|going\s+on)|live\s+status|current\s+status|where\s+am\s+i)\b", low) or any(
        w in low or w in clean_prompt for w in ("अभी क्या चल रहा", "लाइव स्टेटस", "मेरा स्टेटस", "abhi kya chal raha", "mera status", "kahan hoon")
    ):
        raw_parts = [p.strip() for p in ctx.get("raw", "").split("|") if p.strip() and not p.strip().lower().startswith("local time:")]
        snapshot = " · ".join(raw_parts) if raw_parts else f"Signed in as {role.title()}"
        if target_lang == "hi":
            return f"Aapke live **{role.title()}** dashboard ka status:\n• {snapshot}"
        return f"Here is your live **{role.title()}** workspace snapshot:\n• {snapshot}"

    return None


_PORTAL_QUERY_KEYWORDS = (
    "ampriora", "dashboard", "portal", "website", "site", "page", "sidebar",
    "nav", "navigate", "menu", "where is", "kahan", "kholein", "kaise use",
    "profile", "resume", "cv", "skill test", "badge", "certificate", "mini project",
    "sprint", "portfolio", "qr", "login", "log in", "signup", "sign up", "register",
    "otp", "password", "admin", "recruiter", "mentor", "job posting", "applicant",
    "approval", "announcement", "community", "chat", "1-on-1", "pitch", "onboarding",
    "calibration", "setup question", "opportunity", "hackathon", "account",
)


def _is_portal_query(low: str) -> bool:
    return any(k in low for k in _PORTAL_QUERY_KEYWORDS)


def _build_hindi_offline_reply(prompt: str, mode: str, ctx: dict) -> str:
    """Provide clear, natural Hinglish (Hindi words in English script) replies when Live AI is offline."""
    clean_prompt = (prompt or "").strip()
    low = clean_prompt.lower()
    candidate = "User" if ctx["candidate"] == "there" else ctx["candidate"]
    skills = _clean_skill_names(ctx["skills"])
    top_skills = ", ".join(skills[:3]) if skills else "core technical aur problem-solving skills"
    primary_skill = skills[0] if skills else "core skill"
    target_text = ctx["target"] or "aapka target role"
    role = ctx.get("role", "student")
    portal_hit = _is_portal_query(low)

    if mode == "site_guide":
        if portal_hit or role == "guest" and any(k in low for k in ("start", "shuru", "join", "how", "kaise", "what is")):
            if role == "admin":
                return (
                    "### Admin Dashboard Quick Guide (Hinglish)\n"
                    "1. **Admin Overview** mein aap Student Funnel, 4-Domain stats, aur pending Mentor/Recruiter approvals dekh sakte hain.\n"
                    "2. **Users, Mentors & Team Admins** se accounts manage karein, kisi bhi Recruiter ki complete profile dekhein, ya **+ Add Team Admin** se teammate add karein.\n"
                    "3. **Announcements** se sabhi users ko notice bhej sakte hain.\n"
                    "[[NAV:admin-dashboard|Admin Overview]] [[NAV:admin-users|Users & Admins]]"
                )
            if role == "recruiter":
                return (
                    "### Recruiter Dashboard Quick Guide (Hinglish)\n"
                    "1. **My Job Postings** se nayi job ya internship post karein.\n"
                    "2. **Applicant Pipeline** mein candidates ke verified skills aur QR portfolio check karein.\n"
                    "3. **Company Profile** mein apni complete organization details update karein.\n"
                    "[[NAV:recruiter-postings|Job Postings]] [[NAV:recruiter-profile|Company Profile]]"
                )
            if role == "mentor":
                return (
                    "### Mentor Workspace Quick Guide (Hinglish)\n"
                    "1. **Submissions to Review** mein students ke 48h Mini Projects check aur grade karein.\n"
                    "2. **1-on-1 Sessions** mein apne coaching slots manage karein.\n"
                    "3. **Student Messages** se students ke saath seedha chat karein.\n"
                    "[[NAV:mentor-reviews|Review Queue]] [[NAV:mentor-sessions|1-on-1 Sessions]]"
                )
            if role == "guest":
                return (
                    "### AMPRIORA par Shuruat Kaise Karein\n"
                    "1. **Create Account** par click karke Student, Mentor ya Recruiter account banayein.\n"
                    "2. **Log In** se apne email/password ya Google ke through seedha apne dashboard mein jaayein.\n"
                    "[[NAV:signup|Account Banayein]] [[NAV:login|Log In Karein]]"
                )
        if role == "student":
            if any(k in low for k in ("resume", "cv")):
                return (
                    "### Resume Upload aur ATS Resume Builder\n"
                    "1. Apna PDF/DOCX resume upload aur scan karne ke liye **My Profile** kholein.\n"
                    "2. ATS-friendly resume banane aur download karne ke liye **Resume Builder** use karein.\n"
                    "[[NAV:profile|My Profile Kholein]] [[NAV:resume|Resume Builder]]"
                )
            if any(k in low for k in ("test", "skill", "badge", "certificate")):
                return (
                    "### Verified Skill Badges Kaise Paayein\n"
                    "1. **Build & Prove -> Skill Tests** section kholein.\n"
                    "2. Apne target ke hisaab se test chunein aur **75%+** score laakar Verified Badge unlock karein.\n"
                    "[[NAV:assessments|Skill Tests Kholein]] [[NAV:dream-track|Career Goal]]"
                )
            if any(k in low for k in ("qr", "portfolio", "share", "link")):
                return (
                    "### Portfolio & QR Kaise Share Karein\n"
                    "1. **Connect & Share -> Portfolio & QR** kholein.\n"
                    "2. Wahan aapko apna live QR code, public profile link aur verified skills dikhenge.\n"
                    "[[NAV:portfolio|QR Portfolio Kholein]] [[NAV:profile|My Profile]]"
                )
            if any(k in low for k in ("project", "sprint", "48h")):
                return (
                    "### 48h Mini Projects Kaise Karein\n"
                    "1. **Build & Prove -> Mini Projects** mein ek real-world sprint chunein.\n"
                    "2. Project submit karein taaki mentor review aur verified proof unlock ho.\n"
                    "[[NAV:proof-sprints|Mini Projects Kholein]]"
                )
            if any(k in low for k in ("job", "internship", "hackathon", "team")):
                return (
                    "### Jobs & Hackathon Teams\n"
                    "1. **Connect & Share -> Jobs & Teams** kholein.\n"
                    "2. Apne skills se match hoti jobs apply karein ya hackathon team join karein.\n"
                    "[[NAV:opportunities|Jobs & Teams Kholein]]"
                )
            if any(k in low for k in ("community", "chat", "dm", "mentor", "session")):
                return (
                    "### Mentors, Community & Direct Chat\n"
                    "1. **Connect & Share -> Community & Chat** mein mentors aur peers se real time mein baat karein.\n"
                    "2. **+ New DM** se seedha message bhejein ya **1-on-1 session** book karein.\n"
                    "[[NAV:community|Community & Chat Kholein]]"
                )
            if any(k in low for k in ("pitch", "30s", "voice")):
                return (
                    "### 30-Second Voice Pitch\n"
                    "1. **Interview & Speaking -> Speaking & 30s Pitch** mein apna 30s intro record karein.\n"
                    "2. Record hone ke baad yeh aapke **Portfolio & QR** par play hoga.\n"
                    "[[NAV:personality|30s Pitch Record Karein]] [[NAV:portfolio|QR Portfolio]]"
                )
            if portal_hit:
                return (
                    f"### AMPRIORA Aasaan Guide ({target_text})\n"
                    "1. **Dashboard** aur **Career Goal** mein apni skill progress aur weekly plan dekhein.\n"
                    "2. **Skill Tests**, **Mini Projects** aur **Interview & Speaking** se apna real proof banayein.\n"
                    "3. Apna live **Portfolio & QR** share karein aur **Community & Chat** mein mentors se baat karein.\n"
                    "[[NAV:dashboard|Dashboard Kholein]] [[NAV:dream-track|Career Goal]] [[NAV:portfolio|QR Portfolio]]"
                )

    if mode == "interview_gd":
        return (
            f"### Group Discussion (GD) Hinglish Strategy — \"{clean_prompt}\"\n\n"
            "1. **30-Second PREP Opening:** Pehle apna **Point** rakhein -> 1 clear **Reason** dein -> 1 real **Example/Metric** batayein -> dubara **Point** summarize karein.\n"
            "2. **Do's:** Doosron ki baat dhyan se sunein, \"I agree with X and would like to add...\" jaise polite bridges use karein.\n"
            "3. **Closing:** Sabhi points ko 2 balanced takeaways mein sum up karein."
        )

    if mode == "interview_viva":
        return (
            f"### Technical Q&A / Viva Guide — \"{clean_prompt}\"\n\n"
            "1. **Core Definition (15 sec):** Pehle concept ko simple aur accurate ek line mein define karein.\n"
            "2. **How It Works & Tradeoffs:** Batayein yeh real project mein kaise kaam karta hai, aur iska alternative ya complexity kya hai.\n"
            "3. **Real Example:** Apne kisi project ka short example dein jahan aapne isse use kiya."
        )

    if mode == "speech_coach":
        return (
            f"### Speaking & 30s Pitch Hinglish Guide — \"{clean_prompt}\"\n\n"
            "1. **0–8 sec (Hook):** Apna naam aur main role focus clear bolein.\n"
            f"2. **8–20 sec (Proof):** Apne top skill (**{primary_skill}**) aur ek concrete project result batayein.\n"
            "3. **20–30 sec (Goal):** Batayein aap kis tarah ki team ya role mein value add karna chahte hain."
        )

    if mode == "sprint_review":
        return (
            f"### 48h Mini Project Review Checklist — \"{clean_prompt}\"\n\n"
            "• **Working Demo:** Clear README, screenshots/video aur live link zaroor attach karein.\n"
            "• **Clean Structure:** Edge cases handle karein aur setup commands step-by-step likhein.\n"
            "• **Measurable Impact:** Apni description mein speed, accuracy ya user flow improvement batayein."
        )

    if mode == "interview_hr" or any(k in low for k in ("interview", "intro", "weakness", "strength")):
        return (
            f"### HR aur STAR Interview Guide ({target_text})\n\n"
            "Apna answer 60–90 seconds mein 4 simple steps (STAR method) mein dein:\n"
            "1. **Situation (10 sec):** Apne project ya team ka chhota context batayein.\n"
            "2. **Task (10 sec):** Aapki exact zimmedari kya thi.\n"
            f"3. **Action (35 sec):** Aapne {primary_skill} use karke problem ko kaise solve kiya.\n"
            "4. **Result (15 sec):** Measurable result number ke saath batayein (jaise speed %, accuracy ya time saved)."
        )

    if mode == "dream_track" or any(k in low for k in ("roadmap", "career plan", "taiyari", "kaise seekh")):
        return (
            f"### 7-Day Career Roadmap — {target_text}\n\n"
            f"Profile Summary: **{candidate}** | Core Skills: {top_skills}\n\n"
            f"• **Day 1–2 (Core Skill Strong Karein):** {primary_skill} ke basics revise karein aur 2 chhote practice tasks complete karein.\n"
            f"• **Day 3 (Verified Certificate):** **Skill Tests** mein jaakar {primary_skill} ka test 75%+ se pass karein.\n"
            "• **Day 4–5 (Proof of Work):** **Mini Projects** se ek 48h challenge complete karke Profile mein add karein.\n"
            "• **Day 6–7 (Resume & Mock Interview):** **Resume Builder** update karein aur **Interview & Speaking** mein practice karein."
        )

    if mode == "resume_jd":
        return (
            f"### ATS Resume Improvement Formula (XYZ Method) — {target_text}\n\n"
            "• Format: **[Strong Action Verb] + [Aapne Kya Banaya] + [Tools Used] + [Measurable Result %]**\n"
            f"• Example: \"{primary_skill} use karke module build kiya jisse process latency [X%] kam hui.\"\n"
            "• Tip: **Resume Builder** mein **+ Inject Verified Proof** zaroor click karein."
        )

    if portal_hit and role in ("admin", "recruiter", "mentor"):
        return (
            f"### Aapke {role.title()} Sawal \"{clean_prompt}\" ka Jawab\n\n"
            "• Main aapki poori help karne ke liye ready hoon. Bataiye aapko dashboard operations, user verification, job posting ya review workflow mein kis cheez par detail chahiye."
        )

    return (
        f"### \"{clean_prompt}\" par Hinglish Help\n\n"
        f"• {candidate}, main aapke kisi bhi sawal — jaise coding, concepts, interview prep, career planning, writing ya AMPRIORA help — mein madad kar sakta hoon.\n"
        "• Abhi live AI key active nahi hai, isliye detailed dynamic explanation ke liye `backend/.env` mein Gemini ya Groq API key set karein, ya apna specific concept/example poochiye!"
    )


def _clean_skill_names(skills: list[str]) -> list[str]:
    cleaned = []
    for s in skills:
        name = s.split("(")[0].strip()
        if name:
            cleaned.append(name)
    return cleaned


def _offline_fallback(prompt: str, mode: str, errors: list[str], context: str = "", language: str = "auto") -> dict:
    clean_prompt = (prompt or "").strip()
    low = clean_prompt.lower()
    ctx = _parse_coach_context(context)
    target_lang = resolve_target_language(clean_prompt, language)
    candidate = "Student" if ctx["candidate"] == "there" else ctx["candidate"]
    skills = _clean_skill_names(ctx["skills"])
    top_skills = ", ".join(skills[:3]) if skills else "your core technical & problem-solving skills"
    primary_skill = skills[0] if skills else "your primary domain skill"
    secondary_skill = skills[1] if len(skills) > 1 else "structured execution"
    target_text = ctx["target"] or "your target role"

    # Handle greetings, casual chat, and time/date/status questions directly across ALL roles.
    general_hit = _general_conversational_reply(clean_prompt, ctx, is_site_guide=(mode == "site_guide"), target_lang=target_lang)
    if general_hit:
        return {
            "reply": general_hit,
            "provider_used": "offline-fallback",
            "model_used": "smart-local-coach-v2",
            "errors": errors,
        }

    if target_lang == "hi":
        hi_reply = _build_hindi_offline_reply(clean_prompt, mode, ctx)
        status_note = (
            "\n\n---\nMode: Smart Local AI Coach (Live Gemini/Groq ke liye backend/.env mein API key set karein.)"
            if not errors
            else f"\n\n---\nMode: Smart Local AI Coach ({errors[-1][:120]})"
        )
        return {
            "reply": hi_reply + status_note,
            "provider_used": "offline-fallback",
            "model_used": "smart-local-coach-v2-hi",
            "errors": errors,
        }

    if mode == "interview_hr":
        if any(k in low for k in ("about myself", "about yourself", "introduce yourself", "self intro", "tell me about me")):
            reply = (
                f"Ready-to-Use 60-Second 'Tell Me About Yourself' Script (for {candidate}):\n\n"
                f"1. Present (15s — Who you are now):\n"
                f"\"Hi, I'm {candidate}. I focus on building practical, measurable work across {top_skills}, and I'm currently preparing for {target_text}.\"\n\n"
                f"2. Past Proof (30s — Highlight 1 real project or win):\n"
                f"\"Most recently, I applied {primary_skill} and {secondary_skill} in a hands-on project where I solved [core problem] and improved [speed / accuracy / outcome by X%]. That experience taught me how to take ownership from idea to verified result.\"\n\n"
                f"3. Future Fit (15s — Why this role):\n"
                f"\"I'm excited about {target_text} because it lets me apply {primary_skill} immediately while growing in a high-ownership team.\"\n\n"
                "Quick Delivery Tips:\n"
                "• Keep it between 60–80 seconds (roughly 130–160 words).\n"
                "• Replace '[core problem]' and '[X%]' with one real project & number from your Profile.\n"
                "• Paste your spoken draft here anytime and click Ask AI Coach to get a STAR score!"
            )
        elif any(k in low for k in ("weakness", "improve", "flaw")):
            reply = (
                "How to Answer 'What is Your Greatest Weakness?' (Safe + Authentic Formula):\n\n"
                "1. Pick a real, non-fatal skill habit (never say 'I work too hard' or fail a core requirement).\n"
                "2. Show the concrete system you built to fix it:\n"
                f"   \"Earlier, when working on {primary_skill} tasks, I sometimes spent too long polishing edge cases before validating end-to-end. "
                "To fix that, I now break deliverables into 48-hour checkpoints with a clear test checklist first — which helped me ship faster without missing edge cases.\"\n\n"
                "Avoid:\n"
                "• Fake humble-brags ('I'm a perfectionist') or disqualifying claims ('I miss deadlines')."
            )
        elif any(k in low for k in ("strength", "good at", "best quality")):
            reply = (
                f"How to Answer 'What Are Your Key Strengths?' (for {target_text}):\n\n"
                f"1. Name 1–2 role-relevant strengths backed by proof: e.g., {top_skills}.\n"
                "2. Attach one micro-example (STAR Result):\n"
                f"   \"My core strength is structured execution in {primary_skill}. For example, on [Project Name], breaking the problem down with {secondary_skill} let me cut rework and deliver [measurable result].\""
            )
        elif any(k in low for k in ("why ", "hire you", "this company", "this role", "join")):
            reply = (
                f"How to Answer 'Why Should We Hire You / Why {target_text}?' (3-Part Pitch):\n\n"
                f"1. Skill Match: Connect your verified strengths ({top_skills}) directly to the role's day-1 tasks.\n"
                "2. Proof of Work: Mention 1 shipped project, audit, performance, or 48h Proof Sprint.\n"
                f"3. Motivation: Show you researched {target_text}'s domain focus and want long-term impact there."
            )
        elif len(clean_prompt.split()) >= 14:
            words = len(clean_prompt.split())
            has_num = any(ch.isdigit() for ch in clean_prompt)
            has_action = any(
                v in low
                for v in ("built", "designed", "led", "reduced", "improved", "created", "analyzed", "automated", "delivered", "implemented")
            )
            has_result = any(r in low for r in ("%", "result", "impact", "saved", "increased", "decreased", "outcome", "achieved"))
            score = 45 + (15 if words >= 35 else 5) + (15 if has_num else 0) + (15 if has_action else 0) + (10 if has_result else 0)
            missing = []
            if not has_action:
                missing.append("strong action verbs ('Built', 'Automated', 'Analyzed', 'Led')")
            if not has_num or not has_result:
                missing.append("a clear Result metric (%, time saved, latency, users, or revenue impact)")
            if words < 35:
                missing.append("more concrete Action detail (aim for 45–110 words)")
            reply = (
                f"Draft HR Answer Evaluation — Estimated Score: {min(96, score)}%\n\n"
                f"• Word count: {words} words ({'Good length' if 35 <= words <= 140 else 'Expand to ~50–100 words for strong STAR depth'}).\n"
                f"• Action ownership: {'Detected' if has_action else 'Needs stronger first-person action verbs'}.\n"
                f"• Quantified Result: {'Detected' if (has_num and has_result) else 'Missing — add at least 1 number or % outcome'}.\n\n"
                + (
                    "Priority Fixes:\n• Add " + "\n• Add ".join(missing)
                    if missing
                    else "Strong STAR balance! Deliver clearly at ~135 WPM."
                )
            )
        else:
            reply = (
                f"HR & STAR Interview Framework for: \"{clean_prompt}\" ({target_text})\n\n"
                "Use the 4-step STAR structure in 60–90 seconds:\n"
                f"1. Situation (10s): Briefly set the context (college project, internship, or team challenge).\n"
                f"2. Task (10s): State the exact goal or constraint you owned.\n"
                f"3. Action (35s): Explain step-by-step what YOU built/did using {primary_skill} & {secondary_skill}.\n"
                "4. Result (15s): Close with a concrete before/after metric or lesson applied.\n\n"
                "Tip: Type your draft answer above and click Ask AI Coach to get an instant score and feedback."
            )
    elif mode == "dream_track" or any(k in low for k in ("roadmap", "7-day", "7 day", "plan", "gap")):
        reply = (
            f"Focused 7-Day Career Roadmap — {target_text}\n\n"
            f"Current Profile Snapshot: {candidate} | Core Skills: {top_skills}\n\n"
            f"• Day 1–2 (Close Core Skill Gap): Focus on {primary_skill} — review core fundamentals and build 2 focused practice outputs.\n"
            f"• Day 3 (Earn Verified Credential): Open Skill Assessments → filter by your domain & level → pass the {primary_skill} test to unlock a Verified badge.\n"
            f"• Day 4–5 (Build Proof of Work): Start a matching 48h Proof Sprint and promote the finished deliverable to your Profile.\n"
            f"• Day 6 (Tailor Resume & Interview Prep): Open AI Resume Builder → click '+ Inject Verified Proof' → run 1 HR & 1 Domain Viva simulation.\n"
            "• Day 7 (Final Polish): Rehearse your 30-second pitch in Speaking Coach and verify Dream Track readiness."
        )
    elif mode == "interview_gd":
        reply = (
            f"Group Discussion Playbook — Topic: \"{clean_prompt}\"\n\n"
            "1. 20-Second Opening Hook (PREP Formula):\n"
            f"   \"This issue comes down to balancing speed/innovation with measurable accountability. From a {primary_skill} lens, the real differentiator is...\"\n\n"
            "2. Points FOR (Support):\n"
            "   • Higher efficiency, scalability, and measurable user/customer value.\n"
            "   • Creates new specialist roles when paired with upskilling.\n\n"
            "3. Points AGAINST (Balanced Trade-Offs):\n"
            "   • Implementation cost, privacy/compliance risk, and skill-transition gaps.\n\n"
            "4. Winning Moderator Move (Summary):\n"
            "   Acknowledge 1 peer point by name, combine both sides into an actionable recommendation, and close cleanly."
        )
    elif mode == "interview_viva":
        reply = (
            f"Domain Viva Examiner Breakdown — Topic: \"{clean_prompt}\"\n\n"
            f"1. Core Principle: Define \"{clean_prompt[:60]}\" in 2 crisp sentences before jumping into implementation.\n"
            f"2. Real-World Trade-Offs: Explain time vs. space / cost vs. reliability / accuracy vs. latency using {primary_skill}.\n"
            "3. Edge Cases Examiners Probe:\n"
            "   • What happens under invalid inputs, peak load, or regulatory/failure conditions?\n"
            "   • How would you verify or benchmark that your solution works?\n\n"
            "Practice Answering These 2 Follow-Ups:\n"
            f"   Q1: Why choose this approach over a simpler alternative in {target_text}?\n"
            "   Q2: What single metric proves your design improved the system?"
        )
    elif mode == "resume_jd":
        reply = (
            f"ATS Resume Bullet Upgrade (XYZ Formula) — {target_text}\n\n"
            "Rewrite Format:\n"
            "\"[Strong Action Verb] + [What You Built/Owned] + using [Tool/Method] + achieving [Measurable Outcome / %]\"\n\n"
            "Example Template (fill only with your real metrics):\n"
            f"• Engineered/Delivered [feature or analysis] using {primary_skill} & {secondary_skill}, improving [latency / accuracy / turnaround] by [X% or hours saved].\n\n"
            "Tip: Avoid generic fillers ('hardworking', 'team player') and click '+ Inject Verified Proof' in AI Resume Builder."
        )
    elif mode == "speech_coach":
        reply = (
            "Spoken Confidence & Delivery Plan:\n\n"
            "• Target Pace: 125–145 words per minute (clear, calm authority).\n"
            "• Cut Fillers: Replace 'um / like / basically' with a clean 0.5-second silent pause.\n"
            "• Structure: State your headline first, give 1 concrete example, and drop pitch slightly on the final word."
        )
    elif mode == "sprint_review":
        reply = (
            "48-Hour Proof Sprint Pre-Submission Checklist:\n\n"
            "1. Problem & Scope (30%): Is the objective stated clearly in 2–3 lines?\n"
            f"2. Working Deliverable / Proof Link (40%): Does your link show real code, analysis, financial sheet, or media utilizing {primary_skill}?\n"
            "3. Measurable Outcome & Next Step (30%): Include 1 concrete result or rubric check before submitting for Mentor review."
        )
    elif mode == "site_guide":
        is_guest = "role: guest" in (context or "").lower()
        is_mentor = "role: mentor" in (context or "").lower()
        is_recruiter = "role: recruiter" in (context or "").lower()
        is_admin = "role: admin" in (context or "").lower()
        guide_rules = [
            (("calibration", "question", "questions", "first time", "existing", "returning"),
             "### One-Time Quick Setup Questions\n"
             "1. **First-time students** who upload a resume during signup (or on first login) see the **Quick Setup Questions** once so AMPRIORA tailors their Career Goal roadmap.\n"
             "2. **Returning students** who already finished setup — even if you sign out and log back in — skip questions and enter your **Dashboard** directly with saved resume and skills intact.\n"
             "3. Updating your resume later in **My Profile** re-analyzes skills in place without sending you back to questions.\n"
             "[[NAV:dashboard|Open Dashboard]] [[NAV:profile|My Profile]]"),
            (("signup", "register", "create account", "otp", "new account"),
             "### How to Create Your AMPRIORA Account\n"
             "1. Click **Create Account** and choose **Student** or **Mentor**.\n"
             "2. Verify your Student email once using the **6-digit Email OTP** sent to your inbox.\n"
             "3. Upload your resume and answer the **one-time Quick Setup Questions** — after that, future logins go straight to your Dashboard.\n"
             "[[NAV:signup|Create Account]] [[NAV:login|Already Registered? Log In]]"),
            (("login", "log in", "sign in", "google", "password", "forgot"),
             "### How to Log In Safely\n"
             "1. Open **Log In** and select **Student** or **Mentor** — no OTP needed here for returning accounts.\n"
             "2. Sign in with **Email + Password** or **Continue with Google** to open your own isolated Dashboard directly.\n"
             "3. Forgot your password? Click **Forgot Password** to reset cleanly via Email OTP.\n"
             "[[NAV:login|Open Log In]] [[NAV:forgot-password|Reset Password]]"),
            (("pitch", "30s", "30 second", "voice", "audio", "music", "sound"),
             "### 30-Second Voice Pitch & Clean Audio Experience\n"
             "1. Open **Interview & Speaking → Speaking & 30s Pitch** to record and save your 30-second intro.\n"
             "2. On **Portfolio & QR**, **▶ Play 30s Pitch** plays your recorded voice pitch (or automatically speaks a clean intro preview built from your verified skills until you record one), and **Update Pitch** jumps straight to the recorder.\n"
             "3. *Note:* Background music has been removed across AMPRIORA for a fast, distraction-free experience.\n"
             "[[NAV:personality|Record 30s Pitch]] [[NAV:portfolio|Open Portfolio & QR]]"),
            (("resume", "cv", "upload", "ats", "pdf"),
             "### Resume Upload & ATS Resume Builder\n"
             "1. To **upload or re-scan** your PDF/DOCX resume and inspect your grouped verified skills, open **My Profile** (returning calibrated students stay right in Profile).\n"
             "2. To **build and export a tailored ATS resume** across 6 clean templates, open **Resume Builder**.\n"
             "[[NAV:profile|Open My Profile]] [[NAV:resume|Open Resume Builder]]"),
            (("qr", "portfolio", "share", "recruiter", "link"),
             "### Your Live QR Portfolio\n"
             "1. Open **Portfolio & QR** under *Connect & Share*.\n"
             "2. Every user gets a real scannable QR card and public link (`/u/your-slug`) synced live with your verified skills, projects, and 30-second pitch preview.\n"
             "[[NAV:portfolio|Open Portfolio & QR]] [[NAV:profile|Edit Profile First]]"),
            (("interview", "hr", "gd", "group discussion", "aptitude", "viva", "technical", "speaking"),
             "### Unified Interview & Speaking Hub\n"
             "1. Open **Interview & Speaking** under *Build & Prove*.\n"
             "2. Switch cleanly across 6 tabs: **Overview**, **Aptitude Test**, **Group Discussion**, **HR Practice**, **Technical Q&A**, and **Speaking & 30s Pitch**.\n"
             "[[NAV:interview|Open Interview & Speaking]] [[NAV:interview-hr|HR Practice]] [[NAV:personality|30s Pitch]]"),
            (("test", "skill", "badge", "verify", "certificate", "quiz"),
             "### Earn Verified Skill Badges\n"
             "1. Open **Skill Tests** under *Build & Prove*.\n"
             "2. Pick a skill matching your profile or **Career Goal** and score **75%+** to unlock a Verified badge on your QR Portfolio.\n"
             "[[NAV:assessments|Open Skill Tests]] [[NAV:dream-track|Check Career Goal]]"),
            (("project", "sprint", "48h", "mini project"),
             "### Build Proof with 48h Mini Projects\n"
             "1. Open **Mini Projects** under *Build & Prove* to pick a guided 48-hour challenge.\n"
             "2. Submit your live link or GitHub repo for mentor review and showcase it on **Portfolio & QR**.\n"
             "[[NAV:proof-sprints|Open Mini Projects]]"),
            (("community", "chat", "dm", "direct message", "message", "empty", "mentor", "session", "1-on-1", "help", "doubt"),
             "### Mentors, Community & Real Two-Way Chat\n"
             "1. Open **Community & Chat** (Students) or **Student Messages** (Mentors) — demo clutter has been removed, so only real posts and real conversations appear.\n"
             "2. Click **+ New DM** or **Message** on a registered student/mentor to start a real two-way chat, or book a **1-on-1 coaching session**.\n"
             "[[NAV:community|Open Community & Chat]]"),
            (("job", "internship", "opportunity", "opportunities", "hackathon", "team"),
             "### Jobs & Hackathon Teams\n"
             "1. Open **Jobs & Teams** under *Connect & Share* to browse openings matched to your skills.\n"
             "2. Join or create a team for upcoming hackathons directly inside the same view.\n"
             "[[NAV:opportunities|Open Jobs & Teams]]"),
            (("ai coach", "coach", "roadmap", "goal", "dream track", "greeting"),
             "### AI Coach & Career Goal\n"
             "1. Open **Career Goal** to pick your target company/role and inspect exact skill gaps.\n"
             "2. Click **✨ AI Coach** in the top bar anytime — just type your own career, resume, or technical question directly.\n"
             "[[NAV:dream-track|Open Career Goal]] [[NAV:ai-coach|Ask AI Coach]]"),
        ]
        matched = next((msg for keys, msg in guide_rules if any(k in low for k in keys)), "")
        portal_hit = _is_portal_query(low)
        if matched:
            reply = matched
        elif not portal_hit and not any(k in low for k in ("how to start", "get started", "what is this", "guide me", "tour", "help")):
            reply = (
                f"Here is a concise starting point for **\"{clean_prompt}\"**:\n\n"
                "• I can help any user (Guest, Student, Mentor, Recruiter, or Admin) with coding, technical concepts, career prep, writing, or AMPRIORA navigation.\n"
                "• Live Gemini/Groq AI is needed for full open-ended generation — ask about a specific portal page or configure `GEMINI_API_KEY` / `GROQ_API_KEY` in `backend/.env` for unrestricted deep answers."
            )
        elif is_guest:
            reply = (
                "### Welcome to AMPRIORA — Easy Quick Start\n"
                "1. **New here?** Click **Create Account** (Student or Mentor) and verify once with a 6-digit Email OTP.\n"
                "2. **First-time students** upload a resume and answer **Quick Setup Questions** once; returning logins skip straight to your Dashboard.\n"
                "3. **Already registered?** Click **Log In** (Email/Password or Google Sign-In).\n"
                "[[NAV:signup|Create Account]] [[NAV:login|Log In]]"
            )
        elif is_admin:
            reply = (
                "### Admin Quick Navigation\n"
                "1. **Admin Overview** shows your live Student Career Funnel, 4-Domain Pulse, Top Verified Talent, and Mentor/Recruiter approval queues.\n"
                "2. **Users, Mentors & Team Admins** lets you manage accounts or invite teammates via **+ Add Team Admin**.\n"
                "3. **Jobs & Content** and **Announcements** moderate postings and publish notices.\n"
                "[[NAV:admin-dashboard|Admin Overview]] [[NAV:admin-users|Users & Team Admins]] [[NAV:admin-announcements|Announcements]]"
            )
        elif is_recruiter:
            reply = (
                "### Recruiter Quick Navigation\n"
                "1. **My Job Postings** creates and manages your company roles labeled **Posted by Your Name (Recruiter)**.\n"
                "2. **Applicant Pipeline** shows candidates who applied along with verified skills and QR portfolios.\n"
                "3. **Talent Discovery** lets you scout verified students and message them directly.\n"
                "[[NAV:recruiter-postings|My Job Postings]] [[NAV:recruiter-applicants|Applicant Pipeline]] [[NAV:recruiter-talent|Talent Discovery]]"
            )
        elif is_mentor:
            reply = (
                "### Mentor Quick Navigation\n"
                "1. **Submissions to Review** shows student 48h Mini Projects waiting for your feedback.\n"
                "2. **1-on-1 Sessions** lets you manage upcoming coaching slots, and **Student Messages** handles clean two-way DMs with students.\n"
                "3. **My Students** tracks student readiness and verified QR portfolios.\n"
                "[[NAV:mentor-reviews|Submissions to Review]] [[NAV:mentor-sessions|1-on-1 Sessions]] [[NAV:community|Student Messages]]"
            )
        else:
            reply = (
                f"### Your Quick Guide on AMPRIORA ({target_text})\n"
                "1. **Start Here:** Review your **Dashboard** 4-Step Guide, set your **Career Goal**, or refine skills in **My Profile**.\n"
                "2. **Build & Prove:** Pass **Skill Tests**, finish **Mini Projects**, practice in **Interview & Speaking**, and polish your **Resume Builder**.\n"
                "3. **Connect & Share:** Share your live **Portfolio & QR** (with 30s pitch proof) and message real mentors in **Community & Chat**.\n"
                "[[NAV:dashboard|Open Dashboard]] [[NAV:dream-track|Career Goal]] [[NAV:portfolio|Portfolio & QR]]"
            )
    else:
        role_label = ctx.get("role", "student")
        portal_hit = _is_portal_query(low)
        if portal_hit and role_label == "admin":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Admin dashboard:\n\n"
                "• Use **Admin Overview** to review Mentor/Recruiter verifications, Funnel & Domain stats, and live system telemetry.\n"
                "• Use **Users, Mentors & Team Admins** to add teammates or manage accounts, and **Announcements** to broadcast notices."
            )
        elif portal_hit and role_label == "recruiter":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Recruiter hub:\n\n"
                "• Publish openings in **My Job Postings**, inspect applied students in **Applicant Pipeline**, or scout candidates in **Talent Discovery**."
            )
        elif portal_hit and role_label == "mentor":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Mentor workspace:\n\n"
                "• Review pending 48h Mini Projects in **Submissions to Review**, manage **1-on-1 Sessions**, or message students in **Student Messages**."
            )
        else:
            reply = (
                f"Here is a concise starting point for \"{clean_prompt}\":\n\n"
                "• Ask any coding, technical, interview, career, writing, or platform question — every user role gets direct answers without dashboard clutter.\n"
                "• Connect `GEMINI_API_KEY` or `GROQ_API_KEY` in `backend/.env` for full live open-ended answers on any topic."
            )

    status_note = (
        f"\n\n---\nMode: Smart Local Coach (No Gemini/Groq API key set in backend/.env yet — run `python setup_env.py` in backend/ to enable Live Gemini/Groq AI.)"
        if not errors
        else f"\n\n---\nMode: Smart Local Coach (Live API note: {errors[-1][:140]})"
    )

    return {
        "reply": reply + status_note,
        "provider_used": "offline-fallback",
        "model_used": "smart-local-coach-v2",
        "errors": errors,
    }


def generate_ai_response(
    prompt: str,
    mode: str = "career_coach",
    context: str = "",
    provider: str = "auto",
    user_id: Optional[int] = None,
    history: Optional[list[dict]] = None,
    language: str = "auto",
) -> dict:
    """Route an AI request through Gemini and/or Groq/Grok with clean failover."""
    req_provider = (provider or "auto").strip().lower()
    clean_mode = (mode or "career_coach").strip().lower()
    clean_lang = (language or "auto").strip().lower()
    errors: list[str] = []

    if req_provider == "gemini":
        order = ["gemini", "grok"] if settings.GROK_API_KEY else ["gemini"]
    elif req_provider in ("grok", "groq"):
        order = ["grok", "gemini"] if settings.GEMINI_API_KEY else ["grok"]
    else:
        order = []
        if settings.GEMINI_API_KEY:
            order.append("gemini")
        if settings.GROK_API_KEY:
            order.append("grok")

    result: Optional[dict] = None
    for target in order:
        try:
            if target == "gemini":
                text, model_used = call_gemini(prompt, mode=clean_mode, context=context, history=history, language=clean_lang)
                result = {
                    "reply": text,
                    "provider_used": "gemini",
                    "model_used": model_used,
                    "errors": errors,
                }
                break
            if target == "grok":
                text, flavor, model_used = call_grok(prompt, mode=clean_mode, context=context, history=history, language=clean_lang)
                result = {
                    "reply": text,
                    "provider_used": flavor,
                    "model_used": model_used,
                    "errors": errors,
                }
                break
        except Exception as exc:
            errors.append(str(exc))

    if result is None:
        result = _offline_fallback(prompt, clean_mode, errors, context=context, language=clean_lang)

    # Best-effort audit log to MySQL (non-fatal if DB isn't initialized in unit tests)
    try:
        from database import execute

        execute(
            """
            INSERT INTO ai_request_logs
                (user_id, mode, provider_requested, provider_used, model_used, prompt_preview, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                clean_mode,
                req_provider,
                result["provider_used"],
                result["model_used"],
                (prompt or "")[:480],
                "fallback" if result["provider_used"] == "offline-fallback" else "ok",
            ),
        )
    except Exception:
        pass

    return result
