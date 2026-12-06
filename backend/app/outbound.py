"""Sending to the internet from your own domain through an SMTP relay (Brevo, Mailjet, Resend...)."""
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr, make_msgid

from .config import SMTP_RELAY_HOST, SMTP_RELAY_PASSWORD, SMTP_RELAY_PORT, SMTP_RELAY_USER


class RelayError(Exception):
    pass


def send_via_relay(from_address: str, from_name: str, to: str, subject: str, body: str) -> dict:
    msg = EmailMessage()
    msg["From"] = formataddr((from_name, from_address))
    msg["To"] = to
    msg["Subject"] = subject
    msg["Message-ID"] = make_msgid(domain=from_address.rsplit("@", 1)[-1])
    msg.set_content(body)
    context = ssl.create_default_context()
    try:
        if SMTP_RELAY_PORT == 465:
            smtp = smtplib.SMTP_SSL(SMTP_RELAY_HOST, SMTP_RELAY_PORT, context=context, timeout=30)
        else:
            smtp = smtplib.SMTP(SMTP_RELAY_HOST, SMTP_RELAY_PORT, timeout=30)
            smtp.starttls(context=context)
        with smtp:
            smtp.login(SMTP_RELAY_USER, SMTP_RELAY_PASSWORD)
            smtp.send_message(msg)
    except smtplib.SMTPAuthenticationError as exc:
        raise RelayError(f"The SMTP relay refused the login, check SMTP_RELAY_USER / SMTP_RELAY_PASSWORD ({exc})") from exc
    except (OSError, smtplib.SMTPException) as exc:
        raise RelayError(f"The SMTP relay could not send the message: {exc}") from exc
    return {k: str(v) for k, v in msg.items()}
