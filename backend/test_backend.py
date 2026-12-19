"""Automated verification suite for AMPRIORA Python backend, SQL schema, security, and AI router."""

from __future__ import annotations

import asyncio
import json
import sys
from pathlib import Path
from unittest.mock import patch

BACKEND_DIR = Path(__file__).resolve().parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import ai_service  # noqa: E402
import config  # noqa: E402
import database  # noqa: E402
import main as app_main  # noqa: E402
import security  # noqa: E402


async def _asgi_call(
    app,
    method: str,
    path: str,
    json_body=None,
    headers: dict | None = None,
    raw_body: bytes | None = None,
):
    raw_headers = []
    if raw_body is not None:
        body_bytes = raw_body
        raw_headers.append((b"content-length", str(len(body_bytes)).encode("ascii")))
    elif json_body is not None:
        body_bytes = json.dumps(json_body).encode("utf-8")
        raw_headers.append((b"content-type", b"application/json"))
        raw_headers.append((b"content-length", str(len(body_bytes)).encode("ascii")))
    else:
        body_bytes = b""

    for k, v in (headers or {}).items():
        raw_headers.append((k.lower().encode("latin-1"), str(v).encode("latin-1")))

    clean_path, _, qs = path.partition("?")
    scope = {
        "type": "http",
        "asgi": {"version": "3.0"},
        "http_version": "1.1",
        "method": method.upper(),
        "scheme": "http",
        "path": clean_path,
        "raw_path": clean_path.encode("ascii"),
        "query_string": qs.encode("ascii"),
        "root_path": "",
        "headers": raw_headers,
        "client": ("127.0.0.1", 50000),
        "server": ("127.0.0.1", 8000),
    }

    sent_once = False
    status_code = 500
    chunks: list[bytes] = []

    async def receive():
        nonlocal sent_once
        if not sent_once:
            sent_once = True
            return {"type": "http.request", "body": body_bytes, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        nonlocal status_code
        if message["type"] == "http.response.start":
            status_code = int(message["status"])
        elif message["type"] == "http.response.body":
            chunks.append(message.get("body", b""))

    await app(scope, receive, send)
    text = b"".join(chunks).decode("utf-8", errors="replace")
    parsed = None
    try:
        parsed = json.loads(text)
    except Exception:
        pass
    return {"status": status_code, "text": text, "json": parsed}


def asgi_req(method: str, path: str, json_body=None, headers: dict | None = None, raw_body: bytes | None = None):
    return asyncio.run(
        _asgi_call(app_main.app, method, path, json_body=json_body, headers=headers, raw_body=raw_body)
    )


def test_config_and_ai_routing() -> None:
    print("1. Testing config.py safe parsing and Gemini + Groq/Grok flavor detection...")
    assert config._safe_int("python -m uvicorn main:app", 3306) == 3306
    assert config._safe_int("3307", 3306) == 3307

    orig_grok_key = config.settings.GROK_API_KEY
    orig_grok_url = config.settings.GROK_BASE_URL
    orig_grok_model = config.settings.GROK_MODEL
    try:
        config.settings.GROK_API_KEY = "gsk_test_groq_key"
        config.settings.GROK_BASE_URL = ""
        config.settings.GROK_MODEL = ""
        assert config.settings.grok_flavor == "groq"
        assert "api.groq.com" in config.settings.resolved_grok_endpoint

        config.settings.GROK_API_KEY = "xai-test-grok-key"
        assert config.settings.grok_flavor == "grok"
        assert "api.x.ai" in config.settings.resolved_grok_endpoint
    finally:
        config.settings.GROK_API_KEY = orig_grok_key
        config.settings.GROK_BASE_URL = orig_grok_url
        config.settings.GROK_MODEL = orig_grok_model

    print("   PASS: Config safety and Groq/Grok auto-detection verified.")

    import os as _os
    with patch.dict(
        _os.environ,
        {"MYSQL_HOST": "gateway01.ap-southeast-1.prod.aws.tidbcloud.com", "MYSQL_PORT": "4000", "MYSQL_SSL": "", "RENDER_EXTERNAL_URL": "https://ampriora.onrender.com"},
        clear=False,
    ):
        cloud_cfg = config.Settings()
        assert cloud_cfg.MYSQL_SSL is True
        assert "https://ampriora.onrender.com" in cloud_cfg.CORS_ORIGINS
    with patch.object(config.settings, "MYSQL_SSL", True):
        assert "ssl" in database._ssl_connect_kwargs()
    print("   PASS: Cloud MySQL SSL & Render CORS auto-detection verified.")


def test_security_hashing() -> None:
    print("2. Testing PBKDF2 password hashing and constant-time verification...")
    hashed = security.hash_password("AmprioraTest#2026")
    assert hashed.startswith("pbkdf2_sha256$")
    assert security.verify_password("AmprioraTest#2026", hashed) is True
    assert security.verify_password("wrong-password", hashed) is False
    print("   PASS: PBKDF2 hashing verified.")


def test_schema_sql_structure() -> None:
    print("3. Testing schema.sql structure and required tables...")
    sql_text = (BACKEND_DIR / "schema.sql").read_text(encoding="utf-8")
    required_tables = [
        "users",
        "auth_sessions",
        "student_profiles",
        "user_skills",
        "profile_items",
        "dream_tracks",
        "roadmap_progress",
        "assessment_records",
        "opportunities",
        "opportunity_actions",
        "sprint_submissions",
        "speech_sessions",
        "interview_records",
        "community_posts",
        "direct_messages",
        "mentor_sessions",
        "mentor_mentees",
        "mentor_assignments",
        "admin_announcements",
        "ai_request_logs",
        "ai_resume_feedback",
        "community_comments",
        "custom_sprints",
    ]
    for tbl in required_tables:
        assert f"CREATE TABLE IF NOT EXISTS {tbl}" in sql_text, f"Missing table: {tbl}"
    print(f"   PASS: All {len(required_tables)} SQL tables verified in schema.sql.")


def test_ai_failover_and_offline_fallback() -> None:
    print("4. Testing AI failover (Gemini -> Groq) and offline fallback...")
    orig_gem = config.settings.GEMINI_API_KEY
    orig_grok = config.settings.GROK_API_KEY
    try:
        config.settings.GEMINI_API_KEY = "AIzaTest"
        config.settings.GROK_API_KEY = "gsk_Test"
        with patch.object(ai_service, "call_gemini", side_effect=RuntimeError("Quota 429")), patch.object(
            ai_service, "call_grok", return_value=("Use STAR bullets with latency metrics.", "groq", "llama-3.3-70b-versatile")
        ):
            res = ai_service.generate_ai_response("Help with my Google SWE interview", mode="interview_hr", provider="auto")
            assert res["provider_used"] == "groq"
            assert "STAR bullets" in res["reply"]
            assert len(res["errors"]) == 1

        config.settings.GEMINI_API_KEY = ""
        config.settings.GROK_API_KEY = ""
        res2 = ai_service.generate_ai_response("How do I hit 100% readiness?", mode="dream_track", provider="auto", context="Candidate: Bharat | Skills: Python (75%) | Target: Microsoft - Web Developer (70% fit)")
        assert res2["provider_used"] == "offline-fallback"
        assert "7-Day Career Roadmap" in res2["reply"] and "Microsoft" in res2["reply"]

        res3 = ai_service.generate_ai_response("tell me about myself", mode="interview_hr", provider="gemini", context="Candidate: Bharat Agrawal | Skills: Python (75%), React (80%) | Target: Google - Data analyst (45% fit)")
        assert res3["provider_used"] == "offline-fallback"
        assert "Bharat Agrawal" in res3["reply"] and "Present" in res3["reply"] and "Future Fit" in res3["reply"]
    finally:
        config.settings.GEMINI_API_KEY = orig_gem
        config.settings.GROK_API_KEY = orig_grok
    print("   PASS: Dual-provider AI failover and offline fallback verified.")


def test_fastapi_routes_and_security_rules() -> None:
    print("5. Testing FastAPI endpoints, Admin portal blocks, and role RBAC...")
    # Admin must NEVER be allowed via public login or signup
    r_admin_login = asgi_req(
        "POST",
        "/api/auth/login",
        json_body={"email": "admin@ampriora.io", "password": "any", "role": "admin"},
    )
    assert r_admin_login["status"] == 403

    r_admin_signup = asgi_req(
        "POST",
        "/api/auth/signup",
        json_body={"name": "Fake Admin", "email": "fake@ampriora.io", "password": "pass", "role": "admin"},
    )
    assert r_admin_signup["status"] == 403

    # Student account must be rejected if attempting login via Mentor role tab
    with patch(
        "routes.auth.fetch_one",
        return_value={"id": 1, "name": "Aarav", "email": "a@b.com", "password_hash": security.hash_password("pass123"), "role": "student", "status": "active"},
    ):
        r_mismatch = asgi_req(
            "POST",
            "/api/auth/login",
            json_body={"email": "a@b.com", "password": "pass123", "role": "mentor"},
        )
        assert r_mismatch["status"] == 403

    # Mentor signup must persist role='mentor'
    with patch("routes.auth.fetch_one", return_value=None), patch("routes.auth.execute", return_value=9), patch(
        "routes.auth.create_session_token", return_value="mentor-tok"
    ):
        r_mentor_signup = asgi_req(
            "POST",
            "/api/auth/signup",
            json_body={"name": "Dr. Kavya", "email": "kavya@mentor.io", "password": "pass123", "role": "mentor", "headline": "VP Credit"},
        )
        assert r_mentor_signup["status"] == 201
        assert r_mentor_signup["json"]["user"]["role"] == "mentor"

    # Student token must be rejected from posting jobs/opportunities and admin endpoints
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 1, "name": "Aarav", "email": "a@b.com", "role": "student", "status": "active", "token": "tok"},
    ):
        r_opp_student = asgi_req(
            "POST",
            "/api/opportunities",
            headers={"Authorization": "Bearer tok"},
            json_body={"type": "Job", "title": "Analyst", "org": "HDFC Bank"},
        )
        assert r_opp_student["status"] == 403

        r_admin_overview = asgi_req("GET", "/api/admin/overview", headers={"Authorization": "Bearer tok"})
        assert r_admin_overview["status"] == 403

        with patch("routes.student.fetch_one", return_value={"user_id": 1, "handle": "aarav"}), patch(
            "routes.student.fetch_all", return_value=[]
        ), patch("routes.student.execute", return_value=1):
            r_sync = asgi_req(
                "POST",
                "/api/profile/sync",
                headers={"Authorization": "Bearer tok"},
                json_body={
                    "name": "Aarav",
                    "headline": "Builder",
                    "skills": [{"name": "Python", "level": 80, "category": "Tech", "verified": True}],
                    "items": [{"item_type": "project", "title": "Loan Audit", "subtitle": "Python, SQL"}],
                },
            )
            assert r_sync["status"] == 200 and r_sync["json"]["ok"] is True

            r_boot = asgi_req("GET", "/api/state/bootstrap", headers={"Authorization": "Bearer tok"})
            assert r_boot["status"] == 200
            assert r_boot["json"]["user"]["email"] == "a@b.com"
            assert "opportunities" in r_boot["json"]

    # Unverified pending mentor must be blocked from posting public opportunities
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 22, "name": "Pending Mentor", "email": "pm@gmail.com", "role": "mentor", "status": "active", "token": "ptok"},
    ), patch("routes.platform.fetch_one", return_value={"links_json": '{"verification_status": "pending"}'}):
        r_opp_pending = asgi_req(
            "POST",
            "/api/opportunities",
            headers={"Authorization": "Bearer ptok"},
            json_body={"type": "Job", "title": "Unverified Role", "org": "FakeCo"},
        )
        assert r_opp_pending["status"] == 403

    # Admin can verify a mentor & comment endpoint persists
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 3, "name": "Admin", "email": "admin@ampriora.io", "role": "admin", "status": "active", "token": "atok"},
    ), patch("routes.platform.fetch_one", return_value={"user_id": 22, "links_json": '{"verification_status": "pending"}'}), patch(
        "routes.platform.execute", return_value=1
    ):
        r_verify_m = asgi_req(
            "PATCH",
            "/api/admin/mentors/22/verify",
            headers={"Authorization": "Bearer atok"},
            json_body={"verification_status": "verified"},
        )
        assert r_verify_m["status"] == 200 and r_verify_m["json"]["verification_status"] == "verified"

    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 1, "name": "Aarav", "email": "a@b.com", "role": "student", "status": "active", "token": "tok"},
    ), patch("routes.platform.execute", return_value=5):
        r_cmt = asgi_req(
            "POST",
            "/api/community/posts/1/comment",
            headers={"Authorization": "Bearer tok"},
            json_body={"comment_text": "Helpful benchmark!"},
        )
        assert r_cmt["status"] == 201 and r_cmt["json"]["ok"] is True

    # Public reset-password enforces registered name match & blocks admin
    r_rp_admin = asgi_req(
        "POST",
        "/api/auth/reset-password",
        json_body={"email": "admin@ampriora.io", "registered_name": "Platform Administrator", "role": "admin", "new_password": "NewPass#123"},
    )
    assert r_rp_admin["status"] == 403

    with patch("routes.auth.fetch_one", return_value={"id": 1, "name": "Bharat Agrawal", "role": "student", "status": "active"}), patch(
        "routes.auth.execute", return_value=1
    ):
        r_rp_bad_name = asgi_req(
            "POST",
            "/api/auth/reset-password",
            json_body={"email": "bharat@college.edu", "registered_name": "Wrong Person", "role": "student", "new_password": "NewPass#123"},
        )
        assert r_rp_bad_name["status"] == 401

        r_rp_ok = asgi_req(
            "POST",
            "/api/auth/reset-password",
            json_body={"email": "bharat@college.edu", "registered_name": "Bharat Agrawal", "role": "student", "new_password": "NewPass#123"},
        )
        assert r_rp_ok["status"] == 200 and r_rp_ok["json"]["ok"] is True

    # Mentor token can post an opportunity & sector auto-detects Banking
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 2, "name": "Dr. Meera", "email": "m@b.com", "role": "mentor", "status": "active", "token": "mtok"},
    ), patch("routes.platform.execute", return_value=1):
        r_opp_mentor = asgi_req(
            "POST",
            "/api/opportunities",
            headers={"Authorization": "Bearer mtok"},
            json_body={"type": "Internship", "title": "Credit Risk Analyst", "org": "HDFC Bank", "req_skills": ["KYC", "Credit Risk"]},
        )
        assert r_opp_mentor["status"] == 201
        assert r_opp_mentor["json"]["sector"] == "Banking"

        with patch("routes.platform.fetch_one", return_value={"user_id": 2}):
            r_m_prof = asgi_req(
                "PUT",
                "/api/mentor/profile",
                headers={"Authorization": "Bearer mtok"},
                json_body={"name": "Dr. Meera", "title": "VP Credit", "domain": "Banking", "expertise": ["KYC", "Credit"]},
            )
            assert r_m_prof["status"] == 200 and r_m_prof["json"]["ok"] is True

        r_mentee = asgi_req(
            "POST",
            "/api/mentor/mentees",
            headers={"Authorization": "Bearer mtok"},
            json_body={"student_name": "Riya", "sector": "Banking", "target_role": "Analyst"},
        )
        assert r_mentee["status"] == 201

        r_assign = asgi_req(
            "POST",
            "/api/mentor/assignments",
            headers={"Authorization": "Bearer mtok"},
            json_body={"student_name": "Riya", "assignment_type": "sprint", "sector": "Banking", "title": "KYC Audit"},
        )
        assert r_assign["status"] == 201

    # Public/shared GET /api/opportunities parses req_skills_json for all students
    with patch(
        "routes.platform.fetch_all",
        return_value=[{"id": "opp-9", "title": "Audit Intern", "org": "SBI", "opp_type": "Internship", "sector": "Banking", "req_skills_json": '["KYC","SQL"]'}],
    ):
        r_opps = asgi_req("GET", "/api/opportunities")
        assert r_opps["status"] == 200
        assert r_opps["json"]["opportunities"][0]["reqSkills"] == ["KYC", "SQL"]

    # AI coach endpoint works cleanly
    with patch.object(config.settings, "GEMINI_API_KEY", ""), patch.object(config.settings, "GROK_API_KEY", ""):
        r_ai = asgi_req(
            "POST",
            "/api/ai/coach",
            json_body={"mode": "career_coach", "prompt": "Review my Python study plan", "provider": "auto"},
        )
        assert r_ai["status"] == 200
        assert "reply" in r_ai["json"]

    # Health endpoint works cleanly
    with patch.object(app_main, "check_connection", return_value={"connected": True, "version": "8.4.0", "database": "ampriora", "tables": 18}):
        r_health = asgi_req("GET", "/api/health")
        assert r_health["status"] == 200
        assert r_health["json"]["status"] == "ok"

    # Static frontend root serves loading.html first (which transitions to index.html?reveal=1)
    r_root = asgi_req("GET", "/")
    assert r_root["status"] == 200
    assert "AMPRIORA — Loading Experience" in r_root["text"]
    assert "index.html?reveal=1" in r_root["text"]

    r_index = asgi_req("GET", "/index.html")
    assert r_index["status"] == 200
    assert "AMPRIORA" in r_index["text"]

    r_policies = asgi_req("GET", "/policies.html")
    assert r_policies["status"] == 200
    assert "Trust, Legal &amp; Policies Center" in r_policies["text"]
    assert "grievance@ampriora.io" in r_policies["text"]

    print("   PASS: FastAPI routes, Admin security block, RBAC, AI coach, and static serving verified.")


def test_resume_ai_stage1_stage2() -> None:
    print("6. Testing Stage 1 + Stage 2 AI Resume Builder (RAG exemplars, semantic JD match & JSON package)...")
    import resume_ai

    sample_profile = {
        "headline": "Backend Student",
        "bio": "CS undergrad building web tools",
        "skills": [{"name": "React.js"}, {"name": "Kubernetes"}, {"name": "FastAPI"}],
        "experience": [
            {
                "role": "Backend Intern",
                "org": "FinEdge",
                "period": "Summer 2026",
                "bullets": ["Worked on backend APIs and KYC verification queries."],
            }
        ],
        "projects": [
            {"title": "Order Queue", "stack": ["Python", "Redis"], "impact": "Helped build caching layer"}
        ],
    }

    # Semantic matching across synonyms: React.js <-> reactjs, Kubernetes <-> k8s
    sem = resume_ai.analyze_jd_semantic(
        target_jd="Seeking engineer skilled in reactjs, k8s, python, and postgresql.",
        profile=sample_profile,
        sector="Auto",
    )
    assert sem["sector_detected"] == "Tech"
    assert "React / Frontend UI" in sem["matched_keywords"]
    assert "Cloud & DevOps" in sem["matched_keywords"]
    assert "SQL & Databases" in sem["missing_keywords"]
    assert sem["semantic_ats_score"] == 75

    # Stage 2 RAG retrieval picks Banking KYC exemplar for Banking JD & Arts for Dance
    bank_ex = resume_ai.retrieve_resume_examples("Banking", "Credit risk underwriting and KYC compliance", "Credit Analyst")
    assert bank_ex[0]["id"] == "banking-risk-kyc"
    arts_ex = resume_ai.retrieve_resume_examples("Dance & Arts", "Contemporary choreography and stage lighting", "Choreographer")
    assert arts_ex[0]["sector"] == "Dance & Arts"

    # FastAPI /api/ai/resume-analyze-jd
    r_jd = asgi_req(
        "POST",
        "/api/ai/resume-analyze-jd",
        json_body={"target_jd": "Credit risk underwriting & KYC compliance with Excel DCF", "sector": "Banking", "profile": {"skills": [{"name": "KYC"}]}},
    )
    assert r_jd["status"] == 200
    assert "KYC / AML & Regulatory Compliance" in r_jd["json"]["matched_keywords"]
    assert "Financial Modeling & Valuation" in r_jd["json"]["missing_keywords"]

    # FastAPI /api/ai/resume-build in offline deterministic Stage 2 mode
    with patch.object(config.settings, "GEMINI_API_KEY", ""), patch.object(config.settings, "GROK_API_KEY", ""):
        r_build = asgi_req(
            "POST",
            "/api/ai/resume-build",
            json_body={
                "target_jd": "Python FastAPI microservices with Redis and SQL",
                "target_role": "Backend Engineer",
                "target_company": "Razorpay",
                "sector": "Tech",
                "profile": sample_profile,
            },
        )
        assert r_build["status"] == 200
        body = r_build["json"]
        assert body["provider_used"] == "stage2-deterministic"
        assert len(body["bullet_rewrites"]) >= 2
        assert "[add metric" in body["bullet_rewrites"][0]["improved"]  # zero fabrication check
        assert len(body["retrieved_examples_used"]) == 4

    # Mocked live Gemini JSON response through /api/ai/resume-build
    mock_gemini_json = {
        "sector_detected": "Tech",
        "headline": "Backend Engineer · Python, FastAPI & Kubernetes",
        "summary": "CS undergrad experienced with FastAPI APIs, React.js interfaces, and Kubernetes deployments.",
        "bullet_rewrites": [
            {
                "source_type": "experience",
                "source_index": 0,
                "bullet_index": 0,
                "original": "Worked on backend APIs and KYC verification queries.",
                "improved": "Engineered backend REST APIs and KYC verification queries, reducing [add metric] response latency.",
                "rationale": "Stronger XYZ verb without inventing numbers",
            }
        ],
        "missing_keywords": ["SQL & Databases"],
        "ats_warnings": ["Replace [add metric] with actual p95 improvement."],
    }
    with patch.object(config.settings, "GEMINI_API_KEY", "AIzaMockKey123456"), patch.object(
        resume_ai, "_call_gemini_json", return_value=(mock_gemini_json, "gemini-2.5-flash")
    ):
        r_live = asgi_req(
            "POST",
            "/api/ai/resume-build",
            json_body={
                "target_jd": "Python FastAPI and SQL",
                "target_role": "Backend Engineer",
                "target_company": "Razorpay",
                "sector": "Auto",
                "provider": "gemini",
                "profile": sample_profile,
            },
        )
        assert r_live["status"] == 200
        assert r_live["json"]["provider_used"] == "gemini"
        assert r_live["json"]["headline"] == "Backend Engineer · Python, FastAPI & Kubernetes"
        assert len(r_live["json"]["bullet_rewrites"]) == 1

    print("   PASS: Stage 1 + Stage 2 AI Resume Builder (RAG, Semantic JD, Zero-Fabrication & Gemini JSON) verified.")


def test_ai_stage3_stage4_and_guardrails() -> None:
    print("7. Testing Stage 3-4 AI (DPDP PII Redaction, Vector RAG, Readability/Cliches, Cover Note, SFT Dataset & Rate Limit)...")
    import ai_guardrails
    import resume_ai
    import train_resume_pipeline

    ai_guardrails.reset_rate_limits()

    # DPDP PII Redaction leaves real metrics intact while scrubbing emails & phone numbers
    raw_prof = {
        "name": "Aarav Sharma",
        "email": "aarav@iitb.ac.in",
        "phone": "+91 9876543210",
        "location": "Mumbai, India",
        "headline": "Backend Lead | contact aarav@iitb.ac.in | +91 9876543210",
        "bio": "Cut latency 42% in 2026; hardworking team player.",
        "experience": [
            {"role": "Intern", "org": "FinEdge", "bullets": ["Worked on APIs and team player onboarding in 2026."]}
        ],
        "achievements": ["Won Smart India Hackathon using PostgreSQL and Docker; contact aarav@iitb.ac.in"],
    }
    redacted = ai_guardrails.redact_pii_from_profile(raw_prof)
    assert redacted["name"] == "[CANDIDATE]"
    assert "[REDACTED_EMAIL]" in redacted["headline"] and "[REDACTED_PHONE]" in redacted["headline"]
    assert "[REDACTED_EMAIL]" in redacted["achievements"][0]
    assert "42%" in redacted["bio"] and "2026" in redacted["bio"]

    # Achievements included in Semantic JD Match, ATS Readability & Deterministic Rewrites
    ach_sem = resume_ai.analyze_jd_semantic("Seeking PostgreSQL and Docker skills", raw_prof, "Tech")
    assert "SQL & Databases" in ach_sem["matched_keywords"] and "Cloud & DevOps" in ach_sem["matched_keywords"]
    with patch.object(config.settings, "GEMINI_API_KEY", ""), patch.object(config.settings, "GROK_API_KEY", ""):
        ach_pkg = resume_ai.generate_resume_package(raw_prof, target_jd="PostgreSQL Docker APIs", sector="Tech")
        assert any(rw["source_type"] == "achievement" for rw in ach_pkg["bullet_rewrites"])

    # ATS Readability & Cliche Scanner
    read = resume_ai.analyze_ats_readability(raw_prof)
    assert "hardworking" in read["cliches_found"] and "team player" in read["cliches_found"]
    assert read["weak_openers_count"] == 1
    assert read["one_page_fit"] is True

    # Vector Cosine RAG picks Quant Treasury for fixed income / Monte Carlo query
    quant_ex = resume_ai.retrieve_resume_examples("Banking", "Duration convexity VaR fixed income stress testing", "Quant Analyst", limit=3)
    assert quant_ex[0]["id"] == "banking-quant-treasury"

    # Cover Note / Cold DM endpoint (offline deterministic)
    with patch.object(config.settings, "GEMINI_API_KEY", ""), patch.object(config.settings, "GROK_API_KEY", ""):
        r_cover = asgi_req(
            "POST",
            "/api/ai/cover-note",
            json_body={
                "target_jd": "Python FastAPI microservices and Redis caching",
                "target_role": "Backend Engineer",
                "target_company": "Razorpay",
                "sector": "Tech",
                "tone": "recruiter_dm",
                "verified_proofs": ["AMPRIORA Proctored Python: 92%"],
                "profile": raw_prof,
            },
        )
        assert r_cover["status"] == 200
        assert r_cover["json"]["pii_redacted"] is True
        assert "Razorpay" in r_cover["json"]["message"]
        assert "Proctored Python" in r_cover["json"]["message"]

    # Feedback recording (with DB mock)
    with patch("database.execute", return_value=1):
        r_fb = asgi_req(
            "POST",
            "/api/ai/resume-feedback",
            json_body={
                "action": "accepted",
                "original_text": "Worked on APIs (email: aarav@iitb.ac.in)",
                "suggested_text": "Engineered REST APIs with Redis caching, cutting latency [add metric].",
                "sector": "Tech",
                "target_role": "Backend Engineer",
            },
        )
        assert r_fb["status"] == 200 and r_fb["json"]["pii_redacted"] is True

    # Dataset export RBAC: student rejected (403), mentor allowed (200) & validates cleanly
    with patch("security.resolve_user_from_token", return_value={"id": 1, "name": "Stu", "email": "s@b.com", "role": "student", "status": "active", "token": "st"}):
        r_ds_stu = asgi_req("GET", "/api/ai/resume-dataset", headers={"Authorization": "Bearer st"})
        assert r_ds_stu["status"] == 403

    with patch("security.resolve_user_from_token", return_value={"id": 2, "name": "Men", "email": "m@b.com", "role": "mentor", "status": "active", "token": "mt"}):
        r_ds_men = asgi_req("GET", "/api/ai/resume-dataset?fmt=jsonl", headers={"Authorization": "Bearer mt"})
        assert r_ds_men["status"] == 200
        lines = [ln for ln in r_ds_men["text"].strip().splitlines() if ln.strip()]
        assert len(lines) >= 20
        ok, _ = train_resume_pipeline.validate_sft_example(json.loads(lines[0]))
        assert ok

    # Per-user / IP Rate Limiter enforcement (returns 429 once limit reached)
    ai_guardrails.reset_rate_limits()
    from fastapi import HTTPException

    for _ in range(3):
        ai_guardrails.enforce_ai_rate_limit(user={"id": 99}, scope="test_scope", max_requests=3, window_seconds=60)
    try:
        ai_guardrails.enforce_ai_rate_limit(user={"id": 99}, scope="test_scope", max_requests=3, window_seconds=60)
        raise AssertionError("Expected HTTPException 429 when rate limit exceeded")
    except HTTPException as exc:
        assert exc.status_code == 429
    ai_guardrails.reset_rate_limits()

    print("   PASS: Stage 3-4 AI (PII Redaction, Vector RAG, ATS Readability, Cover DM, SFT Export & Rate Limit) verified.")


def test_position_interview_questions() -> None:
    print("8. Testing AI Position-Specific Technical Interview Question Generator...")
    import ai_guardrails
    import resume_ai

    ai_guardrails.reset_rate_limits()
    prof = {
        "name": "Krishna Test",
        "email": "krishna@test.edu",
        "skills": [{"name": "SQL"}, {"name": "Python"}, {"name": "Tableau"}],
        "projects": [{"title": "Customer Churn Tracker", "stack": ["SQL", "Python"], "impact": "Identified 14% drop-off"}],
    }

    with patch.object(config.settings, "GEMINI_API_KEY", ""), patch.object(config.settings, "GROK_API_KEY", ""):
        r_da = asgi_req(
            "POST",
            "/api/ai/interview-questions",
            json_body={
                "position": "Data Analyst",
                "company": "Google",
                "sector": "Tech",
                "target_jd": "SQL window functions, cohort funnel analysis, and A/B testing.",
                "count": 5,
                "profile": prof,
            },
        )
        assert r_da["status"] == 200
        d = r_da["json"]
        assert d["pii_redacted"] is True
        assert d["provider_used"] == "stage2-position-generator"
        assert len(d["questions"]) == 5
        assert any("Customer Churn Tracker" in q["q"] for q in d["questions"])

        r_ca = asgi_req(
            "POST",
            "/api/ai/interview-questions",
            json_body={"position": "CA Audit Associate", "company": "Deloitte", "sector": "Banking", "count": 4, "profile": prof},
        )
        assert r_ca["status"] == 200
        assert any("gstr" in q["q"].lower() or "ind as" in q["q"].lower() for q in r_ca["json"]["questions"])

    mock_ai_qs = {
        "sector_detected": "Tech",
        "position": "Frontend Engineer",
        "questions": [
            {
                "id": "ai-pos-1",
                "sector": "Tech",
                "position": "Frontend Engineer",
                "topic": "React Hydration",
                "q": "How do you diagnose hydration mismatches and cut main-thread blocking time?",
                "focus": "SSR Hydration · Bundle Splitting",
                "keywords": ["hydration", "bundle", "defer", "profiler", "render"],
                "tips": ["Check non-deterministic renders", "Inspect Core Web Vitals"],
            }
        ],
    }
    with patch.object(config.settings, "GEMINI_API_KEY", "AIzaMock"), patch.object(
        resume_ai, "_call_gemini_json", return_value=(mock_ai_qs, "gemini-2.5-flash")
    ):
        r_live = asgi_req(
            "POST",
            "/api/ai/interview-questions",
            json_body={"position": "Frontend Engineer", "company": "Stripe", "sector": "Tech", "provider": "gemini", "profile": prof},
        )
        assert r_live["status"] == 200
        assert r_live["json"]["provider_used"] == "gemini"
        assert r_live["json"]["questions"][0]["topic"] == "React Hydration"

    print("   PASS: Position-Specific Technical Interview Generator verified.")


def test_resume_extractor() -> None:
    print("9. Testing Server-Side PDF & DOCX Resume Text Extractor...")
    import io
    import zlib
    import docx as python_docx
    import resume_extractor

    # 9a. Build an in-memory .docx with paragraphs AND a table (common resume layout)
    doc = python_docx.Document()
    doc.add_paragraph("Riva Sonune")
    doc.add_paragraph("Email: riva.sonune@example.edu | github.com/riva-sonune")
    tbl = doc.add_table(rows=2, cols=2)
    tbl.cell(0, 0).text = "SKILLS"
    tbl.cell(0, 1).text = "C#, .NET, SQL, React, Advance Excel"
    tbl.cell(1, 0).text = "EDUCATION"
    tbl.cell(1, 1).text = "B.Tech CSE — GH Raisoni Nagpur | 2024 - 2028"
    buf = io.BytesIO()
    doc.save(buf)
    docx_res = resume_extractor.extract_resume_text_from_bytes(buf.getvalue(), "Riva_Resume.docx")
    assert "Riva Sonune" in docx_res["text"]
    assert "C#, .NET, SQL, React" in docx_res["text"]
    assert "GH Raisoni Nagpur" in docx_res["text"]

    # 9b. Build a compressed PDF with ToUnicode array bfrange + BT/ET coordinates
    cmap_stream = (
        b"/CIDInit /ProcSet findresource begin\n"
        b"12 dict begin\n"
        b"beginbfrange\n"
        b"<01> <04> [<0052> <0069> <0076> <0061>]\n"
        b"endbfrange\n"
        b"end end\n"
    )
    content_stream = (
        b"BT\n"
        b"1 0 0 1 72 720 Tm <01020304> Tj\n"
        b"1 0 0 1 72 700 Tm (Skills: Python, SQL, React) Tj\n"
        b"1 0 0 1 72 680 Tm (B.Tech CSE, Nagpur 2028) Tj\n"
        b"ET\n"
    )
    c1 = zlib.compress(cmap_stream)
    c2 = zlib.compress(content_stream)
    pdf_bytes = (
        b"%PDF-1.4\n1 0 obj << /Length " + str(len(c1)).encode() + b" /Filter /FlateDecode >>\nstream\n"
        + c1
        + b"\nendstream\nendobj\n"
        b"2 0 obj << /Length " + str(len(c2)).encode() + b" /Filter /FlateDecode >>\nstream\n"
        + c2
        + b"\nendstream\nendobj\n%%EOF"
    )
    pdf_res = resume_extractor.extract_resume_text_from_bytes(pdf_bytes, "Riva.pdf")
    assert "Riva" in pdf_res["text"]
    assert "Skills: Python, SQL, React" in pdf_res["text"]
    assert "Nagpur 2028" in pdf_res["text"]

    # 9c. Test FastAPI multipart endpoint POST /api/ai/resume-extract-text
    boundary = b"----AmprioraTestBoundary789"
    mp_body = (
        b"--" + boundary + b"\r\n"
        b'Content-Disposition: form-data; name="file"; filename="Riva_Resume.docx"\r\n'
        b"Content-Type: application/vnd.openxmlformats-officedocument.wordprocessingml.document\r\n\r\n"
        + buf.getvalue()
        + b"\r\n--" + boundary + b"--\r\n"
    )
    r_upload = asgi_req(
        "POST",
        "/api/ai/resume-extract-text",
        headers={"Content-Type": f"multipart/form-data; boundary={boundary.decode()}"},
        raw_body=mp_body,
    )
    assert r_upload["status"] == 200 and "text" in r_upload["json"]
    assert "Riva Sonune" in r_upload["json"]["text"]
    assert "Advance Excel" in r_upload["json"]["text"]

    print("   PASS: Server-Side PDF & DOCX Resume Text Extractor verified.")


def test_google_oauth_login() -> None:
    print("10. Testing Google Sign-In Config, Verification, Role Isolation & Admin Lock...")
    import routes.auth as auth_mod

    # Unconfigured client ID must return enabled=False and 503 on POST
    with patch.object(config.settings, "GOOGLE_CLIENT_ID", ""):
        r_cfg0 = asgi_req("GET", "/api/auth/google-config")
        assert r_cfg0["status"] == 200 and r_cfg0["json"]["enabled"] is False
        r_unconf = asgi_req(
            "POST",
            "/api/auth/google",
            json_body={"credential": "x" * 30, "role": "student"},
        )
        assert r_unconf["status"] == 503

    mock_claims = {
        "email": "riva.google@example.edu",
        "name": "Riva Google",
        "picture": "https://lh3.googleusercontent.com/avatar.png",
        "email_verified": "true",
    }
    with patch.object(config.settings, "GOOGLE_CLIENT_ID", "test-client-id.apps.googleusercontent.com"):
        r_cfg1 = asgi_req("GET", "/api/auth/google-config")
        assert r_cfg1["status"] == 200 and r_cfg1["json"]["enabled"] is True

        # Admin role must be blocked publicly
        r_adm = asgi_req(
            "POST",
            "/api/auth/google",
            json_body={"credential": "x" * 30, "role": "admin"},
        )
        assert r_adm["status"] == 403

        with patch.object(auth_mod, "_verify_google_id_token", return_value=mock_claims):
            # New Student account creation via Google Sign-In
            with patch("routes.auth.fetch_one", return_value=None), patch(
                "routes.auth.execute", side_effect=[41, 1]
            ), patch("routes.auth.create_session_token", return_value="g-tok-student"):
                r_stu = asgi_req(
                    "POST",
                    "/api/auth/google",
                    json_body={"credential": "x" * 30, "role": "student"},
                )
                assert r_stu["status"] == 200
                assert r_stu["json"]["token"] == "g-tok-student"
                assert r_stu["json"]["is_new_user"] is True
                assert r_stu["json"]["user"]["role"] == "student"

            # Existing Student logging in via Google updates name to verified Google account holder name
            with patch(
                "routes.auth.fetch_one",
                return_value={
                    "id": 41,
                    "name": "Old Stale Name",
                    "email": "riva.google@example.edu",
                    "role": "student",
                    "status": "active",
                },
            ), patch("routes.auth.execute", return_value=1), patch(
                "routes.auth.create_session_token", return_value="g-tok-existing"
            ):
                r_stu_existing = asgi_req(
                    "POST",
                    "/api/auth/google",
                    json_body={"credential": "x" * 30, "role": "student"},
                )
                assert r_stu_existing["status"] == 200
                assert r_stu_existing["json"]["user"]["name"] == "Riva Google"

            # Existing Student trying to log into Mentor tab via Google must be rejected (403)
            with patch(
                "routes.auth.fetch_one",
                return_value={
                    "id": 41,
                    "name": "Riva Google",
                    "email": "riva.google@example.edu",
                    "role": "student",
                    "status": "active",
                },
            ):
                r_cross = asgi_req(
                    "POST",
                    "/api/auth/google",
                    json_body={"credential": "x" * 30, "role": "mentor"},
                )
                assert r_cross["status"] == 403

    print("   PASS: Google Sign-In Verification, New User Provisioning & Role Isolation verified.")

    # Verify SSLError fallback uses Windows system SSL store cleanly
    import io as _io
    import urllib.request as _ureq
    import requests as _req

    class _FakeResp:
        status = 200
        def __enter__(self): return self
        def __exit__(self, *a): return False
        def read(self): return json.dumps({"aud": "cid", "iss": "accounts.google.com", "email_verified": "true", "exp": 9999999999}).encode()

    with patch.object(auth_mod.requests, "get", side_effect=_req.exceptions.SSLError("certifi missing AV root")), patch.object(
        _ureq, "urlopen", return_value=_FakeResp()
    ):
        c_ssl = auth_mod._verify_google_id_token("y" * 30, "cid")
        assert c_ssl["aud"] == "cid"
    print("   PASS: Google Sign-In Windows System SSL fallback verified.")

    # Verify self-service DELETE /api/auth/account (student allowed, admin blocked)
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 41, "name": "Riva Google", "email": "riva.google@example.edu", "role": "student", "status": "active", "token": "gtok"},
    ), patch("routes.auth.execute", return_value=1):
        r_del_stu = asgi_req("DELETE", "/api/auth/account", headers={"Authorization": "Bearer gtok"})
        assert r_del_stu["status"] == 200 and r_del_stu["json"]["ok"] is True

    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 3, "name": "Admin", "email": "admin@ampriora.io", "role": "admin", "status": "active", "token": "atok"},
    ):
        r_del_adm = asgi_req("DELETE", "/api/auth/account", headers={"Authorization": "Bearer atok"})
        assert r_del_adm["status"] == 403
    print("   PASS: Self-service Delete Account endpoint verified.")


def test_mentor_dashboard_upgrades() -> None:
    print("11. Testing Mentor Dashboard Upgrades (Custom Sprints, Revision Review, Session Isolation, Progress & Booking)...")
    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 2, "name": "Dr. Meera", "email": "m@b.com", "role": "mentor", "status": "active", "token": "mtok"},
    ):
        with patch("routes.platform.execute", return_value=1):
            r_cs = asgi_req(
                "POST",
                "/api/sprints/custom",
                headers={"Authorization": "Bearer mtok"},
                json_body={"title": "Build SQL Audit", "sector": "Banking", "brief": "Audit 200 loan rows."},
            )
            assert r_cs["status"] == 201 and r_cs["json"]["ok"] is True

        with patch("routes.platform.fetch_one", return_value={"id": 9, "user_id": 15}), patch("routes.platform.execute", return_value=1):
            r_rev = asgi_req(
                "POST",
                "/api/mentor/review/9",
                headers={"Authorization": "Bearer mtok"},
                json_body={"score": 68, "feedback": "Add SQL query latency metric.", "decision": "changes_requested"},
            )
            assert r_rev["status"] == 200 and r_rev["json"]["status"] == "Needs Revision"

        with patch(
            "routes.platform.fetch_one",
            return_value={"id": "ms-1", "mentor_user_id": 2, "status": "Pending", "mentor_notes": ""},
        ), patch("routes.platform.execute", return_value=1):
            r_sess = asgi_req(
                "PATCH",
                "/api/mentor/sessions/ms-1",
                headers={"Authorization": "Bearer mtok"},
                json_body={"action": "complete", "notes": "Reviewed project roadmap."},
            )
            assert r_sess["status"] == 200 and r_sess["json"]["status"] == "Completed" and "roadmap" in r_sess["json"]["mentor_notes"]

        with patch(
            "routes.platform.fetch_one",
            side_effect=[
                {"id": 15, "name": "Riya", "email": "r@col.edu", "role": "student", "status": "active", "created_at": "2026-12-19"},
                {"university": "IIT", "headline": "Risk Analyst", "target_company_id": "", "xp": 900, "streak_days": 5},
            ],
        ), patch("routes.platform.fetch_all", side_effect=[[{"name": "SQL", "level": 80, "category": "Tech", "verified": 1}], [], []]):
            r_prog = asgi_req("GET", "/api/mentor/students/15/progress", headers={"Authorization": "Bearer mtok"})
            assert r_prog["status"] == 200 and r_prog["json"]["profile"]["xp"] == 900 and len(r_prog["json"]["skills"]) == 1

    with patch(
        "security.resolve_user_from_token",
        return_value={"id": 15, "name": "Riya", "email": "r@col.edu", "role": "student", "status": "active", "token": "stok"},
    ), patch("routes.platform.fetch_one", return_value={"id": 2, "name": "Dr. Meera"}), patch("routes.platform.execute", return_value=1):
        r_book = asgi_req(
            "POST",
            "/api/student/book-session",
            headers={"Authorization": "Bearer stok"},
            json_body={"mentor_user_id": 2, "topic": "Credit Risk Mock", "scheduled_slot": "Tue 18:00"},
        )
        assert r_book["status"] == 201 and r_book["json"]["status"] == "Pending"
    print("   PASS: Mentor Dashboard upgrades & Student session booking verified.")


if __name__ == "__main__":
    test_config_and_ai_routing()
    test_security_hashing()
    test_schema_sql_structure()
    test_ai_failover_and_offline_fallback()
    test_fastapi_routes_and_security_rules()
    test_resume_ai_stage1_stage2()
    test_ai_stage3_stage4_and_guardrails()
    test_position_interview_questions()
    test_resume_extractor()
    test_google_oauth_login()
    test_mentor_dashboard_upgrades()
    print("\nALL BACKEND VERIFICATION CHECKS PASSED.")
