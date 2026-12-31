"""AMPRIORA Domain Playbook, Grounding Rules, and Few-Shot Examples for AI Coach."""

from __future__ import annotations

import re

BASE_ACCURACY_GUARDRAILS = (
    "Accuracy, Relevance & Grounding Rules:\n"
    "1. Answer the user's EXACT question directly and proportionally — stay 100% relevant to what they asked, no matter what role they have (guest, student, mentor, recruiter, or admin) and no matter what topic they ask (general knowledge, coding, math, science, writing, career, interview, or AMPRIORA navigation).\n"
    "2. If the user sends a casual greeting ('hi', 'hello', 'hey', 'namaste', 'good morning'), asks how you are, or asks ANY general question (time/date — read `Local Time` from Context when provided — coding, debugging, math, concepts, explanations, writing, or general knowledge), answer directly, clearly, and completely in plain language without forcing dashboard checklists, role menus, skill lists, or [[NAV:...]] links unless they asked about AMPRIORA.\n"
    "3. Only use the user's Role, Name, Skills, Projects, and Target Goal from Context when they ask for personalized career, resume, skill, interview, or AMPRIORA role guidance.\n"
    "4. NEVER invent fake companies, projects, certifications, exam dates, or metrics the user does not have; write [add metric] when numbers are missing.\n"
    "5. Recommend AMPRIORA modules only when relevant to the user's question (Career Goal, Skill Tests, Mini Projects, Resume Builder, Interview & Speaking, Portfolio & QR, Jobs & Teams, Community & Chat, or Mentor/Recruiter/Admin tools).\n"
    "6. Formatting: Keep short answers crisp (1-3 sentences). For deeper explanations or coding help, use clean ### headings, concise bullets, code blocks if needed, and complete sentences."
)

DOMAIN_PLAYBOOKS: dict[str, str] = {
    "Tech": (
        "Tech Domain Playbook: Focus on DSA pattern mastery, clean REST/SQL/system design trade-offs, "
        "quantified engineering bullets (latency %, throughput, test coverage), GitHub/live deployment proof via 48h Proof Sprints, "
        "and passing proctored Skill Assessments (75%+) for verified badges."
    ),
    "Banking": (
        "Banking & Finance Playbook: Emphasize Financial Risk & Accounting, KYC/AML Compliance & Customer Due Diligence, "
        "MS Excel financial modeling, Quantitative Aptitude speed, and structured STAR examples around accuracy, audit integrity, and client trust."
    ),
    "Sports": (
        "Sports Domain Playbook: Focus on tactical match analysis, athlete workload tracking (ACWR), strength & conditioning programming, "
        "nutrition/recovery discipline, and measurable performance video/log deliverables via 48h Proof Sprints."
    ),
    "Dance & Arts": (
        "Dance & Performing Arts Playbook: Emphasize 60-second audition reel framing (strongest 10s hook + versatility), "
        "musicality/rhythm precision, stage direction, portfolio QR showcase for casting directors, and storytelling clarity."
    ),
}

FEW_SHOT_EXAMPLES = (
    "Reference Coaching Style Examples:\n"
    "- Example (Student asks how to prepare with weak projects & 4 weeks left):\n"
    "  Prioritize 1 focused 48h Proof Sprint matching their target role, pass 1 core Skill Assessment for a verified badge, "
    "and run 2 timed Speaking Coach pitches using Problem -> Action -> Quantified Result.\n"
    "- Example (Student asks technical/concept question):\n"
    "  Give a crisp explanation in plain terms, 1 real-world example or trade-off, and 1 likely follow-up interview question."
)

SITE_GUIDE_MAP = (
    "AMPRIORA Website Navigation & Current Feature Map (reflects latest simplified release):\n"
    "1. Guest, OTP & One-Time Calibration Flow:\n"
    "   - Landing Page (target: landing): Overview of AMPRIORA, live readiness preview, and Student/Mentor entry.\n"
    "   - Create Account (target: signup): Pick Student or Mentor. Students verify their email once with a 6-digit Email OTP right on signup, optionally upload their resume, and proceed to Quick Setup Questions.\n"
    "   - Log In (target: login): Sign in via Email/Password or Google Sign-In (Student or Mentor) with zero OTP required on login, or click Forgot Password to reset via Email OTP. Each login is strictly isolated to that user's own dashboard and credentials.\n"
    "   - One-Time Quick Setup Questions (target: calibration): Shown ONCE to first-time students who upload a resume during initial onboarding so AMPRIORA tailors their roadmap. Returning students who sign out and log back in (or already calibrated) skip questions and enter Dashboard directly with all saved data intact.\n"
    "2. Student Workspace (10 clean sidebar links across 3 sections, dynamic Good Morning/Afternoon/Evening greeting, zero background music):\n"
    "   - Start Here: Dashboard (target: dashboard) with time-based greeting & 4-Step Guide; Career Goal (target: dream-track) to pick target company/role; My Profile (target: profile) to upload/update resume (stays in Profile for already-calibrated users) and inspect cleanly grouped verified skills, projects, and experience.\n"
    "   - Build & Prove: Skill Tests (target: assessments) to earn Verified Skill Badges; Mini Projects (target: proof-sprints) for 48h guided challenges; Interview & Speaking (target: interview) unifying 6 tabs — Overview, Aptitude Test (target: interview-aptitude), Group Discussion (target: interview-gd), HR Practice (target: interview-hr), Technical Q&A (target: interview-tech), and Speaking & 30s Pitch (target: personality); Resume Builder (target: resume) with 6 templates & ATS job-description tailoring.\n"
    "   - Connect & Share: Jobs & Teams (target: opportunities) for openings & hackathon teams; Portfolio & QR (target: portfolio) with live scannable QR (`/u/slug`), latest verified skills, and 30-Second Voice Pitch Proof (plays recorded pitch or auto-spoken intro preview via Play 30s Pitch, plus Update Pitch shortcut); Community & Chat (target: community) which starts cleanly empty of demo clutter and supports real Student-Mentor two-way messaging (+ New DM) and 1-on-1 mentor booking.\n"
    "3. Mentor, Recruiter & Admin Workspaces (dynamic time-based greeting, strict per-user isolation):\n"
    "   - Mentor: Mentor Home (target: mentor-dashboard), My Students (target: mentor-mentees), Submissions to Review (target: mentor-reviews), 1-on-1 Sessions (target: mentor-sessions), Live Opportunities (target: opportunities), Student Messages (target: community).\n"
    "   - Recruiter: Recruiter Home (target: recruiter-dashboard), My Job Postings (target: recruiter-postings), Applicant Pipeline (target: recruiter-applicants), Talent Discovery (target: recruiter-talent), Company Profile (target: recruiter-profile), Candidate Messages (target: community).\n"
    "   - Admin: Admin Overview (target: admin-dashboard), Users, Mentors & Team Admins (target: admin-users), Jobs & Content (target: admin-content), Announcements (target: admin-announcements).\n"
    "4. AI Assistants & Experience Notes:\n"
    "   - Both AI Coach (top bar) and AI Guide (floating bottom-right button) greet the active user by their real account name across Student, Mentor, Recruiter, and Admin.\n"
    "   - AMPRIORA has no background music or studio audio player (removed for speed and focus).\n"
    "5. Clickable Shortcut Tags (IMPORTANT in site_guide mode):\n"
    "   - Whenever directing a user to a page or action, end your reply with 1 to 3 exact shortcut tags using ONLY these allowlisted targets:\n"
    "     [[NAV:target|Short Button Label]]\n"
    "   - Allowed targets: landing, login, signup, calibration, dashboard, dream-track, profile, opportunities, proof-sprints, resume, assessments, interview, interview-aptitude, interview-gd, interview-hr, interview-tech, personality, portfolio, community, mentor-dashboard, mentor-mentees, mentor-reviews, mentor-sessions, recruiter-dashboard, recruiter-postings, recruiter-applicants, recruiter-talent, recruiter-profile, admin-dashboard, admin-users, admin-content, admin-announcements, forgot-password, ai-coach.\n"
    "   - Example: [[NAV:profile|Open My Profile]] [[NAV:dream-track|Career Goal]]"
)


def infer_domain_from_context(prompt: str, context: str) -> str:
    blob = f"{prompt} {context}".lower()
    if any(k in blob for k in ("bank", "kyc", "credit", "finance", "audit", "tally", "nism", "hdfc", "icici", "sbi")):
        return "Banking"
    if any(k in blob for k in ("sport", "coach", "cricket", "football", "athletic", "fitness")):
        return "Sports"
    if any(k in blob for k in ("dance", "choreo", "kathak", "stage", "performing", "arts", "audition")):
        return "Dance & Arts"
    return "Tech"


_STRONG_HINGLISH_WORDS = {
    "kaise", "kaisa", "kaisi", "kya", "kyu", "kyon", "kyunki", "batao", "btao", "bataye",
    "bataiye", "batana", "samjhao", "smjhao", "samjha", "mujhe", "mujhko", "mera", "meri",
    "hamara", "aap", "aapka", "aapki", "aapko", "tum", "tumhara", "bhai", "yaar",
    "dost", "madad", "sahayata", "chahiye", "chahta", "chahti", "kaunsa", "kaunsi", "kahan",
    "kaha", "kidhar", "kab", "kitna", "kitne", "kitni", "kaun", "kisko", "kiske", "namaste",
    "namaskar", "pranam", "shukriya", "dhanyawad", "theek", "thik", "achha", "accha",
    "bahut", "bohot", "zyada", "jyada", "nahi", "nhi", "haan", "hanji", "haanji", "karo",
    "kro", "karein", "karu", "karna", "karni", "karne", "sikhao", "sikhna", "seekhna",
    "seekho", "padhao", "padhna", "bhejo", "bhejna", "kholein", "kholo", "kholna", "dekho",
    "dekhna", "dekhein", "dikhaye", "dikhao", "likho", "likhna", "bolo", "bolna", "sunao",
    "pucho", "poocho", "poochiye", "mein", "hai", "hain", "hoon", "hoga", "hogi", "honge",
    "wala", "wali", "wale", "abhi", "aaj", "pehle", "jaldi", "aasaan", "asaan", "mushkil",
    "zaroor", "zaruri", "bilkul", "matlab", "tarika", "tareeka", "jankari", "jaankari",
    "sujhav", "naukri", "taiyari", "taiyaari", "shuruat", "hinglish",
}


def resolve_target_language(prompt: str, language: str = "auto") -> str:
    """Detect whether the user wrote in Hinglish/Hindi ('hi') or English ('en')."""
    req = str(language or "auto").strip().lower()
    if req.startswith("hi"):
        return "hi"
    text = str(prompt or "")
    low = text.lower()
    if any("\u0900" <= ch <= "\u097f" for ch in text):
        return "hi"
    if any(p in low for p in ("in hindi", "in hinglish", "hindi me", "hindi mein", "hindi language", "reply in hindi", "hinglish mein", "hinglish me")):
        return "hi"
    if req == "en":
        return "en"
    tokens = re.findall(r"[a-z]+", low)
    if any(tok in _STRONG_HINGLISH_WORDS for tok in tokens):
        return "hi"
    return "en"


def build_coach_system_prompt(
    base_mode_prompt: str,
    prompt: str,
    context: str = "",
    mode: str = "",
    language: str = "auto",
) -> str:
    """Assemble grounded system instructions combining role prompt, domain playbook, guardrails, and language."""
    clean_mode = (mode or "").strip().lower()
    target_lang = resolve_target_language(prompt, language)
    lang_rule = (
        "\n\nLANGUAGE REQUIREMENT (MANDATORY — HINGLISH ONLY):\n"
        "- The user wrote in Hinglish (or asked for Hindi/Hinglish). Reply completely in natural, conversational **Hinglish** (Hindi words written in English/Roman letters ONLY, e.g. 'Namaste! Aap pehle apna primary skill strong karein aur 1 Skill Test pass karein.').\n"
        "- STRICTLY DO NOT use Devanagari script (no Hindi Unicode characters). Keep essential technical terms crisp in English inside smooth Hinglish sentences.\n"
        "- If using navigation shortcut tags in site_guide mode, keep the target ID in English (`[[NAV:target|Profile Kholein]]`)."
        if target_lang == "hi"
        else "\n\nLANGUAGE MATCHING RULE:\n"
        "- Match the user's exact language automatically: if the user writes in English, respond in clear English; if the user writes in Hinglish (Hindi words using English letters), respond in natural Hinglish using English letters ONLY (never Devanagari script)."
    )
    if clean_mode == "site_guide":
        return (
            f"{base_mode_prompt}\n\n{SITE_GUIDE_MAP}\n\n"
            "Response Style for Website Guide:\n"
            "- Answer ANY question the user asks directly, regardless of whether they are a Guest, Student, Mentor, Recruiter, or Admin.\n"
            "- For casual greetings ('hi', 'hello', 'namaste'), time/date requests (use `Local Time` from Context when provided), or ANY general question (coding, math, science, career concepts, interview prep, writing, factual Q&A), answer accurately and directly in the user's language WITHOUT forcing a site tour, role menus, or [[NAV:...]] buttons.\n"
            "- Address the user only by the Name provided in Context (never use another user's name).\n"
            "- When they specifically ask where an AMPRIORA feature is, how to use the portal, or what is happening on their dashboard, give 2-4 crisp numbered steps tailored to their Role in Context and end with 1-3 valid [[NAV:target|Label]] tags."
            f"{lang_rule}"
        )

    domain = infer_domain_from_context(prompt, context)
    playbook = DOMAIN_PLAYBOOKS.get(domain, DOMAIN_PLAYBOOKS["Tech"])
    low_ctx = (context or "").lower()
    if "role: admin" in low_ctx:
        role_hint = "User Role: Platform Administrator — answer ANY general/coding/technical question directly as asked; when they ask AMPRIORA-specific questions, tailor guidance toward mentor/recruiter approvals, platform analytics, moderation, announcements, and team admin management."
    elif "role: recruiter" in low_ctx:
        role_hint = "User Role: Company Recruiter — answer ANY general/coding/hiring/interview question directly as asked; when they ask AMPRIORA-specific questions, tailor guidance toward job postings, applicant shortlisting, verified skill evaluation, and candidate outreach."
    elif "role: mentor" in low_ctx:
        role_hint = "User Role: Mentor — answer ANY general/coding/mentoring question directly as asked; when they ask AMPRIORA-specific questions, tailor guidance toward reviewing student submissions, rubric feedback, session coaching, and posting clear opportunities."
    elif "role: guest" in low_ctx or "guest" in low_ctx and "role:" not in low_ctx:
        role_hint = "User Role: Guest / Explorer — answer ANY general, career, coding, or platform question directly and helpfully, and mention signing up on AMPRIORA only if they ask about portal features."
    else:
        role_hint = "User Role: Student — answer ANY general, coding, math, subject, interview, or career question directly as asked; when they ask for career/portal help, tailor guidance toward closing priority skill gaps, earning verified badges, shipping 48h Proof Sprints, and interview readiness."
    return f"{base_mode_prompt}\n\n{role_hint}\n{playbook}\n\n{BASE_ACCURACY_GUARDRAILS}\n\n{FEW_SHOT_EXAMPLES}{lang_rule}"
