"""Email delivery service for AMPRIORA Email OTP verification (Brevo, Resend, or SMTP)."""

from __future__ import annotations

import html
import smtplib
import ssl
from email.message import EmailMessage

import requests

from config import settings

# Reuse a persistent HTTP session so TLS connections to Apps Script / Brevo stay warm.
_HTTP = requests.Session()


class EmailDeliveryError(Exception):
    """Raised when sending an OTP email fails or no provider is configured."""

    def __init__(self, message: str, status_code: int = 502) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def _build_otp_content(otp_code: str, purpose: str, recipient_name: str = "") -> tuple[str, str, str]:
    ttl = settings.OTP_TTL_MINUTES
    clean_name = html.escape((recipient_name or "").strip() or "there")
    if purpose == "reset":
        subject = f"AMPRIORA Password Reset OTP: {otp_code}"
        heading = "Reset Your AMPRIORA Password"
        intro = "Use the one-time verification code below to reset your password."
    elif purpose == "login":
        subject = f"AMPRIORA Login OTP: {otp_code}"
        heading = "Sign In to AMPRIORA"
        intro = "Use the one-time verification code below to sign in to your AMPRIORA account."
    else:
        subject = f"Verify your AMPRIORA email — OTP: {otp_code}"
        heading = "Verify Your Email for AMPRIORA"
        intro = "Use the one-time verification code below to complete your AMPRIORA account signup."

    text_body = (
        f"Hi {(recipient_name or 'there').strip()},\n\n"
        f"{intro}\n\n"
        f"Your 6-digit OTP code: {otp_code}\n\n"
        f"This code expires in {ttl} minutes. Do not share it with anyone.\n"
        f"If you did not request this, you can safely ignore this email.\n\n"
        f"— AMPRIORA Career Trajectory Platform"
    )

    html_body = f"""
    <div style="font-family:Inter,Segoe UI,Arial,sans-serif;background:#0b1120;padding:28px 16px;color:#e2e8f0;">
      <div style="max-width:480px;margin:0 auto;background:#111827;border:1px solid rgba(94,234,212,0.22);border-radius:16px;padding:26px;">
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:16px;">
          <span style="display:inline-block;padding:6px 10px;border-radius:9px;background:linear-gradient(135deg,#4f46e5,#06b6d4);color:#ffffff;font-weight:800;font-size:14px;">A&#8599;</span>
          <span style="font-weight:800;font-size:16px;letter-spacing:0.04em;color:#f8fafc;">AMPRIORA</span>
        </div>
        <h2 style="margin:0 0 8px;font-size:20px;color:#f8fafc;">{heading}</h2>
        <p style="margin:0 0 18px;font-size:14px;line-height:1.55;color:#cbd5e1;">
          Hi {clean_name}, {intro}
        </p>
        <div style="background:#0f172a;border:1px dashed rgba(94,234,212,0.45);border-radius:12px;padding:16px;text-align:center;margin-bottom:18px;">
          <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#94a3b8;margin-bottom:6px;">One-Time Verification Code</div>
          <div style="font-family:'JetBrains Mono',Consolas,monospace;font-size:30px;font-weight:800;letter-spacing:8px;color:#5eead4;">{html.escape(otp_code)}</div>
        </div>
        <p style="margin:0;font-size:12px;line-height:1.5;color:#94a3b8;">
          Expires in <strong>{ttl} minutes</strong>. Never share this code with anyone. If you did not request this, simply ignore this email.
        </p>
      </div>
    </div>
    """.strip()
    return subject, text_body, html_body


def _send_via_apps_script(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    resp = _HTTP.post(
        settings.APPS_SCRIPT_EMAIL_URL,
        json={
            "secret": settings.APPS_SCRIPT_EMAIL_SECRET,
            "to": to_email,
            "subject": subject,
            "text": text_body,
            "html": html_body,
            "from_name": settings.EMAIL_FROM_NAME,
        },
        timeout=12,
        allow_redirects=True,
    )
    if resp.status_code != 200:
        raise EmailDeliveryError(
            f"Google Apps Script email relay failed ({resp.status_code}). Check APPS_SCRIPT_EMAIL_URL."
        )
    try:
        data = resp.json()
    except Exception as exc:
        raise EmailDeliveryError(
            "Google Apps Script returned a non-JSON response. Make sure Web App access is set to 'Anyone' and Execute as 'Me'."
        ) from exc
    if not isinstance(data, dict) or not data.get("ok"):
        raise EmailDeliveryError(
            f"Google Apps Script relay rejected send: {data.get('error', 'unknown error') if isinstance(data, dict) else 'invalid response'}"
        )


def _send_via_brevo(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    sender_email = settings.EMAIL_FROM or settings.SMTP_USER
    if not sender_email:
        raise EmailDeliveryError(
            "EMAIL_FROM is required with BREVO_API_KEY (set it to your verified Brevo sender email).",
            status_code=503,
        )
    resp = _HTTP.post(
        "https://api.brevo.com/v3/smtp/email",
        headers={
            "api-key": settings.BREVO_API_KEY,
            "Content-Type": "application/json",
            "Accept": "application/json",
        },
        json={
            "sender": {"name": settings.EMAIL_FROM_NAME, "email": sender_email},
            "to": [{"email": to_email}],
            "subject": subject,
            "htmlContent": html_body,
            "textContent": text_body,
        },
        timeout=12,
    )
    if resp.status_code not in (200, 201, 202):
        raise EmailDeliveryError(
            f"Brevo email delivery failed ({resp.status_code}). Check BREVO_API_KEY and verified EMAIL_FROM sender."
        )


def _send_via_resend(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    sender_email = settings.EMAIL_FROM or "onboarding@resend.dev"
    resp = _HTTP.post(
        "https://api.resend.com/emails",
        headers={
            "Authorization": f"Bearer {settings.RESEND_API_KEY}",
            "Content-Type": "application/json",
        },
        json={
            "from": f"{settings.EMAIL_FROM_NAME} <{sender_email}>",
            "to": [to_email],
            "subject": subject,
            "html": html_body,
            "text": text_body,
        },
        timeout=12,
    )
    if resp.status_code not in (200, 201, 202):
        raise EmailDeliveryError(
            f"Resend email delivery failed ({resp.status_code}). Check RESEND_API_KEY and sender domain."
        )


def _send_via_smtp(to_email: str, subject: str, text_body: str, html_body: str) -> None:
    sender_email = settings.EMAIL_FROM or settings.SMTP_USER
    msg = EmailMessage()
    msg["Subject"] = subject
    msg["From"] = f"{settings.EMAIL_FROM_NAME} <{sender_email}>"
    msg["To"] = to_email
    msg.set_content(text_body)
    msg.add_alternative(html_body, subtype="html")

    ctx = ssl.create_default_context()
    try:
        if int(settings.SMTP_PORT) == 465:
            with smtplib.SMTP_SSL(settings.SMTP_HOST, int(settings.SMTP_PORT), context=ctx, timeout=12) as srv:
                srv.login(settings.SMTP_USER, settings.SMTP_PASS)
                srv.send_message(msg)
        else:
            with smtplib.SMTP(settings.SMTP_HOST, int(settings.SMTP_PORT), timeout=12) as srv:
                srv.ehlo()
                srv.starttls(context=ctx)
                srv.ehlo()
                srv.login(settings.SMTP_USER, settings.SMTP_PASS)
                srv.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise EmailDeliveryError(
            "SMTP login failed. For Gmail, use an App Password in SMTP_PASS (not your normal Gmail password)."
        ) from exc
    except Exception as exc:
        raise EmailDeliveryError(f"SMTP delivery failed: {exc}") from exc


def send_otp_email(to_email: str, otp_code: str, purpose: str = "signup", recipient_name: str = "") -> str:
    """Send a 6-digit Email OTP using the configured provider and return the provider name."""
    provider = settings.email_provider
    if provider == "none":
        raise EmailDeliveryError(
            "Email OTP sender is not configured yet. Add BREVO_API_KEY (with EMAIL_FROM) or SMTP_USER + SMTP_PASS in Render Environment.",
            status_code=503,
        )

    subject, text_body, html_body = _build_otp_content(otp_code, purpose, recipient_name)
    if provider == "apps_script":
        _send_via_apps_script(to_email, subject, text_body, html_body)
    elif provider == "brevo":
        _send_via_brevo(to_email, subject, text_body, html_body)
    elif provider == "resend":
        _send_via_resend(to_email, subject, text_body, html_body)
    else:
        _send_via_smtp(to_email, subject, text_body, html_body)
    return provider
