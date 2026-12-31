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
    )
    is_greeting = (
        stripped in {
            "hi", "hii", "hiii", "hello", "hey", "heyy", "hiya", "yo", "namaste",
            "good morning", "good afternoon", "good evening", "gm", "ge",
            "how are you", "how r u", "whats up", "what's up", "sup",
        }
        or any(stripped == g or stripped.startswith(g + " ") for g in hindi_greetings)
        or bool(re.match(r"^(hi+|hello+|hey+|namaste)(\s+(there|ai|coach|guide|ampriora|bro|mate))?$", stripped))
    )
    if is_greeting:
        if target_lang == "hi":
            if is_site_guide:
                return f"नमस्ते{hi_name}! मैं बिल्कुल ठीक हूँ — आप AMPRIORA पर क्या जानना या खोजना चाहते हैं? पूछिए, मैं आपकी तुरंत मदद करूँगा।"
            return f"नमस्ते{hi_name}! आज मैं आपकी क्या सहायता कर सकता हूँ? आप करियर रोडमैप, रिज़्यूमे, इंटरव्यू तैयारी या किसी भी विषय पर प्रश्न पूछ सकते हैं।"
        if is_site_guide:
            return f"Hi{hi_name}! I'm doing great — ask me anything or tell me what you'd like to find on AMPRIORA."
        return f"Hi{hi_name}! How can I help you today? Feel free to ask any general, technical, career, or platform question."

    if (
        (re.match(r"^(thanks|thank you|thx|ty|ok|okay|cool|nice|great|bye|goodbye)(\s+.*)?$", stripped) and len(stripped.split()) <= 4)
        or any(w in stripped for w in ("धन्यवाद", "शुक्रिया", "ठीक है", "अच्छा"))
    ):
        if target_lang == "hi":
            return f"आपका स्वागत है{hi_name}! जब भी आपको सहायता चाहिए हो, बेझिझक पूछें।"
        return f"You're welcome{hi_name}! Let me know anytime if you need help with something else."

    if re.search(r"\b(what('?s| is)?\s+(the\s+)?(current\s+)?time|time\s+now|current\s+time|tell\s+me\s+the\s+time|today'?s?\s+date|what\s+(day|date)\s+is\s+(it|today))\b", low) or any(
        w in clean_prompt for w in ("समय", "टाइम", "कितने बजे", "तारीख", "आज कौन सा दिन")
    ):
        now_val = ctx.get("local_time") or datetime.now().strftime("%A, %d %b %Y, %I:%M %p")
        if target_lang == "hi":
            return f"अभी समय है: **{now_val}**।"
        if ctx.get("local_time"):
            return f"Right now your local time is **{ctx['local_time']}**."
        return f"Current server time is **{now_val}**."

    if re.search(r"\b(what('?s| is)\s+(happening|going\s+on)|live\s+status|current\s+status|where\s+am\s+i)\b", low) or any(
        w in clean_prompt for w in ("अभी क्या चल रहा", "लाइव स्टेटस", "मेरा स्टेटस", "मैं कहाँ हूँ")
    ):
        raw_parts = [p.strip() for p in ctx.get("raw", "").split("|") if p.strip() and not p.strip().lower().startswith("local time:")]
        snapshot = " · ".join(raw_parts) if raw_parts else f"Signed in as {role.title()}"
        if target_lang == "hi":
            return f"आपका लाइव **{role.title()}** डैशबोर्ड विवरण:\n• {snapshot}"
        return f"Here is your live **{role.title()}** workspace snapshot:\n• {snapshot}"

    return None


def _build_hindi_offline_reply(prompt: str, mode: str, ctx: dict) -> str:
    """Provide rich, natural Devanagari Hindi responses when Live API keys are offline or unavailable."""
    clean_prompt = (prompt or "").strip()
    low = clean_prompt.lower()
    candidate = "विद्यार्थी" if ctx["candidate"] == "there" else ctx["candidate"]
    skills = _clean_skill_names(ctx["skills"])
    top_skills = ", ".join(skills[:3]) if skills else "आपकी मुख्य तकनीकी एवं समस्या-समाधान क्षमताएँ"
    primary_skill = skills[0] if skills else "आपका मुख्य कौशल"
    target_text = ctx["target"] or "आपका लक्ष्य रोल"
    role = ctx.get("role", "student")

    if mode == "site_guide":
        if role == "admin":
            return (
                "### एडमिन डैशबोर्ड त्वरित मार्गदर्शिका\n"
                "1. **Admin Overview** में आप छात्र प्रगति फ़नल, 4-डोमेन आँकड़े, और पेंडिंग Mentor/Recruiter स्वीकृतियाँ देख सकते हैं।\n"
                "2. **Users, Mentors & Team Admins** से खाते प्रबंधित करें और **+ Add Team Admin** से टीम के सदस्य जोड़ें।\n"
                "3. **Announcements** से सभी उपयोगकर्ताओं को सूचना प्रसारित करें।\n"
                "[[NAV:admin-dashboard|एडमिन ओवरव्यू]] [[NAV:admin-users|यूज़र और एडमिन]]"
            )
        if role == "recruiter":
            return (
                "### रिक्रूटर डैशबोर्ड मार्गदर्शिका\n"
                "1. **My Job Postings** से नई नौकरी या इंटर्नशिप प्रकाशित करें।\n"
                "2. **Applicant Pipeline** में आवेदकों के सत्यापित कौशल और QR पोर्टफ़ोलियो देखें।\n"
                "3. **Company Profile** में अपनी कंपनी की संपूर्ण प्रोफ़ाइल अपडेट करें।\n"
                "[[NAV:recruiter-postings|मेरी जॉब पोस्टिंग]] [[NAV:recruiter-profile|कंपनी प्रोफ़ाइल]]"
            )
        if role == "mentor":
            return (
                "### मेंटर वर्कस्पेस मार्गदर्शिका\n"
                "1. **Submissions to Review** में छात्रों के 48h मिनी प्रोजेक्ट जाँचें।\n"
                "2. **1-on-1 Sessions** में आगामी मेंटरिंग स्लॉट प्रबंधित करें।\n"
                "3. **Student Messages** से छात्रों से सीधे संवाद करें।\n"
                "[[NAV:mentor-reviews|समीक्षा कतार]] [[NAV:mentor-sessions|1-on-1 सत्र]]"
            )
        if role == "guest":
            return (
                "### AMPRIORA पर शुरुआत कैसे करें\n"
                "1. **Create Account** पर क्लिक करके Student, Mentor या Recruiter के रूप में पंजीकरण करें।\n"
                "2. **Log In** से अपने ईमेल/पासवर्ड या Google के ज़रिए सीधे अपने डैशबोर्ड में प्रवेश करें।\n"
                "[[NAV:signup|नया खाता बनाएँ]] [[NAV:login|लॉग इन करें]]"
            )
        if any(k in low or k in clean_prompt for k in ("resume", "रिज़्यूमे", "बायोडाटा")):
            return (
                "### रिज़्यूमे अपलोड एवं ATS रिज़्यूमे बिल्डर\n"
                "1. अपनी PDF/DOCX रिज़्यूमे अपलोड व विश्लेषण करने के लिए **My Profile** खोलें।\n"
                "2. ATS-अनुकूल रिज़्यूमे तैयार करने और डाउनलोड करने के लिए **Resume Builder** का उपयोग करें।\n"
                "[[NAV:profile|मेरी प्रोफ़ाइल]] [[NAV:resume|रिज़्यूमे बिल्डर]]"
            )
        if any(k in low or k in clean_prompt for k in ("test", "skill", "टेस्ट", "परीक्षा", "स्किल")):
            return (
                "### सत्यापित स्किल बैज कैसे प्राप्त करें\n"
                "1. **Build & Prove → Skill Tests** खोलें।\n"
                "2. अपने लक्ष्य के अनुसार विषय चुनें और **75%+** अंक लाकर सत्यापित बैज अर्जित करें।\n"
                "[[NAV:assessments|स्किल टेस्ट खोलें]] [[NAV:dream-track|करियर लक्ष्य]]"
            )
        return (
            f"### AMPRIORA त्वरित मार्गदर्शन ({target_text})\n"
            "1. **Dashboard** और **Career Goal** में अपनी कौशल प्रगति और साप्ताहिक लक्ष्य देखें।\n"
            "2. **Skill Tests**, **Mini Projects** और **Interview & Speaking** से वास्तविक प्रमाण तैयार करें।\n"
            "3. अपना लाइव **Portfolio & QR** साझा करें और **Community & Chat** में मेंटर्स से जुड़ें।\n"
            "[[NAV:dashboard|डैशबोर्ड खोलें]] [[NAV:dream-track|करियर लक्ष्य]] [[NAV:portfolio|QR पोर्टफ़ोलियो]]"
        )

    if mode == "interview_hr" or any(k in clean_prompt for k in ("इंटरव्यू", "परिचय", "कमज़ोरी", "ताकत", "सवाल")):
        return (
            f"### HR और STAR इंटरव्यू मार्गदर्शन ({target_text})\n\n"
            "अपने उत्तर को 60–90 सेकंड में 4 चरणों (STAR विधि) में प्रस्तुत करें:\n"
            "1. **परिस्थिति (Situation - 10 सेकंड):** अपने प्रोजेक्ट या कार्य का संदर्भ स्पष्ट बताएँ।\n"
            "2. **कार्य (Task - 10 सेकंड):** आपकी मुख्य ज़िम्मेदारी क्या थी।\n"
            f"3. **कार्रवाई (Action - 35 सेकंड):** आपने {primary_skill} का उपयोग करके समस्या को कैसे हल किया।\n"
            "4. **परिणाम (Result - 15 सेकंड):** आँकड़ों के साथ अंतिम परिणाम बताएँ (जैसे समय में बचत या सटीकता में सुधार)।"
        )

    if mode == "dream_track" or any(k in low or k in clean_prompt for k in ("roadmap", "रोडमैप", "तैयारी", "प्लान", "कैसे सीख")):
        return (
            f"### 7-दिवसीय करियर रोडमैप — {target_text}\n\n"
            f"प्रोफ़ाइल सारांश: **{candidate}** | मुख्य कौशल: {top_skills}\n\n"
            f"• **दिन 1–2 (मुख्य कौशल मज़बूत करें):** {primary_skill} की मूल अवधारणाएँ दोहराएँ और 2 छोटे अभ्यास पूरे करें।\n"
            f"• **दिन 3 (सत्यापित प्रमाणपत्र):** **Skill Tests** में जाकर {primary_skill} की परीक्षा 75%+ से पास करें।\n"
            "• **दिन 4–5 (प्रूफ़ ऑफ़ वर्क):** **Mini Projects** से 48 घंटे का एक प्रोजेक्ट पूरा करके प्रोफ़ाइल में जोड़ें।\n"
            "• **दिन 6–7 (रिज़्यूमे और मॉक इंटरव्यू):** **Resume Builder** अपडेट करें और **Interview & Speaking** में अभ्यास करें।"
        )

    if mode == "resume_jd":
        return (
            f"### ATS रिज़्यूमे सुधार सूत्र (XYZ फ़ॉर्मूला) — {target_text}\n\n"
            "• संरचना: **[प्रभावशाली क्रिया (Action Verb)] + [आपने क्या बनाया] + [उपयोग किए गए टूल] + [मापने योग्य परिणाम %]**\n"
            f"• उदाहरण: \"{primary_skill} का उपयोग करके मॉड्यूल तैयार किया जिससे प्रक्रिया की गति [X%] बेहतर हुई।\"\n"
            "• सुझाव: **Resume Builder** में **+ Inject Verified Proof** का उपयोग अवश्य करें।"
        )

    if role in ("admin", "recruiter", "mentor"):
        return (
            f"### आपके प्रश्न \"{clean_prompt}\" का उत्तर\n\n"
            "• मैं आपकी पूरी सहायता के लिए तैयार हूँ। कृपया स्पष्ट पूछें कि आप डैशबोर्ड संचालन, उपयोगकर्ता प्रबंधन, जॉब पोस्टिंग या समीक्षा प्रक्रिया में से किस विषय पर मार्गदर्शन चाहते हैं।"
        )

    return (
        f"### \"{clean_prompt}\" पर आपका मार्गदर्शन\n\n"
        f"• {candidate}, आपके लक्ष्य (**{target_text}**) और कौशल ({top_skills}) के अनुसार आप इसे छोटे चरणों में लागू कर सकते हैं।\n"
        "• यदि आप किसी विशेष विषय, कोडिंग प्रश्न, रिज़्यूमे बुलेट या इंटरव्यू उत्तर का उदाहरण चाहते हैं, तो कृपया विस्तार से लिखें — मैं पूरा उत्तर हिंदी में दूँगा।"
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
            "\n\n---\nमोड: स्मार्ट स्थानीय AI कोच (लाइव Gemini/Groq के लिए backend/.env में API कुंजी सेट करें।)"
            if not errors
            else f"\n\n---\nमोड: स्मार्ट स्थानीय AI कोच ({errors[-1][:120]})"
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
        if matched:
            reply = matched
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
        if role_label == "admin":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Admin dashboard:\n\n"
                "• Use **Admin Overview** to review Mentor/Recruiter verifications, Funnel & Domain stats, and live system telemetry.\n"
                "• Use **Users, Mentors & Team Admins** to add teammates or manage accounts, and **Announcements** to broadcast notices."
            )
        elif role_label == "recruiter":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Recruiter hub:\n\n"
                "• Publish openings in **My Job Postings**, inspect applied students in **Applicant Pipeline**, or scout candidates in **Talent Discovery**."
            )
        elif role_label == "mentor":
            reply = (
                f"Here is how I can help with \"{clean_prompt}\" on your Mentor workspace:\n\n"
                "• Review pending 48h Mini Projects in **Submissions to Review**, manage **1-on-1 Sessions**, or message students in **Student Messages**."
            )
        else:
            reply = (
                f"Here is a concise starting point for \"{clean_prompt}\":\n\n"
                f"• If this is a technical or career topic, ask a specific follow-up (e.g., an example, comparison, or step-by-step plan) and I'll break it down.\n"
                f"• Related AMPRIORA tools for {target_text}: **Skill Tests**, **Mini Projects**, and **Interview & Speaking**."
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
