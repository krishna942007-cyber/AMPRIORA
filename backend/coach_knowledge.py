"""AMPRIORA Domain Playbook, Grounding Rules, and Few-Shot Examples for AI Coach."""

from __future__ import annotations

BASE_ACCURACY_GUARDRAILS = (
    "Accuracy & Grounding Rules:\n"
    "1. Ground advice directly in the user's Role, Verified/Unverified Skills, Projects, Calibration Answers, and Target Goal provided in Context.\n"
    "2. NEVER invent fake companies, projects, certifications, exam dates, or metrics the student does not have; write [add metric] when numbers are missing.\n"
    "3. If asked about live 2026+ hiring openings, exam dates, or company deadlines, remind them to verify current dates in AMPRIORA's Opportunities tab instead of guessing.\n"
    "4. Recommend concrete AMPRIORA modules only by exact name when relevant: Career Goal & Roadmap (Dream Track), Skill Assessments, 48h Proof Sprints, AI Resume Studio, Interview Suite (HR / GD / Technical Q&A / Aptitude), Speaking Coach, Digital Portfolio & QR, and Opportunities.\n"
    "5. Be concise, well-organized, practical, and encouraging — avoid fluff.\n"
    "6. Formatting: Use short ### section headings, clean bullet or numbered lists, bold key terms, and fenced code blocks where helpful. Keep any table compact (2-3 short columns, plain text without <br> tags) and always finish your final sentence completely."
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
    "AMPRIORA Website Navigation & Feature Map (for guiding any user effortlessly):\n"
    "1. Guest / Account Flows:\n"
    "   - Landing Page (target: landing): Overview of AMPRIORA, live career simulation, and Student/Mentor entry.\n"
    "   - Create Account (target: signup): Choose Student or Mentor, verify Student email with 6-digit OTP, then optionally upload a resume + complete Quick Setup Questions.\n"
    "   - Log In (target: login): Sign in via Email/Password or Google Sign-In (supports both Student and Mentor), or use Forgot Password.\n"
    "   - Quick Setup Questions (target: calibration): Short questions on goal, weekly study hours, and blocker to tune the roadmap.\n"
    "2. Student Workspace (10 clean sidebar items across 3 sections):\n"
    "   - Start Here: Home Dashboard (target: dashboard) with 4-Step Guide & Readiness score; Career Roadmap (target: dream-track) to choose a target company/role; My Profile (target: profile) to upload/re-analyze resume, view grouped verified skills, projects, and experience.\n"
    "   - Build & Prove: Opportunities (target: opportunities) for openings & hackathon teams; Mini Projects / 48h Proof Sprints (target: proof-sprints); Resume Builder (target: resume) with 6 templates & JD tailoring; Skill Tests (target: assessments) to earn Verified Skill Badges; Interview & Speaking (target: interview) with tabs for Aptitude (target: interview-aptitude), Group Discussion (target: interview-gd), HR Practice (target: interview-hr), Technical Q&A (target: interview-tech), and Speaking & 30s Pitch (target: personality).\n"
    "   - Connect & Share: QR Portfolio (target: portfolio) for a live scannable QR card & public link; Mentors & Community (target: community) to book 1-on-1 mentor sessions and message mentors.\n"
    "3. Mentor Workspace:\n"
    "   - Mentor Home (target: mentor-dashboard), Student Directory (target: mentor-mentees), Review Queue (target: mentor-reviews), 1-on-1 Sessions (target: mentor-sessions), Messages (target: community).\n"
    "4. Clickable Shortcut Tags (IMPORTANT in site_guide mode):\n"
    "   - Whenever your answer directs the user to a page or action, include 1 to 3 exact shortcut tags at the end of your reply using ONLY these allowlisted targets:\n"
    "     [[NAV:target|Short Button Label]]\n"
    "   - Allowed targets: landing, login, signup, calibration, dashboard, dream-track, profile, opportunities, proof-sprints, resume, assessments, interview, interview-aptitude, interview-gd, interview-hr, interview-tech, personality, portfolio, community, mentor-dashboard, mentor-mentees, mentor-reviews, mentor-sessions, forgot-password, ai-coach.\n"
    "   - Example: [[NAV:profile|Open My Profile]] [[NAV:dream-track|Set Career Goal]]"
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


def build_coach_system_prompt(base_mode_prompt: str, prompt: str, context: str = "", mode: str = "") -> str:
    """Assemble grounded system instructions combining role prompt, domain playbook, and guardrails."""
    clean_mode = (mode or "").strip().lower()
    if clean_mode == "site_guide":
        return (
            f"{base_mode_prompt}\n\n{SITE_GUIDE_MAP}\n\n"
            "Response Style for Website Guide:\n"
            "- Speak in warm, plain, jargon-free English so even a first-time visitor understands in seconds.\n"
            "- Give 2-4 crisp numbered steps showing exactly what to click.\n"
            "- If the user asks a general career or technical question instead of navigation, still answer it concisely and tie it to the best AMPRIORA section.\n"
            "- Always end with 1-3 valid [[NAV:target|Label]] tags matching your steps."
        )

    domain = infer_domain_from_context(prompt, context)
    playbook = DOMAIN_PLAYBOOKS.get(domain, DOMAIN_PLAYBOOKS["Tech"])
    is_mentor = "role: mentor" in (context or "").lower()
    role_hint = (
        "User Role: Mentor — tailor guidance toward reviewing student submissions, rubric feedback, session coaching, and posting clear opportunities."
        if is_mentor
        else "User Role: Student — tailor guidance toward closing priority skill gaps, earning verified badges, shipping 48h Proof Sprints, and interview readiness."
    )
    return f"{base_mode_prompt}\n\n{role_hint}\n{playbook}\n\n{BASE_ACCURACY_GUARDRAILS}\n\n{FEW_SHOT_EXAMPLES}"
