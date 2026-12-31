"""MySQL database layer: connections, parameterized queries, schema init, and seed data."""

from __future__ import annotations

import json
import queue
import re
import ssl
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Generator, Optional, Sequence

import pymysql
from pymysql.cursors import DictCursor

from config import BACKEND_DIR, settings

_SAFE_DB_NAME_RE = re.compile(r"^[A-Za-z0-9_]{1,64}$")
_DB_POOL: queue.Queue[pymysql.connections.Connection] = queue.Queue(maxsize=6)


def _ssl_connect_kwargs() -> dict[str, Any]:
    """Build TLS kwargs when connecting to managed Cloud MySQL (e.g., TiDB Cloud)."""
    if not getattr(settings, "MYSQL_SSL", False):
        return {}
    ca_path = getattr(settings, "MYSQL_SSL_CA", "") or ""
    if ca_path and Path(ca_path).exists():
        ctx = ssl.create_default_context(cafile=ca_path)
    else:
        try:
            import certifi

            ctx = ssl.create_default_context(cafile=certifi.where())
        except Exception:
            ctx = ssl.create_default_context()
    return {"ssl": ctx}


def _validate_db_name(name: str) -> str:
    if not _SAFE_DB_NAME_RE.match(name):
        raise ValueError(f"Unsafe MySQL database name: {name!r}")
    return name


def get_server_connection() -> pymysql.connections.Connection:
    """Connect to the MySQL server without selecting a specific database."""
    return pymysql.connect(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=True,
        connect_timeout=10,
        **_ssl_connect_kwargs(),
    )


def get_db_connection() -> pymysql.connections.Connection:
    """Connect directly to the configured AMPRIORA MySQL database."""
    db_name = _validate_db_name(settings.MYSQL_DATABASE)
    return pymysql.connect(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        database=db_name,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
        connect_timeout=10,
        **_ssl_connect_kwargs(),
    )


def _acquire_db_connection() -> pymysql.connections.Connection:
    """Reuse a warm pooled MySQL connection when available to avoid TLS cold-starts."""
    while True:
        try:
            conn = _DB_POOL.get_nowait()
        except queue.Empty:
            return get_db_connection()
        try:
            conn.ping(reconnect=True)
            return conn
        except Exception:
            try:
                conn.close()
            except Exception:
                pass


def _release_db_connection(conn: pymysql.connections.Connection) -> None:
    try:
        _DB_POOL.put_nowait(conn)
    except queue.Full:
        try:
            conn.close()
        except Exception:
            pass


@contextmanager
def db_cursor() -> Generator[DictCursor, None, None]:
    """Transactional cursor context manager backed by a warm connection pool."""
    conn = _acquire_db_connection()
    broken = False
    try:
        with conn.cursor() as cur:
            yield cur
        conn.commit()
    except Exception:
        try:
            conn.rollback()
        except Exception:
            broken = True
        raise
    finally:
        if broken:
            try:
                conn.close()
            except Exception:
                pass
        else:
            _release_db_connection(conn)


def fetch_one(sql: str, params: Sequence[Any] = ()) -> Optional[dict]:
    with db_cursor() as cur:
        cur.execute(sql, params)
        return cur.fetchone()


def fetch_all(sql: str, params: Sequence[Any] = ()) -> list[dict]:
    with db_cursor() as cur:
        cur.execute(sql, params)
        return list(cur.fetchall())


def execute(sql: str, params: Sequence[Any] = ()) -> int:
    with db_cursor() as cur:
        cur.execute(sql, params)
        return int(cur.lastrowid or cur.rowcount or 0)


def check_connection() -> dict:
    """Verify MySQL connectivity and return server version + database status."""
    db_name = _validate_db_name(settings.MYSQL_DATABASE)
    conn = get_db_connection()
    try:
        with conn.cursor() as cur:
            cur.execute("SELECT VERSION() AS version, DATABASE() AS db_name")
            info = cur.fetchone() or {}
            cur.execute(
                "SELECT COUNT(*) AS tbl_count FROM information_schema.tables WHERE table_schema = %s",
                (db_name,),
            )
            tbl = cur.fetchone() or {}
        return {
            "connected": True,
            "version": info.get("version", "unknown"),
            "database": info.get("db_name", db_name),
            "tables": int(tbl.get("tbl_count", 0)),
        }
    finally:
        conn.close()


def _run_schema_file(schema_path: Path) -> None:
    sql_text = schema_path.read_text(encoding="utf-8")
    # Strip full-line SQL comments before splitting statements on ';'
    cleaned_lines = [
        line for line in sql_text.splitlines() if not line.lstrip().startswith("--")
    ]
    statements = [stmt.strip() for stmt in "\n".join(cleaned_lines).split(";") if stmt.strip()]

    with db_cursor() as cur:
        for stmt in statements:
            cur.execute(stmt)


def _ensure_user(name: str, email: str, password_hash: str, role: str) -> int:
    existing = fetch_one("SELECT id FROM users WHERE LOWER(email) = %s", (email.lower(),))
    if existing:
        return int(existing["id"])
    return execute(
        "INSERT INTO users (name, email, password_hash, role, status, email_verified) VALUES (%s, %s, %s, %s, %s, %s)",
        (name, email.lower(), password_hash, role, "active", 1),
    )


def _seed_initial_data() -> None:
    """Seed initial Student, Mentor, and DB-only Admin accounts idempotently."""
    from security import hash_password

    demo_hash = hash_password("ampriora2026")
    # Admin account exists ONLY directly in SQL — public login/signup rejects admin role.
    admin_hash = hash_password("AmprioraRoot#2026")

    had_users = fetch_one("SELECT COUNT(*) AS cnt FROM users")
    is_fresh = not had_users or int(had_users["cnt"]) == 0

    student_id = _ensure_user("Aarav Mehta", "aarav@iitb.ac.in", demo_hash, "student")
    demo_student_id = _ensure_user("Aarav Sharma", "aarav.sharma@ampriora.edu", demo_hash, "student")
    mentor_id = _ensure_user("Dr. Meera Kulkarni", "mentor@ampriora.io", demo_hash, "mentor")
    _ensure_user("Dr. Kavya Iyer", "kavya.mentor@ampriora.edu", demo_hash, "mentor")
    admin_id = _ensure_user("Platform Administrator", "admin@ampriora.io", admin_hash, "admin")

    for sid, sname, shandle in (
        (student_id, "Aarav Mehta", "aarav-mehta"),
        (demo_student_id, "Aarav Sharma", "aarav-sharma"),
    ):
        if not fetch_one("SELECT user_id FROM student_profiles WHERE user_id = %s", (sid,)):
            execute(
                """
                INSERT INTO student_profiles
                    (user_id, handle, university, headline, bio, target_company_id, weekly_study_hours, xp, streak_days, calibration_completed, links_json)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                """,
                (
                    sid,
                    shandle,
                    "IIT Bombay · Class of 2027",
                    "CS Undergraduate · Full-Stack & Distributed Systems Builder",
                    "Builder turning resume claims into mentor-verified proof sprints across Tech and Banking.",
                    "",
                    12,
                    1420,
                    7,
                    1,
                    json.dumps(
                        {
                            "github": f"github.com/{shandle}",
                            "linkedin": f"linkedin.com/in/{shandle}",
                            "portfolio": f"ampriora.io/u/{shandle}",
                        }
                    ),
                ),
            )
            for name, level, cat, verified in [
                ("Python", 82, "Technical", 1),
                ("JavaScript & React", 78, "Technical", 0),
                ("Data Structures & Algorithms", 75, "Technical", 0),
                ("SQL & Data Analytics", 70, "Technical", 0),
                ("Communication & STAR", 74, "Soft Skills", 0),
            ]:
                execute(
                    """
                    INSERT IGNORE INTO user_skills (user_id, name, level, category, verified)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (sid, name, level, cat, verified),
                )

    if not is_fresh:
        return

    execute(
        """
        INSERT IGNORE INTO mentor_sessions (id, mentor_user_id, student_name, topic, scheduled_slot, status)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (
            "ms-seed-1",
            mentor_id,
            "Aarav Mehta",
            "Distributed Systems & 48h Proof Sprint Feedback",
            "Tomorrow · 18:00 IST",
            "Upcoming",
        ),
    )

    execute(
        """
        INSERT INTO admin_announcements (author_user_id, title, message, audience)
        VALUES (%s, %s, %s, %s)
        """,
        (
            admin_id,
            "AMPRIORA Multi-Domain Backend Connected",
            "MySQL persistence and Gemini + Groq AI coaching are active across Tech, Banking, Dance & Arts, and Sports.",
            "All Users",
        ),
    )


def _ensure_schema_upgrades() -> None:
    """Apply safe idempotent column upgrades to pre-existing MySQL installs."""
    upgrades = [
        "ALTER TABLE users ADD COLUMN email_verified TINYINT(1) NOT NULL DEFAULT 0",
        "ALTER TABLE student_profiles ADD COLUMN calibration_completed TINYINT(1) NOT NULL DEFAULT 0",
        "ALTER TABLE student_profiles ADD COLUMN calibration_json JSON NULL",
        "ALTER TABLE sprint_submissions MODIFY COLUMN status ENUM('Active', 'Pending', 'Verified', 'Needs Revision') NOT NULL DEFAULT 'Pending'",
        "ALTER TABLE mentor_sessions ADD COLUMN sector VARCHAR(80) NOT NULL DEFAULT 'Tech'",
        "ALTER TABLE mentor_sessions ADD COLUMN mode VARCHAR(120) DEFAULT 'Video + Coaching'",
        "ALTER TABLE mentor_sessions ADD COLUMN mentor_notes TEXT",
        "ALTER TABLE mentor_sessions MODIFY COLUMN status ENUM('Pending', 'Upcoming', 'Confirmed', 'Completed') NOT NULL DEFAULT 'Upcoming'",
        "ALTER TABLE direct_messages ADD COLUMN recipient_user_id BIGINT UNSIGNED NULL",
        "ALTER TABLE users MODIFY COLUMN role ENUM('student', 'mentor', 'recruiter', 'admin') NOT NULL DEFAULT 'student'",
        "ALTER TABLE auth_sessions MODIFY COLUMN role ENUM('student', 'mentor', 'recruiter', 'admin') NOT NULL",
        """
        CREATE TABLE IF NOT EXISTS proctor_audit_logs (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id BIGINT UNSIGNED NOT NULL,
            exam_key VARCHAR(120) NOT NULL,
            exam_title VARCHAR(220) NOT NULL DEFAULT '',
            event_type VARCHAR(60) NOT NULL,
            severity VARCHAR(24) NOT NULL DEFAULT 'warning',
            details VARCHAR(500) DEFAULT '',
            strike_count INT NOT NULL DEFAULT 0,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            INDEX idx_pal_user (user_id, created_at),
            INDEX idx_pal_created (created_at),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        """,
        """
        CREATE TABLE IF NOT EXISTS ai_chat_history (
            id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            user_id BIGINT UNSIGNED NOT NULL,
            assistant_type ENUM('coach', 'guide') NOT NULL DEFAULT 'coach',
            session_id VARCHAR(120) NOT NULL,
            title VARCHAR(220) NOT NULL DEFAULT 'New Conversation',
            language VARCHAR(16) NOT NULL DEFAULT 'en',
            messages_json JSON NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            UNIQUE KEY uq_ai_hist_user_sess (user_id, session_id),
            INDEX idx_ai_hist_lookup (user_id, assistant_type, updated_at),
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
        """,
    ]
    with db_cursor() as cur:
        for ddl in upgrades:
            try:
                cur.execute(ddl)
            except Exception:
                pass


def resolve_student_calibration_completed(uid: int, profile: Optional[dict] = None) -> bool:
    """Return True if student completed calibration or already has prior dashboard activity."""
    sp = profile if profile is not None else (fetch_one("SELECT * FROM student_profiles WHERE user_id = %s", (uid,)) or {})
    if not sp:
        return False
    if sp.get("calibration_completed"):
        return True
    if sp.get("calibration_json"):
        execute("UPDATE student_profiles SET calibration_completed = 1 WHERE user_id = %s", (uid,))
        return True
    has_activity = (
        int(sp.get("xp") or 150) > 150
        or int(sp.get("streak_days") or 1) > 1
        or bool(fetch_one("SELECT 1 FROM dream_tracks WHERE user_id = %s LIMIT 1", (uid,)))
        or bool(fetch_one("SELECT 1 FROM assessment_records WHERE user_id = %s LIMIT 1", (uid,)))
        or bool(fetch_one("SELECT 1 FROM sprint_submissions WHERE user_id = %s LIMIT 1", (uid,)))
        or bool(fetch_one("SELECT 1 FROM speech_sessions WHERE user_id = %s LIMIT 1", (uid,)))
        or bool(fetch_one("SELECT 1 FROM roadmap_progress WHERE user_id = %s LIMIT 1", (uid,)))
    )
    if has_activity:
        execute("UPDATE student_profiles SET calibration_completed = 1 WHERE user_id = %s", (uid,))
        return True
    return False


def init_database(drop_existing: bool = False) -> None:
    """Create the MySQL database if missing, apply schema.sql, and seed initial rows."""
    db_name = _validate_db_name(settings.MYSQL_DATABASE)
    try:
        srv = get_server_connection()
        try:
            with srv.cursor() as cur:
                if drop_existing:
                    cur.execute(f"DROP DATABASE IF EXISTS `{db_name}`")
                cur.execute(
                    f"CREATE DATABASE IF NOT EXISTS `{db_name}` "
                    "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
                )
        finally:
            srv.close()
    except Exception:
        # Some managed Cloud MySQL hosts pre-create MYSQL_DATABASE and restrict CREATE DATABASE.
        check_conn = get_db_connection()
        check_conn.close()

    _run_schema_file(BACKEND_DIR / "schema.sql")
    _ensure_schema_upgrades()
    _seed_initial_data()
