"""Stage 1-4 AI Resume Builder & Training Engine for AMPRIORA.

Stage 1: General Multi-Domain System Instruction + Strict JSON Schema + Zero-Fabrication guardrails.
Stage 2: Curated 20-Exemplar Domain Resume Corpus + Hybrid Vector Cosine Retrieval + Semantic JD Matcher.
Stage 3: Feedback Recording (Accept/Edit/Dismiss + Mentor Rating) + DPDP PII-Redacted SFT JSONL Dataset Export.
Stage 4: ATS Readability & Cliche Analyzer + Tailored Cover Note / Recruiter DM Generator.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from typing import Any, Optional

import requests

from ai_guardrails import redact_pii_from_profile, redact_pii_text
from config import settings

# ---------------------------------------------------------------------------
# Stage 1: General System Instruction (Universal Rules Across All 4 Sectors)
# ---------------------------------------------------------------------------
GENERAL_RESUME_SYSTEM_INSTRUCTION = """You are AMPRIORA Resume Architect, an ATS-precision multi-domain resume strategist covering Tech, Banking & Finance, Sports & Athletics, and Dance & Performing Arts.

CORE RULES (STRICT):
1. ZERO FABRICATION: Never invent employers, job titles, degrees, certifications, tools, or fake metrics not present in the student's profile. If a bullet lacks numbers, improve its action verb and structure and append [add metric] where the student should fill in their real figure.
2. XYZ / STAR BULLET FORMULA: Rewrite bullets as "Action Verb + Specific Task/Scope + Measurable Outcome or Evidence" in 12 to 28 words. Avoid weak openers ("worked on", "helped with", "responsible for", "did").
3. NO CLICHES: Remove empty buzzwords ("hardworking", "team player", "go-getter", "synergy", "detail-oriented", "fast learner").
4. DOMAIN ADAPTATION:
   - Tech: highlight architecture, latency, throughput, test coverage, CI/CD, API scale, and stack clarity.
   - Banking & Finance: highlight financial modeling accuracy, KYC/AML compliance, risk reduction, audit readiness, and portfolio/transaction volume.
   - Sports & Athletics: highlight performance PRs, tournament finishes, win/loss splits, workload management, injury prevention, and coaching ratios.
   - Dance & Performing Arts: highlight productions/repertoire, solo/ensemble leadership, stagecraft, choreography counts, audience reach, and festival/juried selections.
5. OUTPUT FORMAT: Return ONLY a valid JSON object matching this exact schema (no markdown fences, no commentary outside JSON):
{
  "sector_detected": "Tech | Banking | Sports | Dance & Arts | General",
  "headline": "concise tailored headline (<= 110 chars)",
  "summary": "2-3 sentence grounded executive summary tailored to the target JD",
  "bullet_rewrites": [
    {
      "source_type": "experience | project | achievement",
      "source_index": 0,
      "bullet_index": 0,
      "original": "exact original line",
      "improved": "rewritten XYZ-style line without fabricated numbers",
      "rationale": "short 1-line explanation of ATS/impact improvement"
    }
  ],
  "missing_keywords": ["up to 8 high-priority missing concepts from JD"],
  "ats_warnings": ["up to 4 concise ATS/formatting warnings"]
}"""


# ---------------------------------------------------------------------------
# Stage 2 & 4: Curated 20-Exemplar Multi-Domain Gold Corpus (RAG Bank)
# ---------------------------------------------------------------------------
RESUME_CORPUS: list[dict[str, Any]] = [
    {
        "id": "tech-backend-scale",
        "sector": "Tech",
        "tags": ["backend", "api", "microservices", "python", "java", "distributed", "redis", "sql", "docker", "cloud"],
        "rubric_focus": "Throughput, p95 latency, fault tolerance, caching, schema design",
        "weak_example": "Worked on backend APIs and database queries for the user app.",
        "strong_example": "Engineered idempotent REST APIs in Python/FastAPI with Redis read-through caching, cutting p95 query latency by 42% across 5k daily requests.",
        "power_verbs": ["Architected", "Engineered", "Optimized", "Automated", "Instrumented", "Scaled"],
    },
    {
        "id": "tech-frontend-ui",
        "sector": "Tech",
        "tags": ["frontend", "react", "javascript", "typescript", "ui", "ux", "accessibility", "web", "performance"],
        "rubric_focus": "Core Web Vitals, reusable component architecture, accessibility, bundle size",
        "weak_example": "Helped build frontend screens using React and CSS.",
        "strong_example": "Built 18 accessible React components with lazy code-splitting, reducing initial bundle size by 34% and raising Lighthouse score to 96.",
        "power_verbs": ["Developed", "Streamlined", "Refactored", "Delivered", "Accelerated", "Standardized"],
    },
    {
        "id": "tech-ai-data",
        "sector": "Tech",
        "tags": ["ai", "ml", "machine learning", "data", "analytics", "llm", "nlp", "pandas", "etl", "model"],
        "rubric_focus": "Evaluation metrics (F1/AUC/latency), pipeline reliability, cost per inference",
        "weak_example": "Trained an ML model on customer dataset using Python.",
        "strong_example": "Trained and evaluated a hybrid ranking pipeline in scikit-learn and Python, lifting precision@5 by 14% while trimming batch ETL runtime from 40m to 9m.",
        "power_verbs": ["Modeled", "Evaluated", "Curated", "Deployed", "Benchmarked", "Quantified"],
    },
    {
        "id": "tech-cloud-sre",
        "sector": "Tech",
        "tags": ["kubernetes", "k8s", "docker", "terraform", "aws", "gcp", "sre", "devops", "ci/cd", "observability"],
        "rubric_focus": "Deployment reliability, MTTR, zero-downtime rollouts, IaC repeatability",
        "weak_example": "Managed Docker containers and cloud servers for staging environment.",
        "strong_example": "Automated blue-green Kubernetes deployments with GitHub Actions and Prometheus alerts, cutting release rollback time from 25m to 90s.",
        "power_verbs": ["Automated", "Provisioned", "Hardened", "Orchestrated", "Stabilized", "Monitored"],
    },
    {
        "id": "tech-security-iam",
        "sector": "Tech",
        "tags": ["security", "iam", "oauth", "jwt", "rbac", "encryption", "owasp", "audit", "vulnerability"],
        "rubric_focus": "Least-privilege RBAC, token hygiene, vulnerability remediation SLA",
        "weak_example": "Helped add login authentication and role checks to portal.",
        "strong_example": "Implemented PBKDF2 password hashing, JWT session revocation, and strict RBAC guards across 14 endpoints, closing 6 OWASP findings prior to audit.",
        "power_verbs": ["Hardened", "Enforced", "Audited", "Eliminated", "Secured", "Validated"],
    },
    {
        "id": "tech-mobile-app",
        "sector": "Tech",
        "tags": ["android", "kotlin", "flutter", "react native", "ios", "mobile", "offline", "sqlite"],
        "rubric_focus": "Crash-free rate, offline sync, cold-start latency, Play Store releases",
        "weak_example": "Made Android screens and connected them to backend API.",
        "strong_example": "Developed an offline-first Kotlin Compose workflow with Room caching, sustaining a 99.6% crash-free session rate across 3,200 beta users.",
        "power_verbs": ["Engineered", "Shipped", "Profiled", "Reduced", "Synchronized", "Delivered"],
    },
    {
        "id": "banking-risk-kyc",
        "sector": "Banking",
        "tags": ["banking", "kyc", "aml", "credit", "risk", "compliance", "audit", "underwriting", "fraud"],
        "rubric_focus": "Regulatory accuracy, turnaround SLA, alert false-positive reduction, exposure control",
        "weak_example": "Checked KYC documents and helped with credit risk reports.",
        "strong_example": "Executed end-to-end KYC/AML due diligence across 180+ SME onboarding files with 99.4% audit accuracy, cutting file turnaround time by 25%.",
        "power_verbs": ["Underwrote", "Audited", "Mitigated", "Reconciled", "Evaluated", "Standardized"],
    },
    {
        "id": "banking-modeling-ib",
        "sector": "Banking",
        "tags": ["financial", "modeling", "dcf", "valuation", "excel", "equity", "portfolio", "treasury", "bloomberg"],
        "rubric_focus": "DCF/LBO rigor, sensitivity checks, variance analysis, memo clarity",
        "weak_example": "Made Excel sheets for company financial analysis.",
        "strong_example": "Constructed 3-statement and DCF valuation models across 6 mid-cap coverage names in Excel, identifying INR 18Cr working-capital sensitivity drivers.",
        "power_verbs": ["Modeled", "Valued", "Forecasted", "Analyzed", "Benchmarked", "Synthesized"],
    },
    {
        "id": "banking-quant-treasury",
        "sector": "Banking",
        "tags": ["quantitative", "quant", "derivatives", "var", "fixed income", "treasury", "hedging", "python", "monte carlo"],
        "rubric_focus": "Value-at-Risk calibration, backtesting accuracy, liquidity stress coverage",
        "weak_example": "Ran Monte Carlo simulations for bond portfolio in Excel.",
        "strong_example": "Calibrated historical VaR and duration-convexity stress tests in Python across a INR 45Cr mock fixed-income book, flagging tail-risk breaches 2 days earlier.",
        "power_verbs": ["Calibrated", "Backtested", "Quantified", "Simulated", "Hedged", "Modeled"],
    },
    {
        "id": "banking-fpa-audit",
        "sector": "Banking",
        "tags": ["fp&a", "accounting", "ifrs", "gaap", "reconciliation", "gst", "variance", "ledger"],
        "rubric_focus": "Month-end close speed, ledger reconciliation accuracy, tax/regulatory compliance",
        "weak_example": "Helped prepare monthly expense reports and GST invoices.",
        "strong_example": "Automated 3-way GST and vendor ledger reconciliation rules in Excel/SQL, shrinking month-end close variance review from 5 days to 1.5 days.",
        "power_verbs": ["Reconciled", "Consolidated", "Streamlined", "Verified", "Forecasted", "Audited"],
    },
    {
        "id": "banking-wealth-advisory",
        "sector": "Banking",
        "tags": ["wealth", "client", "asset allocation", "mutual funds", "sip", "portfolio", "rm", "sebi"],
        "rubric_focus": "Asset-allocation discipline, SEBI suitability, client retention & review cadence",
        "weak_example": "Assisted relationship manager in recommending investment plans.",
        "strong_example": "Structured risk-profiled equity/debt rebalancing decks for 42 HNI review calls aligned with SEBI suitability norms, supporting 94% quarterly retention.",
        "power_verbs": ["Structured", "Advised", "Rebalanced", "Prepared", "Cultivated", "Aligned"],
    },
    {
        "id": "sports-conditioning-perf",
        "sector": "Sports",
        "tags": ["sports", "athletics", "conditioning", "strength", "biomechanics", "nutrition", "rehab", "vo2", "performance"],
        "rubric_focus": "Load monitoring (ACWR), PR progression, injury reduction, sport-science testing",
        "weak_example": "Did strength training and helped athletes prepare for matches.",
        "strong_example": "Designed periodized strength & conditioning blocks for a 22-athlete squad using RPE/ACWR tracking, cutting soft-tissue downtime by 30% over one season.",
        "power_verbs": ["Periodized", "Coached", "Measured", "Calibrated", "Rehabilitated", "Elevated"],
    },
    {
        "id": "sports-management-ops",
        "sector": "Sports",
        "tags": ["tournament", "league", "scouting", "analytics", "match", "federation", "stadium", "event"],
        "rubric_focus": "Tournament logistics, scouting video tagging, sponsor activation, athlete ops",
        "weak_example": "Helped organize college sports tournament and kept match scores.",
        "strong_example": "Directed match-day operations and video-tagged scouting metrics for a 16-team regional championship, sustaining 98% on-schedule fixture execution.",
        "power_verbs": ["Directed", "Scouted", "Coordinated", "Tracked", "Executed", "Orchestrated"],
    },
    {
        "id": "sports-analytics-video",
        "sector": "Sports",
        "tags": ["video analysis", "telemetry", "gps", "sprint", "heat map", "tactical", "data", "scouting"],
        "rubric_focus": "Match-event tagging, sprint-zone telemetry, opposition weakness briefs",
        "weak_example": "Watched game film and wrote notes for the coach.",
        "strong_example": "Tagged 1,400+ match events and GPS sprint-zone telemetry across 18 fixtures, producing tactical transition briefs that lifted set-piece conversion by 19%.",
        "power_verbs": ["Tagged", "Analyzed", "Diagnosed", "Compiled", "Translated", "Benchmarked"],
    },
    {
        "id": "sports-nutrition-rehab",
        "sector": "Sports",
        "tags": ["nutrition", "hydration", "recovery", "return-to-play", "physiotherapy", "anthropometry", "meal"],
        "rubric_focus": "Hydration sweat-rate logs, macro periodization, return-to-play milestones",
        "weak_example": "Made diet plans and recovery checklists for runners.",
        "strong_example": "Built competition-week glycogen and hydration protocols for 15 endurance athletes using sweat-rate testing, eliminating mid-race cramping incidents.",
        "power_verbs": ["Formulated", "Monitored", "Guided", "Assessed", "Prevented", "Optimized"],
    },
    {
        "id": "arts-choreo-stage",
        "sector": "Dance & Arts",
        "tags": ["dance", "choreography", "stage", "kathak", "bharatanatyam", "contemporary", "ballet", "rehearsal", "ensemble"],
        "rubric_focus": "Original repertoire, rhythmic/tala precision, ensemble direction, production scale",
        "weak_example": "Performed in college dance shows and taught juniors steps.",
        "strong_example": "Choreographed and directed a 14-dancer contemporary-classical production across 3 civic auditoriums, leading 60+ hours of blocking and cue-sheet staging.",
        "power_verbs": ["Choreographed", "Directed", "Rehearsed", "Performed", "Staged", "Curated"],
    },
    {
        "id": "arts-production-media",
        "sector": "Dance & Arts",
        "tags": ["production", "theatre", "lighting", "sound", "costume", "festival", "curation", "music", "rhythm"],
        "rubric_focus": "Cue-sheet accuracy, technical rehearsal timelines, grant/festival selection, audience turnout",
        "weak_example": "Helped manage stage lights and backstage during annual cultural fest.",
        "strong_example": "Managed technical cue-sheets, lighting plots, and backstage transitions for 9 consecutive festival acts before a 1,200-seat audience with zero cue delays.",
        "power_verbs": ["Produced", "Coordinated", "Designed", "Timed", "Curated", "Managed"],
    },
    {
        "id": "arts-classical-tala",
        "sector": "Dance & Arts",
        "tags": ["tala", "layakari", "abhinaya", "soloist", "recital", "classical", "guru", "sabha", "jugalbandi"],
        "rubric_focus": "Tala mastery, live accompaniment coordination, juried sabha/festival selections",
        "weak_example": "Performed Kathak recitals at cultural programs.",
        "strong_example": "Presented 45-minute solo classical recitals in Teentaal and Jhaptaal with live tabla/vocal ensemble across 5 juried sabha festivals.",
        "power_verbs": ["Presented", "Interpreted", "Improvised", "Collaborated", "Sustained", "Mastered"],
    },
    {
        "id": "arts-pedagogy-workshop",
        "sector": "Dance & Arts",
        "tags": ["teaching", "workshop", "curriculum", "students", "arts", "community", "showcase", "mentoring"],
        "rubric_focus": "Structured syllabus hours, cohort progression, showcase outcomes",
        "weak_example": "Taught dance basics to beginners on weekends.",
        "strong_example": "Designed an 8-week foundational rhythm and movement curriculum for 35 novice learners, culminating in a 100%-attendance studio showcase.",
        "power_verbs": ["Instructed", "Designed", "Mentored", "Cultivated", "Facilitated", "Evaluated"],
    },
    {
        "id": "general-product-ops",
        "sector": "General",
        "tags": ["leadership", "product", "operations", "stakeholder", "research", "growth", "strategy", "communication"],
        "rubric_focus": "Cross-functional ownership, KPI clarity, user discovery, process cycle time",
        "weak_example": "Helped coordinate team tasks and talked to users about features.",
        "strong_example": "Synthesized 28 user discovery interviews into a prioritized sprint roadmap with engineering and design, lifting weekly task completion by 22%.",
        "power_verbs": ["Spearheaded", "Synthesized", "Prioritized", "Coordinated", "Delivered", "Aligned"],
    },
]


# ---------------------------------------------------------------------------
# Stage 2B: Semantic Concept & Synonym Graph (Multi-Domain ATS Matcher)
# ---------------------------------------------------------------------------
SEMANTIC_CONCEPTS: dict[str, dict[str, Any]] = {
    # Tech
    "Python": {"sector": "Tech", "aliases": ["python", "py", "fastapi", "django", "flask", "pandas", "numpy"]},
    "JavaScript / TypeScript": {"sector": "Tech", "aliases": ["javascript", "js", "typescript", "ts", "node", "nodejs", "es6"]},
    "React / Frontend UI": {"sector": "Tech", "aliases": ["react", "reactjs", "react.js", "nextjs", "next.js", "frontend", "ui", "html", "css", "tailwind"]},
    "Java / Spring": {"sector": "Tech", "aliases": ["java", "spring", "springboot", "spring boot", "jvm"]},
    "C++ / Algorithms & DSA": {"sector": "Tech", "aliases": ["c++", "cpp", "dsa", "algorithms", "data structures", "competitive programming"]},
    "SQL & Databases": {"sector": "Tech", "aliases": ["sql", "mysql", "postgresql", "postgres", "mongodb", "nosql", "database", "schema", "orm"]},
    "APIs & Microservices": {"sector": "Tech", "aliases": ["rest", "restful", "api", "apis", "graphql", "grpc", "microservices", "backend", "distributed"]},
    "System Design & Caching": {"sector": "Tech", "aliases": ["system design", "redis", "kafka", "queue", "scalability", "caching", "load balancer", "architecture"]},
    "Cloud & DevOps": {"sector": "Tech", "aliases": ["aws", "gcp", "azure", "cloud", "docker", "kubernetes", "k8s", "ci/cd", "linux", "git", "terraform"]},
    "AI / ML & Data Analytics": {"sector": "Tech", "aliases": ["ai", "ml", "machine learning", "deep learning", "nlp", "llm", "gemini", "rag", "data analytics", "etl", "tableau", "powerbi"]},
    "Security & IAM": {"sector": "Tech", "aliases": ["security", "oauth", "jwt", "iam", "rbac", "encryption", "owasp", "auth"]},
    "Testing & Reliability": {"sector": "Tech", "aliases": ["testing", "unit test", "pytest", "jest", "qa", "automation", "tdd", "monitoring"]},
    # Banking & Finance
    "Financial Modeling & Valuation": {"sector": "Banking", "aliases": ["financial modeling", "dcf", "valuation", "3-statement", "lbo", "excel", "vba", "bloomberg"]},
    "Credit Risk & Underwriting": {"sector": "Banking", "aliases": ["credit risk", "underwriting", "credit analysis", "default", "portfolio risk", "var", "basel"]},
    "KYC / AML & Regulatory Compliance": {"sector": "Banking", "aliases": ["kyc", "aml", "compliance", "rbi", "sebi", "audit", "due diligence", "fraud", "regulatory"]},
    "Accounting & Financial Reporting": {"sector": "Banking", "aliases": ["accounting", "ifrs", "gaap", "balance sheet", "reconciliation", "fp&a", "taxation", "ledger", "gst"]},
    "Quantitative Analysis & Treasury": {"sector": "Banking", "aliases": ["quantitative", "quant", "treasury", "derivatives", "fixed income", "equity research", "wealth"]},
    # Sports
    "Strength & Conditioning": {"sector": "Sports", "aliases": ["strength", "conditioning", "s&c", "periodization", "agility", "plyometrics", "athletic", "fitness"]},
    "Sports Analytics & Biomechanics": {"sector": "Sports", "aliases": ["sports analytics", "biomechanics", "gps tracking", "acwr", "vo2", "kinematics", "scouting", "video analysis"]},
    "Sports Nutrition & Recovery": {"sector": "Sports", "aliases": ["nutrition", "hydration", "recovery", "rehab", "injury prevention", "physiotherapy", "sports medicine"]},
    "Tournament & Team Operations": {"sector": "Sports", "aliases": ["tournament", "league", "coaching", "match-day", "team management", "officiating", "federation", "sports"]},
    # Dance & Arts
    "Choreography & Composition": {"sector": "Dance & Arts", "aliases": ["choreography", "choreographer", "composition", "movement", "improvisation", "repertoire", "dance"]},
    "Rhythm, Tala & Musicality": {"sector": "Dance & Arts", "aliases": ["rhythm", "tala", "layakari", "musicality", "syncopation", "tempo", "acoustic"]},
    "Classical / Contemporary Technique": {"sector": "Dance & Arts", "aliases": ["kathak", "bharatanatyam", "ballet", "contemporary", "hip-hop", "abhinaya", "technique", "classical"]},
    "Stagecraft & Production": {"sector": "Dance & Arts", "aliases": ["stagecraft", "stage", "lighting", "sound", "costume", "cue sheet", "production", "theatre", "festival"]},
    # Cross-Domain
    "Leadership & Stakeholder Communication": {"sector": "General", "aliases": ["leadership", "communication", "presentation", "stakeholder", "mentoring", "cross-functional", "teamwork"]},
}

SECTOR_DEFAULT_VERBS = {
    "Tech": ["Engineered", "Architected", "Automated", "Optimized", "Implemented"],
    "Banking": ["Analyzed", "Audited", "Modeled", "Mitigated", "Reconciled"],
    "Sports": ["Trained", "Coached", "Periodized", "Measured", "Directed"],
    "Dance & Arts": ["Choreographed", "Directed", "Performed", "Staged", "Curated"],
    "General": ["Delivered", "Executed", "Led", "Built", "Streamlined"],
}

WEAK_OPENER_RE = re.compile(
    r"^(worked on|helped with|helped to|helped|responsible for|assisted with|assisted in|did|made|involved in)\s+",
    re.IGNORECASE,
)

CLICHE_PHRASES = [
    "hardworking",
    "hard working",
    "team player",
    "go-getter",
    "self-starter",
    "detail-oriented",
    "detail oriented",
    "fast learner",
    "quick learner",
    "synergy",
    "think outside the box",
    "results-oriented",
    "passionate individual",
    "duties included",
]


def _normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").lower()).strip()


def _phrase_in_text(alias: str, text_norm: str) -> bool:
    escaped = re.escape(alias.lower())
    pattern = rf"(?<![a-z0-9+#]){escaped}(?![a-z0-9+#])"
    return bool(re.search(pattern, text_norm))


def _token_vector(text: str) -> Counter[str]:
    """Build hybrid word + character 3-gram frequency vector for fast local cosine similarity."""
    clean = _normalize_text(text)
    words = re.findall(r"[a-z0-9+#]{2,}", clean)
    vec: Counter[str] = Counter()
    for w in words:
        vec[f"w:{w}"] += 2.0
        if len(w) >= 4:
            for i in range(len(w) - 2):
                vec[f"c:{w[i:i+3]}"] += 0.4
    return vec


def _cosine_similarity(v1: Counter[str], v2: Counter[str]) -> float:
    if not v1 or not v2:
        return 0.0
    common = set(v1.keys()) & set(v2.keys())
    dot = sum(v1[k] * v2[k] for k in common)
    norm1 = math.sqrt(sum(x * x for x in v1.values()))
    norm2 = math.sqrt(sum(x * x for x in v2.values()))
    if norm1 == 0 or norm2 == 0:
        return 0.0
    return dot / (norm1 * norm2)


def _profile_to_searchable_text(profile: dict[str, Any]) -> str:
    parts = [
        str(profile.get("headline") or ""),
        str(profile.get("bio") or ""),
        " ".join(str(s.get("name") if isinstance(s, dict) else s) for s in (profile.get("skills") or [])),
    ]
    for ex in profile.get("experience") or []:
        if isinstance(ex, dict):
            parts.append(str(ex.get("role") or ""))
            parts.append(str(ex.get("org") or ""))
            parts.append(" ".join(str(b) for b in (ex.get("bullets") or [])))
    for pr in profile.get("projects") or []:
        if isinstance(pr, dict):
            parts.append(str(pr.get("title") or ""))
            stack = pr.get("stack") or []
            parts.append(" ".join(stack) if isinstance(stack, list) else str(stack))
            parts.append(str(pr.get("impact") or ""))
    for cert in profile.get("certifications") or []:
        if isinstance(cert, dict):
            parts.append(str(cert.get("name") or cert.get("title") or ""))
        else:
            parts.append(str(cert))
    for ach in profile.get("achievements") or []:
        parts.append(str(ach))
    return _normalize_text(" ".join(parts))


def detect_sector(text: str, explicit_sector: str = "") -> str:
    clean_exp = (explicit_sector or "").strip()
    if clean_exp and clean_exp.lower() not in ("auto", "general", "other"):
        return clean_exp
    text_norm = _normalize_text(text)
    scores: dict[str, int] = {"Tech": 0, "Banking": 0, "Sports": 0, "Dance & Arts": 0}
    for meta in SEMANTIC_CONCEPTS.values():
        sec = meta["sector"]
        if sec not in scores:
            continue
        for alias in meta["aliases"]:
            if _phrase_in_text(alias, text_norm):
                scores[sec] += 1
    best_sec = max(scores, key=lambda k: scores[k])
    return best_sec if scores[best_sec] > 0 else "Tech"


def analyze_jd_semantic(
    target_jd: str,
    profile: dict[str, Any],
    sector: str = "Auto",
) -> dict[str, Any]:
    """Stage 2 semantic concept matching between a Target JD and Student Profile."""
    jd_norm = _normalize_text(target_jd)
    prof_norm = _profile_to_searchable_text(profile or {})
    resolved_sector = detect_sector(f"{target_jd} {prof_norm}", explicit_sector=sector)

    jd_concepts: list[str] = []
    matched: list[str] = []
    missing: list[str] = []

    for concept, meta in SEMANTIC_CONCEPTS.items():
        if any(_phrase_in_text(alias, jd_norm) for alias in meta["aliases"]):
            jd_concepts.append(concept)
            if any(_phrase_in_text(alias, prof_norm) for alias in meta["aliases"]):
                matched.append(concept)
            else:
                missing.append(concept)

    if not jd_concepts:
        has_bullets = bool((profile or {}).get("experience") or (profile or {}).get("projects") or (profile or {}).get("achievements"))
        skill_cnt = len((profile or {}).get("skills") or [])
        base_score = min(88, 52 + (skill_cnt * 4) + (12 if has_bullets else 0))
    else:
        base_score = round((len(matched) / len(jd_concepts)) * 100)

    return {
        "sector_detected": resolved_sector,
        "semantic_ats_score": int(max(0, min(100, base_score))),
        "matched_keywords": matched,
        "missing_keywords": missing,
        "jd_concepts_count": len(jd_concepts),
        "power_verbs": SECTOR_DEFAULT_VERBS.get(resolved_sector, SECTOR_DEFAULT_VERBS["General"]),
    }


def analyze_ats_readability(profile: dict[str, Any]) -> dict[str, Any]:
    """Stage 4 ATS Readability, 1-Page Budget & Cliche Scanner."""
    prof = profile or {}
    all_bullets: list[str] = []
    for ex in prof.get("experience") or []:
        if isinstance(ex, dict):
            for b in ex.get("bullets") or []:
                if str(b).strip():
                    all_bullets.append(str(b).strip())
    for pr in prof.get("projects") or []:
        if isinstance(pr, dict) and pr.get("impact"):
            all_bullets.append(str(pr["impact"]).strip())
    for ach in prof.get("achievements") or []:
        if str(ach).strip():
            all_bullets.append(str(ach).strip())

    full_text = _profile_to_searchable_text(prof)
    total_words = len(re.findall(r"\S+", full_text))
    total_bullets = len(all_bullets)
    bullet_word_counts = [len(re.findall(r"\S+", b)) for b in all_bullets]
    avg_bullet_words = round(sum(bullet_word_counts) / total_bullets, 1) if total_bullets else 0.0

    quantified_count = sum(1 for b in all_bullets if re.search(r"\d", b))
    quantified_pct = round((quantified_count / total_bullets) * 100) if total_bullets else 0

    weak_openers = sum(1 for b in all_bullets if WEAK_OPENER_RE.search(b))
    long_bullets = sum(1 for wc in bullet_word_counts if wc > 32)
    cliches_found = [c for c in CLICHE_PHRASES if _phrase_in_text(c, full_text)]

    warnings: list[str] = []
    score = 100
    if total_words > 580:
        warnings.append(f"Resume text is ~{total_words} words (may spill onto Page 2; target <= 550 words for 1-page ATS fit).")
        score -= 12
    elif total_words < 90:
        warnings.append("Resume content is thin (<90 words) — add Experience, Projects, or 48h Proof Sprint deliverables.")
        score -= 15
    if total_bullets and quantified_pct < 40:
        warnings.append(f"Only {quantified_pct}% of bullets include measurable numbers — replace [add metric] where applicable.")
        score -= 14
    if weak_openers:
        warnings.append(f"Found {weak_openers} passive/weak bullet opener(s) ('worked on', 'helped with'). Start with action verbs.")
        score -= min(16, weak_openers * 6)
    if long_bullets:
        warnings.append(f"{long_bullets} bullet(s) exceed 32 words — tighten to 12-28 words for rapid recruiter scanning.")
        score -= min(12, long_bullets * 5)
    if cliches_found:
        warnings.append(f"Remove buzzword cliche(s): {', '.join(cliches_found[:4])}. Replace with concrete proof.")
        score -= min(15, len(cliches_found) * 6)

    return {
        "readability_score": max(20, min(100, score)),
        "total_words": total_words,
        "one_page_fit": total_words <= 580,
        "total_bullets": total_bullets,
        "avg_bullet_words": avg_bullet_words,
        "quantified_ratio_pct": quantified_pct,
        "weak_openers_count": weak_openers,
        "cliches_found": cliches_found,
        "warnings": warnings,
    }


def retrieve_resume_examples(
    sector: str,
    target_jd: str = "",
    target_role: str = "",
    limit: int = 4,
) -> list[dict[str, Any]]:
    """Stage 2/4 Hybrid Vector Cosine + Sector RAG Retrieval across RESUME_CORPUS."""
    query_text = f"{sector} {target_role} {target_jd}"
    query_norm = _normalize_text(query_text)
    resolved_sector = detect_sector(query_norm, explicit_sector=sector)
    q_vec = _token_vector(query_text)

    scored: list[tuple[float, dict[str, Any]]] = []
    for item in RESUME_CORPUS:
        ex_text = f"{item['sector']} {' '.join(item['tags'])} {item['rubric_focus']} {item['strong_example']}"
        sim = _cosine_similarity(q_vec, _token_vector(ex_text))
        tag_hits = sum(1 for tag in item["tags"] if _phrase_in_text(tag, query_norm))
        sec_bonus = 0.45 if item["sector"].lower() == resolved_sector.lower() else 0.0
        combined = sec_bonus + (tag_hits * 0.25) + (sim * 1.5)
        scored.append((combined, item))

    scored.sort(key=lambda pair: pair[0], reverse=True)
    return [pair[1] for pair in scored[:max(1, limit)]]


def _build_rag_prompt(
    profile: dict[str, Any],
    target_jd: str,
    target_role: str,
    target_company: str,
    semantic: dict[str, Any],
    exemplars: list[dict[str, Any]],
) -> str:
    safe_profile = redact_pii_from_profile(profile)
    safe_jd = redact_pii_text(target_jd or "")

    examples_block = "\n".join(
        f"- [{ex['sector']} · {ex['id']}] Focus: {ex['rubric_focus']}\n"
        f"  Weak: {ex['weak_example']}\n"
        f"  Strong: {ex['strong_example']}"
        for ex in exemplars
    )

    exp_lines = []
    for idx, ex in enumerate(safe_profile.get("experience") or []):
        if not isinstance(ex, dict):
            continue
        bullets = ex.get("bullets") or []
        bullet_str = "\n".join(f"    [{bi}] {b}" for bi, b in enumerate(bullets))
        exp_lines.append(
            f"  Experience[{idx}]: {ex.get('role', '')} @ {ex.get('org', '')} ({ex.get('period', '')})\n{bullet_str}"
        )

    proj_lines = []
    for idx, pr in enumerate(safe_profile.get("projects") or []):
        if not isinstance(pr, dict):
            continue
        stack = ", ".join(pr.get("stack") or []) if isinstance(pr.get("stack"), list) else str(pr.get("stack") or "")
        proj_lines.append(
            f"  Project[{idx}]: {pr.get('title', '')} | Stack: {stack}\n    [0] {pr.get('impact', '')}"
        )

    ach_lines = [
        f"  Achievement[{idx}]: {a}"
        for idx, a in enumerate(safe_profile.get("achievements") or [])
        if str(a).strip()
    ]

    skills_str = ", ".join(
        f"{s.get('name') if isinstance(s, dict) else s}" for s in (safe_profile.get("skills") or [])
    )

    return (
        f"TARGET CONTEXT:\n"
        f"- Target Company: {target_company or 'Open Target'}\n"
        f"- Target Role: {target_role or 'Career Track Role'}\n"
        f"- Detected Sector: {semantic['sector_detected']}\n"
        f"- Matched Concepts: {', '.join(semantic['matched_keywords']) or 'None yet'}\n"
        f"- Missing JD Concepts: {', '.join(semantic['missing_keywords']) or 'None'}\n"
        f"- Target JD:\n{(safe_jd or 'No custom JD pasted; optimize for clarity, measurable impact, and role readiness.')[:2000]}\n\n"
        f"GOLD-STANDARD DOMAIN EXAMPLES (MATCH THIS TONE & STRUCTURE, NEVER COPY FAKE METRICS):\n"
        f"{examples_block}\n\n"
        f"CANDIDATE PROFILE TO REWRITE (PII-REDACTED):\n"
        f"- Current Headline: {safe_profile.get('headline', '')}\n"
        f"- Current Summary/Bio: {safe_profile.get('bio', '')}\n"
        f"- Skills: {skills_str or 'Not listed'}\n"
        f"- Experience:\n{chr(10).join(exp_lines) or '  (none listed)'}\n"
        f"- Projects:\n{chr(10).join(proj_lines) or '  (none listed)'}\n"
        f"- Achievements:\n{chr(10).join(ach_lines) or '  (none listed)'}\n\n"
        f"Return JSON with bullet_rewrites for up to 5 bullets across Experience, Projects, and Achievements, using exact source_type, source_index, and bullet_index."
    )


def _extract_json_object(raw_text: str) -> dict[str, Any]:
    cleaned = (raw_text or "").strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        parsed = json.loads(cleaned)
        if isinstance(parsed, dict):
            return parsed
    except Exception:
        pass
    match = re.search(r"\{[\s\S]*\}", cleaned)
    if match:
        parsed = json.loads(match.group(0))
        if isinstance(parsed, dict):
            return parsed
    raise ValueError("AI provider did not return valid JSON")


def _call_gemini_json(user_prompt: str, system_text: str = GENERAL_RESUME_SYSTEM_INSTRUCTION) -> tuple[dict[str, Any], str]:
    api_key = settings.GEMINI_API_KEY
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    candidate_models = [settings.GEMINI_MODEL]
    if "gemini-2.0-flash" not in candidate_models:
        candidate_models.append("gemini-2.0-flash")

    last_err = None
    for model_name in candidate_models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent"
        payload = {
            "system_instruction": {"parts": [{"text": system_text}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": 0.35,
                "maxOutputTokens": 1400,
                "responseMimeType": "application/json",
            },
        }
        headers = {"Content-Type": "application/json", "x-goog-api-key": api_key}
        resp = requests.post(url, json=payload, headers=headers, timeout=28)
        if resp.status_code == 404 and model_name != candidate_models[-1]:
            last_err = f"Gemini model {model_name} returned 404"
            continue
        if not resp.ok:
            raise RuntimeError(f"Gemini API error ({resp.status_code}): {resp.text[:240]}")
        data = resp.json()
        candidates = data.get("candidates") or []
        parts = (((candidates[0] if candidates else {}).get("content") or {}).get("parts")) or []
        text = "\n".join(p.get("text", "") for p in parts if p.get("text")).strip()
        return _extract_json_object(text), model_name

    raise RuntimeError(last_err or "Gemini resume generation failed")


def _call_grok_json(user_prompt: str, system_text: str = GENERAL_RESUME_SYSTEM_INSTRUCTION) -> tuple[dict[str, Any], str, str]:
    api_key = settings.GROK_API_KEY
    if not api_key:
        raise RuntimeError("GROK_API_KEY is not configured")

    flavor = settings.grok_flavor
    model_name = settings.resolved_grok_model
    payload = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": system_text},
            {"role": "user", "content": user_prompt},
        ],
        "temperature": 0.35,
        "max_tokens": 1400,
    }
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {api_key}"}
    resp = requests.post(settings.resolved_grok_endpoint, json=payload, headers=headers, timeout=28)
    if not resp.ok:
        raise RuntimeError(f"{flavor.upper()} API error ({resp.status_code}): {resp.text[:240]}")
    data = resp.json()
    choices = data.get("choices") or []
    text = ((choices[0] if choices else {}).get("message") or {}).get("content", "").strip()
    return _extract_json_object(text), flavor, model_name


def _rewrite_bullet_deterministic(text: str, sector: str, idx: int) -> str:
    clean = re.sub(r"\s+", " ", (text or "").strip())
    if not clean:
        return ""
    verbs = SECTOR_DEFAULT_VERBS.get(sector, SECTOR_DEFAULT_VERBS["General"])
    chosen_verb = verbs[idx % len(verbs)]

    stripped = WEAK_OPENER_RE.sub("", clean).strip()
    if stripped != clean and stripped:
        rewritten = f"{chosen_verb} {stripped[0].lower()}{stripped[1:]}" if len(stripped) > 1 else f"{chosen_verb} {stripped}"
    else:
        first_word = clean.split(" ", 1)[0].strip(",.:;")
        if first_word and first_word.lower() in {v.lower() for v in verbs}:
            rewritten = clean
        else:
            rewritten = f"{chosen_verb} {clean[0].lower()}{clean[1:]}" if len(clean) > 1 else clean

    if not rewritten.endswith((".", "!", "?")):
        rewritten += "."
    if not re.search(r"\d", rewritten):
        rewritten = f"{rewritten[:-1]} — delivering [add metric, e.g. % faster / volume]."
    return rewritten


def _deterministic_resume_fallback(
    profile: dict[str, Any],
    target_role: str,
    target_company: str,
    semantic: dict[str, Any],
    readability: dict[str, Any],
) -> dict[str, Any]:
    sector = semantic["sector_detected"]
    skills = [
        (s.get("name") if isinstance(s, dict) else str(s))
        for s in (profile.get("skills") or [])
    ]
    top_skills = ", ".join(skills[:4]) if skills else sector
    role_label = target_role or f"{sector} Candidate"
    headline = f"{role_label} · {top_skills}"[:110]

    base_bio = (profile.get("bio") or "").strip()
    if target_company and target_company.lower() != "open target":
        summary = (
            f"{role_label} focused on {target_company} standards with verified capabilities in {top_skills}. "
            + (base_bio if base_bio else f"Proven execution across {sector} deliverables and proof-of-work sprints.")
        )
    else:
        summary = (
            f"{role_label} specializing in {top_skills}. "
            + (base_bio if base_bio else f"Focused on measurable {sector} outcomes and verified proof-of-work.")
        )

    rewrites: list[dict[str, Any]] = []
    for ei, ex in enumerate(profile.get("experience") or []):
        if not isinstance(ex, dict):
            continue
        for bi, b in enumerate(ex.get("bullets") or []):
            if len(rewrites) >= 5:
                break
            improved = _rewrite_bullet_deterministic(str(b), sector, len(rewrites))
            if improved:
                rewrites.append({
                    "source_type": "experience",
                    "source_index": ei,
                    "bullet_index": bi,
                    "original": str(b),
                    "improved": improved,
                    "rationale": f"Replaced weak/passive opener with {sector} action verb and metric prompt.",
                })

    for pi, pr in enumerate(profile.get("projects") or []):
        if len(rewrites) >= 5:
            break
        if not isinstance(pr, dict) or not pr.get("impact"):
            continue
        orig = str(pr.get("impact") or "")
        improved = _rewrite_bullet_deterministic(orig, sector, len(rewrites))
        if improved:
            rewrites.append({
                "source_type": "project",
                "source_index": pi,
                "bullet_index": 0,
                "original": orig,
                "improved": improved,
                "rationale": f"Structured project impact around {sector} XYZ formula without inventing numbers.",
            })

    for ai, ach in enumerate(profile.get("achievements") or []):
        if len(rewrites) >= 5:
            break
        orig = str(ach or "").strip()
        if not orig:
            continue
        improved = _rewrite_bullet_deterministic(orig, sector, len(rewrites))
        if improved:
            rewrites.append({
                "source_type": "achievement",
                "source_index": ai,
                "bullet_index": 0,
                "original": orig,
                "improved": improved,
                "rationale": f"Framed achievement with {sector} impact verb while preserving exact facts.",
            })

    warnings = list(readability.get("warnings") or [])
    if semantic["missing_keywords"]:
        warnings.insert(
            0,
            f"Target JD expects {len(semantic['missing_keywords'])} concepts not yet visible in your resume: "
            + ", ".join(semantic["missing_keywords"][:4]),
        )
    if not (profile.get("experience") or []) and not (profile.get("projects") or []) and not (profile.get("achievements") or []):
        warnings.append("Experience, Projects, and Achievements are empty — add entries in Profile or promote a 48h Proof Sprint.")

    return {
        "sector_detected": sector,
        "headline": headline,
        "summary": summary.strip(),
        "bullet_rewrites": rewrites[:5],
        "missing_keywords": semantic["missing_keywords"][:8],
        "ats_warnings": warnings[:4],
    }


def _provider_order(req_provider: str) -> list[str]:
    clean = (req_provider or "auto").strip().lower()
    if clean == "gemini":
        return ["gemini"]
    if clean in ("grok", "groq"):
        return ["grok"]
    order: list[str] = []
    if settings.GEMINI_API_KEY:
        order.append("gemini")
    if settings.GROK_API_KEY:
        order.append("grok")
    return order


def generate_resume_package(
    profile: dict[str, Any],
    target_jd: str = "",
    target_role: str = "",
    target_company: str = "",
    sector: str = "Auto",
    provider: str = "auto",
    user_id: Optional[int] = None,
) -> dict[str, Any]:
    """Generate a PII-safe, RAG-guided resume optimization package + ATS readability analysis."""
    clean_prof = profile or {}
    semantic = analyze_jd_semantic(target_jd=target_jd, profile=clean_prof, sector=sector)
    readability = analyze_ats_readability(clean_prof)
    exemplars = retrieve_resume_examples(
        sector=semantic["sector_detected"],
        target_jd=target_jd,
        target_role=target_role,
        limit=4,
    )
    user_prompt = _build_rag_prompt(
        profile=clean_prof,
        target_jd=target_jd,
        target_role=target_role,
        target_company=target_company,
        semantic=semantic,
        exemplars=exemplars,
    )

    req_provider = (provider or "auto").strip().lower()
    errors: list[str] = []
    parsed_ai: Optional[dict[str, Any]] = None
    provider_used = "stage2-deterministic"
    model_used = "ampriora-resume-rag-v3"

    for target in _provider_order(req_provider):
        try:
            if target == "gemini":
                parsed_ai, model_used = _call_gemini_json(user_prompt)
                provider_used = "gemini"
                break
            if target == "grok":
                parsed_ai, provider_used, model_used = _call_grok_json(user_prompt)
                break
        except Exception as exc:
            errors.append(str(exc))

    fallback_pkg = _deterministic_resume_fallback(
        profile=clean_prof,
        target_role=target_role,
        target_company=target_company,
        semantic=semantic,
        readability=readability,
    )

    if parsed_ai:
        final_pkg = {
            "sector_detected": str(parsed_ai.get("sector_detected") or semantic["sector_detected"]),
            "headline": str(parsed_ai.get("headline") or fallback_pkg["headline"])[:130],
            "summary": str(parsed_ai.get("summary") or fallback_pkg["summary"]),
            "bullet_rewrites": parsed_ai.get("bullet_rewrites") if isinstance(parsed_ai.get("bullet_rewrites"), list) else fallback_pkg["bullet_rewrites"],
            "missing_keywords": parsed_ai.get("missing_keywords") if isinstance(parsed_ai.get("missing_keywords"), list) else semantic["missing_keywords"][:8],
            "ats_warnings": parsed_ai.get("ats_warnings") if isinstance(parsed_ai.get("ats_warnings"), list) else fallback_pkg["ats_warnings"],
        }
    else:
        final_pkg = fallback_pkg

    final_pkg.update({
        "semantic_ats_score": semantic["semantic_ats_score"],
        "matched_keywords": semantic["matched_keywords"],
        "power_verbs": semantic["power_verbs"],
        "ats_readability": readability,
        "retrieved_examples_used": [ex["id"] for ex in exemplars],
        "pii_redacted": True,
        "provider_used": provider_used,
        "model_used": model_used,
        "errors": errors,
    })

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
                "resume_build",
                req_provider,
                provider_used,
                model_used,
                f"role={target_role} company={target_company} sector={semantic['sector_detected']}"[:480],
                "fallback" if provider_used == "stage2-deterministic" else "ok",
            ),
        )
    except Exception:
        pass

    return final_pkg


def generate_cover_note(
    profile: dict[str, Any],
    target_jd: str = "",
    target_role: str = "",
    target_company: str = "",
    sector: str = "Auto",
    tone: str = "cover_note",
    verified_proofs: Optional[list[str]] = None,
    provider: str = "auto",
) -> dict[str, Any]:
    """Generate a tailored 120-160 word Cover Note or Recruiter Cold DM backed by verified proof."""
    safe_prof = redact_pii_from_profile(profile or {})
    semantic = analyze_jd_semantic(target_jd=target_jd, profile=profile or {}, sector=sector)
    proofs_clean = [redact_pii_text(p) for p in (verified_proofs or []) if str(p).strip()]
    matched_str = ", ".join(semantic["matched_keywords"][:5]) or semantic["sector_detected"]

    system_msg = (
        "You are AMPRIORA Outreach Coach. Write ONLY a valid JSON object {\"subject\": \"...\", \"message\": \"...\"}. "
        "Keep message 110-160 words, concrete, zero buzzwords, referencing ONLY facts in the candidate profile or verified proofs."
    )
    user_msg = (
        f"Format: {'Short Recruiter Cold DM' if tone == 'recruiter_dm' else 'Concise Tailored Cover Note'}\n"
        f"Target Role: {target_role or 'Candidate Role'} | Company: {target_company or 'Hiring Team'} | Sector: {semantic['sector_detected']}\n"
        f"Matched Concepts: {matched_str}\n"
        f"Verified AMPRIORA Proofs: {', '.join(proofs_clean) or 'Platform-assessed skills'}\n"
        f"Profile Headline: {safe_prof.get('headline', '')}\n"
        f"Top Bio: {safe_prof.get('bio', '')}\n"
        f"Target JD Snippet: {redact_pii_text(target_jd)[:900]}"
    )

    provider_used = "stage2-deterministic"
    model_used = "ampriora-outreach-v1"
    errors: list[str] = []
    parsed: Optional[dict[str, Any]] = None

    for target in _provider_order(provider):
        try:
            if target == "gemini":
                parsed, model_used = _call_gemini_json(user_msg, system_text=system_msg)
                provider_used = "gemini"
                break
            if target == "grok":
                parsed, provider_used, model_used = _call_grok_json(user_msg, system_text=system_msg)
                break
        except Exception as exc:
            errors.append(str(exc))

    role_lbl = target_role or f"{semantic['sector_detected']} Role"
    comp_lbl = target_company or "your team"
    proof_clause = f" backed by verified credentials ({', '.join(proofs_clean[:2])})" if proofs_clean else ""

    if parsed and parsed.get("message"):
        subject = str(parsed.get("subject") or f"Application: {role_lbl} — Verified {semantic['sector_detected']} Proof")
        message = str(parsed["message"]).strip()
    elif tone == "recruiter_dm":
        subject = f"{role_lbl} · {matched_str.split(',')[0]}"
        message = (
            f"Hi Hiring Team at {comp_lbl},\n\n"
            f"I'm applying for the {role_lbl} opening ({semantic['semantic_ats_score']}% semantic JD alignment across {matched_str}){proof_clause}. "
            f"{(profile or {}).get('bio') or 'I have built verified proof-of-work deliverables aligned directly with your stack.'}\n\n"
            f"Would welcome a quick 15-minute chat or sharing my verified AMPRIORA Proof Pass."
        )
    else:
        subject = f"Application for {role_lbl} — {comp_lbl}"
        message = (
            f"Dear {comp_lbl} Hiring Team,\n\n"
            f"I am excited to apply for the {role_lbl} position. My hands-on experience aligns with {matched_str}"
            f"{proof_clause}.\n\n"
            f"{(profile or {}).get('bio') or 'Across recent projects and 48-hour Proof Sprints, I focused on measurable execution and domain rigor.'}\n\n"
            f"Thank you for considering my application. My live portfolio and verified credential pass are ready for review."
        )

    return {
        "subject": subject,
        "message": message,
        "word_count": len(re.findall(r"\S+", message)),
        "sector_detected": semantic["sector_detected"],
        "pii_redacted": True,
        "provider_used": provider_used,
        "model_used": model_used,
        "errors": errors,
    }


# ---------------------------------------------------------------------------
# Stage 3: Feedback Logging & SFT Training Dataset Builder
# ---------------------------------------------------------------------------
def record_resume_feedback(
    action: str,
    original_text: str,
    suggested_text: str,
    final_text: str = "",
    sector: str = "Tech",
    target_role: str = "",
    target_company: str = "",
    source_type: str = "experience",
    mentor_rating: Optional[int] = None,
    provider_used: str = "",
    model_used: str = "",
    user_id: Optional[int] = None,
) -> dict[str, Any]:
    """Scrub PII and persist student/mentor resume rewrite feedback for Stage 3 training."""
    clean_orig = redact_pii_text(original_text)
    clean_sugg = redact_pii_text(suggested_text)
    clean_final = redact_pii_text(final_text or suggested_text)
    clean_action = (action or "accepted").strip().lower()[:40]

    stored_in_db = False
    try:
        from database import execute

        execute(
            """
            INSERT INTO ai_resume_feedback
                (user_id, sector, target_role, target_company, source_type,
                 original_text, suggested_text, final_text, action, mentor_rating,
                 provider_used, model_used)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                user_id,
                (sector or "Tech")[:80],
                (target_role or "")[:200],
                (target_company or "")[:200],
                (source_type or "experience")[:40],
                clean_orig,
                clean_sugg,
                clean_final,
                clean_action,
                mentor_rating,
                (provider_used or "")[:40],
                (model_used or "")[:120],
            ),
        )
        stored_in_db = True
    except Exception:
        stored_in_db = False

    return {
        "ok": True,
        "stored_in_db": stored_in_db,
        "action": clean_action,
        "pii_redacted": True,
    }


def build_sft_examples(limit: int = 500, include_corpus_seed: bool = True) -> list[dict[str, Any]]:
    """Build chat-formatted SFT training pairs from accepted user/mentor feedback + gold corpus."""
    examples: list[dict[str, Any]] = []

    if include_corpus_seed:
        for item in RESUME_CORPUS:
            examples.append({
                "source": "gold_corpus",
                "sector": item["sector"],
                "messages": [
                    {"role": "system", "content": GENERAL_RESUME_SYSTEM_INSTRUCTION},
                    {
                        "role": "user",
                        "content": (
                            f"Rewrite this {item['sector']} resume bullet using XYZ formula without inventing fake metrics.\n"
                            f"Focus: {item['rubric_focus']}\n"
                            f"Original: {item['weak_example']}"
                        ),
                    },
                    {
                        "role": "assistant",
                        "content": json.dumps({
                            "sector_detected": item["sector"],
                            "improved": item["strong_example"],
                            "power_verbs": item["power_verbs"][:3],
                        }),
                    },
                ],
            })

    try:
        from database import fetch_all

        rows = fetch_all(
            """
            SELECT sector, target_role, target_company, source_type,
                   original_text, final_text, action, mentor_rating
            FROM ai_resume_feedback
            WHERE action IN ('accepted', 'edited', 'applied_all')
               OR (mentor_rating IS NOT NULL AND mentor_rating >= 4)
            ORDER BY id DESC
            LIMIT %s
            """,
            (max(1, min(2000, int(limit))),),
        )
        for row in rows or []:
            examples.append({
                "source": f"user_feedback:{row.get('action')}",
                "sector": row.get("sector") or "Tech",
                "messages": [
                    {"role": "system", "content": GENERAL_RESUME_SYSTEM_INSTRUCTION},
                    {
                        "role": "user",
                        "content": (
                            f"Rewrite this {row.get('sector') or 'Tech'} {row.get('source_type') or 'bullet'} "
                            f"for role '{row.get('target_role') or 'Candidate'}' ({row.get('target_company') or 'Target'}):\n"
                            f"Original: {redact_pii_text(str(row.get('original_text') or ''))}"
                        ),
                    },
                    {
                        "role": "assistant",
                        "content": json.dumps({
                            "sector_detected": row.get("sector") or "Tech",
                            "improved": redact_pii_text(str(row.get('final_text') or '')),
                        }),
                    },
                ],
            })
    except Exception:
        pass

    return examples[:limit]


def _build_position_fallback_questions(
    position: str,
    sector: str,
    company: str,
    safe_prof: dict[str, Any],
    count: int = 5,
) -> list[dict[str, Any]]:
    pos_l = (position or "").lower()
    comp_lbl = company or "the hiring team"
    pos_lbl = position or f"{sector} Specialist"

    if any(k in pos_l for k in ("data", "analyst", "bi", "sql", "analytics")):
        bank = [
            {
                "topic": "SQL & Cohort Funnel Diagnostics",
                "q": f"As a {pos_lbl} at {comp_lbl}, daily conversion drops 15% while traffic stays flat. Walk through the exact SQL window queries and cohort slices you run first.",
                "focus": "SQL Window Functions · Funnel Segmentation",
                "keywords": ["window", "cohort", "funnel", "partition", "join", "null"],
                "tips": ["Check ETL null spikes before blaming product UX.", "Segment funnel stages using `LAG()`/`COUNT()` by device, region, and payment channel."],
            },
            {
                "topic": "Experimentation & Metric Guardrails",
                "q": "An A/B test improves click-through rate by 5% (p < 0.05) while retention dips 2%. How do you advise stakeholders?",
                "focus": "Primary vs Guardrail Metrics · SRM Checks",
                "keywords": ["guardrail", "retention", "significance", "novelty", "srm", "segment"],
                "tips": ["Protect long-term retention over short-term clickbait.", "Verify Sample Ratio Mismatch and novelty decay."],
            },
            {
                "topic": "KPI Design & Dashboard Storytelling",
                "q": f"Design a weekly executive dashboard for a {pos_lbl}. Which 3 North Star + counter-metrics prevent vanity reporting?",
                "focus": "Metric Ratios · Actionable Thresholds",
                "keywords": ["kpi", "ratio", "baseline", "cohort", "trend", "threshold"],
                "tips": ["Pair growth metrics with quality/churn counter-metrics.", "Explain alert thresholds tied to concrete decisions."],
            },
        ]
    elif any(k in pos_l for k in ("frontend", "react", "ui", "ux", "web")):
        bank = [
            {
                "topic": "State Architecture & Rendering",
                "q": f"For a {pos_lbl} role at {comp_lbl}, how do you eliminate lag when filtering a 5,000-row table in real time?",
                "focus": "Debounce · List Virtualization · Memoization",
                "keywords": ["virtualization", "debounce", "memo", "dom", "profiler", "render"],
                "tips": ["Separate JS state recalculation from heavy DOM reflows.", "Use windowing, debounced search, and stable list keys."],
            },
            {
                "topic": "Web Performance & Security",
                "q": "How do you cut Largest Contentful Paint (LCP) below 2.5s while defending rich user inputs against XSS?",
                "focus": "Preload/Splitting · Sanitization & CSP",
                "keywords": ["lcp", "cls", "preload", "sanitize", "csp", "bundle"],
                "tips": ["Defer non-critical JS and reserve layout boxes.", "Sanitize untrusted HTML and enforce Content Security Policy."],
            },
            {
                "topic": "Accessibility & Resilient API UX",
                "q": "Walk through how you design keyboard navigation, screen-reader landmarks, and optimistic UI rollback on failed requests.",
                "focus": "ARIA · Optimistic Rollback · Error States",
                "keywords": ["aria", "keyboard", "optimistic", "rollback", "retry", "focus"],
                "tips": ["Keep focus management intact during modal/list updates.", "Roll back optimistic state cleanly with clear error feedback."],
            },
        ]
    elif any(k in pos_l for k in ("ca", "audit", "tax", "gst", "account")):
        bank = [
            {
                "topic": "GST ITC Matching & Compliance",
                "q": f"As a {pos_lbl} reviewing {comp_lbl} client books, GSTR-3B claims exceed GSTR-2B by INR 12L. How do you investigate and report it?",
                "focus": "ITC Eligibility · Vendor Reconciliation · Working Papers",
                "keywords": ["gstr", "itc", "reconcile", "vendor", "reversal", "interest"],
                "tips": ["Verify vendor return delays vs ineligible credits.", "Document potential ITC reversal, interest exposure, and management adjustments."],
            },
            {
                "topic": "Revenue Recognition & Audit Risk",
                "q": "A client recognizes multi-year service fees entirely on Day 1. How do Ind AS 115 / IFRS 15 rules guide your audit adjustment?",
                "focus": "Performance Obligations · Deferred Revenue",
                "keywords": ["ind as", "deferred", "obligation", "cut-off", "sampling", "audit"],
                "tips": ["Tie revenue timing to satisfied performance obligations.", "Reclassify unearned cash to Deferred Revenue."],
            },
            {
                "topic": "Internal Controls & Cashflow Testing",
                "q": "Which analytical procedures and substantive tests catch fictitious receivables or channel-stuffing near year-end?",
                "focus": "DSO Trends · Direct Confirmations · Cut-Off",
                "keywords": ["dso", "confirmation", "cut-off", "receivables", "sample", "control"],
                "tips": ["Inspect post-year-end credit notes and dispatch logs.", "Perform third-party debtor balance confirmations."],
            },
        ]
    elif any(k in pos_l for k in ("credit", "risk", "bank", "kyc", "loan", "underwrit", "finance", "invest", "valuation")):
        bank = [
            {
                "topic": "Credit Risk & Cashflow Ratios",
                "q": f"Evaluating a borrower for {comp_lbl}: EBITDA grew 20%, yet DSCR is 0.94 and Current Ratio is 0.88. What is your credit call?",
                "focus": "DSCR · Liquidity Cushion · Collateral & GST",
                "keywords": ["dscr", "current", "liquidity", "gst", "collateral", "covenant"],
                "tips": ["Highlight why DSCR < 1.0 signals debt-servicing strain.", "Require GSTR/bank statement verification and tighter covenants or hold."],
            },
            {
                "topic": "Asset Quality & Compliance Guardrails",
                "q": "How do you balance fast digital onboarding SLAs with strict RBI KYC/AML checks and SMA early-warning triggers?",
                "focus": "e-KYC · AML Screening · SMA-0/1/2 Monitoring",
                "keywords": ["kyc", "aml", "sma", "npa", "dpd", "verification"],
                "tips": ["Never bypass mandatory AML/KYC checks for turnaround speed.", "Track 1–90 DPD SMA buckets proactively."],
            },
            {
                "topic": "Financial Modeling & Sensitivity",
                "q": "Explain how rising working-capital receivables affect Free Cash Flow to Firm (FCFF) and DCF valuation sensitivity.",
                "focus": "Working Capital Drain · WACC & Terminal Value",
                "keywords": ["fcff", "working capital", "wacc", "terminal", "sensitivity", "dcf"],
                "tips": ["Connect rising AR directly to negative change in NWC.", "Stress-test valuation across WACC and terminal growth assumptions."],
            },
        ]
    elif sector == "Sports" or any(k in pos_l for k in ("sport", "athlet", "coach", "physio", "strength", "conditioning")):
        bank = [
            {
                "topic": "Workload & Injury Prevention",
                "q": f"As a {pos_lbl} preparing athletes for {comp_lbl}, an athlete's ACWR spikes to 1.60 right before finals. What changes do you implement?",
                "focus": "ACWR Sweet Spot · Taper & Recovery",
                "keywords": ["acwr", "load", "taper", "rpe", "recovery", "injury"],
                "tips": ["Explain injury spike risks above ACWR 1.5.", "Adjust high-speed sprint volume and run physio wellness screening."],
            },
            {
                "topic": "Warm-Up Physiology & Conditioning",
                "q": "Why should explosive speed sessions use dynamic mobility instead of prolonged static stretching beforehand?",
                "focus": "ATP-PC Power · Neuromuscular Readiness",
                "keywords": ["dynamic", "static", "power", "atp", "mobility", "sprint"],
                "tips": ["Reference transient tendon/force drop from static holds pre-sprint.", "Sequence A-skips, dynamic swings, and progressive accelerations."],
            },
            {
                "topic": "Performance Video & GPS Telemetry",
                "q": "How do you condense 90 minutes of GPS sprint metrics and match video into 3 actionable halftime/training cues?",
                "focus": "Signal Over Noise · Positioning Triggers",
                "keywords": ["gps", "clips", "telemetry", "transition", "trigger", "metrics"],
                "tips": ["Pick 3–5 concrete video clips tied to tactical triggers.", "Avoid flooding athletes with raw spreadsheets right before play."],
            },
        ]
    elif sector == "Dance & Arts" or any(k in pos_l for k in ("dance", "choreo", "stage", "music", "theatre", "art", "kathak")):
        bank = [
            {
                "topic": "Stage Blocking & Sightlines",
                "q": f"Directing an ensemble showcase as a {pos_lbl}, how do you block 12 performers on a tight stage so every dancer stays visible?",
                "focus": "Window Spacing · Vertical Levels · 8-Count Paths",
                "keywords": ["window", "sightline", "levels", "count", "downstage", "transition"],
                "tips": ["Stagger lines cleanly into window formations across floor/mid/high levels.", "Map travel transitions to musical 8-counts."],
            },
            {
                "topic": "Cue Sheets & Technical Production",
                "q": "Walk through how you structure a live master cue sheet synchronizing sound tracks, `Tala`/`Laya` tempo shifts, and lighting blackouts.",
                "focus": "Timestamps · Channel B Audio · Wing Crossovers",
                "keywords": ["cue", "tala", "laya", "lighting", "backup", "crossover"],
                "tips": ["Align lighting cues to exact timestamps and `Sam` resolutions.", "Maintain dark silent crossovers and a hot audio backup channel."],
            },
            {
                "topic": "Rehearsal Cleanup & Sound Balance",
                "q": "When live percussion feeds back on stage or timing drifts 10 days before premiere, how do you troubleshoot both?",
                "focus": "Tempo Layering · Monitor Angles & EQ",
                "keywords": ["tempo", "bols", "rehearsal", "feedback", "monitor", "mic"],
                "tips": ["Drill fast rhythmic phrases at 70% tempo with spoken counts.", "Adjust monitor null angles and EQ notch feedback frequencies."],
            },
        ]
    else:
        bank = [
            {
                "topic": "System Scalability & Rate Limiting",
                "q": f"For a {pos_lbl} role at {comp_lbl}, design a distributed API rate limiter handling 10k req/min per user across stateless servers.",
                "focus": "Redis Atomic Ops · Sliding Window / Token Bucket",
                "keywords": ["redis", "token", "sliding", "atomic", "lua", "ttl"],
                "tips": ["Avoid boundary bursts of fixed-window counters.", "Use atomic Redis Lua operations with graceful timeout fallback."],
            },
            {
                "topic": "Database Indexing & Latency",
                "q": "A 20M-row table slows down sharply on user-scoped date-range queries. How do you profile and speed it up?",
                "focus": "EXPLAIN ANALYZE · Composite Indexing",
                "keywords": ["explain", "index", "composite", "scan", "cardinality", "partition"],
                "tips": ["Verify query plan with EXPLAIN ANALYZE.", "Order equality column before range column in a composite index."],
            },
            {
                "topic": "Failure Isolation & Security",
                "q": "How do you secure authentication tokens and prevent cascading failures when a downstream dependency slows down?",
                "focus": "Timeouts · Circuit Breakers · Least-Privilege RBAC",
                "keywords": ["timeout", "circuit", "retry", "rbac", "token", "fallback"],
                "tips": ["Enforce strict timeouts, jittered backoff, and circuit breakers.", "Validate roles and token expiry server-side on every protected endpoint."],
            },
        ]

    # Add a 4th role-grounded deep-dive + 5th personalized resume project/skill/achievement question
    skills = [
        (s.get("name") if isinstance(s, dict) else str(s))
        for s in (safe_prof.get("skills") or [])
    ]
    top_skill = skills[0] if skills else pos_lbl
    projects = safe_prof.get("projects") or []
    achievements = safe_prof.get("achievements") or []

    if projects and isinstance(projects[0], dict):
        pr_title = projects[0].get("title") or "your flagship project"
        pr_stack = ", ".join(projects[0].get("stack") or []) or top_skill
        bank.append({
            "topic": "Resume Project Architecture Deep-Dive",
            "q": f"On your resume you built '{pr_title}' ({pr_stack}). What was the toughest bottleneck or trade-off you solved for a {pos_lbl} standard?",
            "focus": "Architecture Trade-Off · Bottleneck Metrics",
            "keywords": ["trade-off", "bottleneck", "metric", "architecture", "test", "scale"],
            "tips": ["Explain why you chose that approach over alternatives.", "Cite measurable before/after results and edge cases."],
        })
    elif achievements:
        bank.append({
            "topic": "Achievement Proof Deep-Dive",
            "q": f"Tell me the exact technical or analytical approach behind your achievement: '{str(achievements[0])[:110]}'. How would you apply it as a {pos_lbl}?",
            "focus": "Problem Solving · Transferable Impact",
            "keywords": ["approach", "metric", "validation", "trade-off", "result", "impact"],
            "tips": ["Break down your individual execution step by step.", "Connect lessons learned directly to the target position."],
        })

    bank.append({
        "topic": f"Core {top_skill} Application",
        "q": f"If you join {comp_lbl} as {pos_lbl} next week, how would you apply {top_skill} to audit quality, catch silent errors early, and document your work?",
        "focus": "Validation Checks · Monitoring & Documentation",
        "keywords": ["validation", "monitor", "edge", "audit", "test", "metric"],
        "tips": ["Describe concrete sanity checks, automated tests, or alerts.", "Mention measurable acceptance criteria."],
    })

    out: list[dict[str, Any]] = []
    for idx, item in enumerate(bank[: max(1, min(6, count))]):
        out.append({
            "id": f"ai-pos-{idx + 1}",
            "sector": sector,
            "position": pos_lbl,
            "topic": item["topic"],
            "q": item["q"],
            "focus": item["focus"],
            "keywords": item["keywords"],
            "tips": item["tips"],
        })
    return out


def generate_interview_questions(
    position: str = "",
    company: str = "",
    sector: str = "Auto",
    target_jd: str = "",
    profile: Optional[dict[str, Any]] = None,
    count: int = 5,
    provider: str = "auto",
    user_id: Optional[int] = None,
) -> dict[str, Any]:
    """Generate position-specific technical viva questions grounded in JD & candidate profile."""
    clean_prof = profile or {}
    safe_prof = redact_pii_from_profile(clean_prof)
    semantic = analyze_jd_semantic(
        target_jd=f"{position} {target_jd}",
        profile=clean_prof,
        sector=sector,
    )
    resolved_sector = semantic["sector_detected"]
    clean_pos = (position or "").strip() or f"{resolved_sector} Specialist"
    clean_comp = (company or "").strip() or "the hiring team"

    system_msg = (
        "You are AMPRIORA Technical Interview Panelist across Tech, Banking/CA, Sports, and Dance & Arts. "
        "Return ONLY valid JSON: {\"sector_detected\": \"...\", \"position\": \"...\", "
        "\"questions\": [{\"id\": \"ai-pos-1\", \"sector\": \"...\", \"position\": \"...\", "
        "\"topic\": \"short topic\", \"q\": \"clear practical technical question tailored strictly to this position\", "
        "\"focus\": \"key rubric focus\", \"keywords\": [\"5-6 lowercase technical evaluation terms\"], "
        "\"tips\": [\"2 concise interviewer checklist points\"]}]}. "
        "Do NOT generate generic HR questions. Tailor every question strictly to the requested position, JD, and candidate's real projects/skills."
    )
    skills_str = ", ".join(
        f"{s.get('name') if isinstance(s, dict) else s}" for s in (safe_prof.get("skills") or [])[:12]
    )
    proj_str = "; ".join(
        f"{pr.get('title')} ({', '.join(pr.get('stack') or [])})"
        for pr in (safe_prof.get("projects") or [])[:3]
        if isinstance(pr, dict)
    )
    ach_str = "; ".join(str(a) for a in (safe_prof.get("achievements") or [])[:3])
    user_msg = (
        f"Generate {max(3, min(6, int(count)))} position-specific technical interview questions.\n"
        f"- Position: {clean_pos}\n"
        f"- Company: {clean_comp}\n"
        f"- Sector: {resolved_sector}\n"
        f"- Target JD: {redact_pii_text(target_jd)[:1200]}\n"
        f"- Candidate Skills: {skills_str or 'General'}\n"
        f"- Candidate Projects: {proj_str or 'None'}\n"
        f"- Candidate Achievements: {ach_str or 'None'}"
    )

    req_provider = (provider or "auto").strip().lower()
    provider_used = "stage2-position-generator"
    model_used = "ampriora-position-viva-v1"
    errors: list[str] = []
    parsed: Optional[dict[str, Any]] = None

    for target in _provider_order(req_provider):
        try:
            if target == "gemini":
                parsed, model_used = _call_gemini_json(user_msg, system_text=system_msg)
                provider_used = "gemini"
                break
            if target == "grok":
                parsed, provider_used, model_used = _call_grok_json(user_msg, system_text=system_msg)
                break
        except Exception as exc:
            errors.append(str(exc))

    questions: list[dict[str, Any]] = []
    if parsed and isinstance(parsed.get("questions"), list):
        for idx, q in enumerate(parsed["questions"][:6]):
            if not isinstance(q, dict) or not q.get("q"):
                continue
            questions.append({
                "id": str(q.get("id") or f"ai-pos-{idx + 1}"),
                "sector": str(q.get("sector") or resolved_sector),
                "position": str(q.get("position") or clean_pos),
                "topic": str(q.get("topic") or f"{clean_pos} Scenario"),
                "q": str(q["q"]).strip(),
                "focus": str(q.get("focus") or "Technical Depth & Trade-offs"),
                "keywords": [str(k).lower() for k in (q.get("keywords") or [])[:7] if str(k).strip()],
                "tips": [str(t) for t in (q.get("tips") or [])[:4] if str(t).strip()],
            })

    if not questions:
        questions = _build_position_fallback_questions(
            position=clean_pos,
            sector=resolved_sector,
            company=clean_comp,
            safe_prof=safe_prof,
            count=count,
        )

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
                "interview_questions",
                req_provider,
                provider_used,
                model_used,
                f"pos={clean_pos} company={clean_comp} sector={resolved_sector}"[:480],
                "fallback" if provider_used == "stage2-position-generator" else "ok",
            ),
        )
    except Exception:
        pass

    return {
        "sector_detected": resolved_sector,
        "position": clean_pos,
        "company": clean_comp,
        "questions": questions,
        "pii_redacted": True,
        "provider_used": provider_used,
        "model_used": model_used,
        "errors": errors,
    }
