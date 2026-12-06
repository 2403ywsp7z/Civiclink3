"""Outbound email (SendGrid) and SMS (Twilio) using their HTTP APIs via httpx.

A channel is *enabled* only when its provider is selected and every required
setting is present. Otherwise every call returns ``status="disabled"`` and
nothing is sent. Provider errors return ``status="failed"``. A message is only
reported as ``"sent"`` when the provider accepted it (Twilio 201 / SendGrid 202).

API references:
  * Twilio Messages:  https://www.twilio.com/docs/messaging/api/message-resource#create-a-message-resource
  * SendGrid v3 send: https://www.twilio.com/docs/sendgrid/api-reference/mail-send/mail-send
"""
import logging
from dataclasses import asdict, dataclass
from typing import Dict, List, Optional

import httpx

from app.core.config import settings

logger = logging.getLogger(__name__)

TWILIO_API = "https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"
SENDGRID_API = "https://api.sendgrid.com/v3/mail/send"
_TIMEOUT = httpx.Timeout(10.0)


@dataclass
class DeliveryResult:
    channel: str  # email | sms
    status: str  # sent | disabled | failed
    provider: Optional[str] = None
    detail: Optional[str] = None
    provider_message_id: Optional[str] = None

    @property
    def ok(self) -> bool:
        return self.status == "sent"

    def as_dict(self) -> Dict:
        return asdict(self)


def _mask(identifier: str) -> str:
    if "@" in identifier:
        name, _, domain = identifier.partition("@")
        return f"{name[:2]}***@{domain}"
    return f"***{identifier[-3:]}" if len(identifier) > 3 else "***"


def email_missing_settings() -> List[str]:
    if (settings.EMAIL_PROVIDER or "").lower() != "sendgrid":
        return ["EMAIL_PROVIDER=sendgrid"]
    return [k for k, v in {"EMAIL_API_KEY": settings.EMAIL_API_KEY, "EMAIL_FROM": settings.EMAIL_FROM}.items() if not v]


def sms_missing_settings() -> List[str]:
    if (settings.SMS_PROVIDER or "").lower() != "twilio":
        return ["SMS_PROVIDER=twilio"]
    required = {
        "TWILIO_ACCOUNT_SID": settings.TWILIO_ACCOUNT_SID,
        "TWILIO_AUTH_TOKEN": settings.TWILIO_AUTH_TOKEN,
        "TWILIO_FROM_NUMBER": settings.TWILIO_FROM_NUMBER,
    }
    return [k for k, v in required.items() if not v]


class CommunicationService:
    def __init__(self, transport: Optional[httpx.AsyncBaseTransport] = None):
        self._transport = transport  # injectable for tests

    def _client(self) -> httpx.AsyncClient:
        return httpx.AsyncClient(timeout=_TIMEOUT, transport=self._transport)

    async def send_email(self, to_email: str, subject: str, html_body: str) -> DeliveryResult:
        missing = email_missing_settings()
        if missing:
            logger.info("Email DISABLED (missing: %s); not sent to %s", ", ".join(missing), _mask(to_email))
            return DeliveryResult("email", "disabled", detail=f"Not configured: {', '.join(missing)}")

        payload = {
            "personalizations": [{"to": [{"email": to_email}]}],
            "from": {"email": settings.EMAIL_FROM},
            "subject": subject,
            "content": [{"type": "text/html", "value": html_body}],
        }
        try:
            async with self._client() as client:
                resp = await client.post(
                    SENDGRID_API, json=payload,
                    headers={"Authorization": f"Bearer {settings.EMAIL_API_KEY}"},
                )
        except httpx.HTTPError as exc:
            logger.error("SendGrid request failed: %s", exc.__class__.__name__)
            return DeliveryResult("email", "failed", "sendgrid", detail=f"Network error: {exc.__class__.__name__}")
        if resp.status_code == 202:
            return DeliveryResult("email", "sent", "sendgrid", provider_message_id=resp.headers.get("X-Message-Id"))
        logger.error("SendGrid rejected email to %s: HTTP %s", _mask(to_email), resp.status_code)
        return DeliveryResult("email", "failed", "sendgrid", detail=f"HTTP {resp.status_code}: {resp.text[:200]}")

    async def send_sms(self, phone: str, message: str) -> DeliveryResult:
        missing = sms_missing_settings()
        if missing:
            logger.info("SMS DISABLED (missing: %s); not sent to %s", ", ".join(missing), _mask(phone))
            return DeliveryResult("sms", "disabled", detail=f"Not configured: {', '.join(missing)}")

        url = TWILIO_API.format(sid=settings.TWILIO_ACCOUNT_SID)
        try:
            async with self._client() as client:
                resp = await client.post(
                    url,
                    data={"To": phone, "From": settings.TWILIO_FROM_NUMBER, "Body": message},
                    auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
                )
        except httpx.HTTPError as exc:
            logger.error("Twilio request failed: %s", exc.__class__.__name__)
            return DeliveryResult("sms", "failed", "twilio", detail=f"Network error: {exc.__class__.__name__}")
        if resp.status_code == 201:
            return DeliveryResult("sms", "sent", "twilio", provider_message_id=resp.json().get("sid"))
        logger.error("Twilio rejected SMS to %s: HTTP %s", _mask(phone), resp.status_code)
        return DeliveryResult("sms", "failed", "twilio", detail=f"HTTP {resp.status_code}: {resp.text[:200]}")

    async def send_otp(self, identifier: str, otp_code: str) -> DeliveryResult:
        msg = f"Your CivicLink verification code is {otp_code}. Valid for 10 minutes. Do not share this code."
        if "@" in identifier:
            return await self.send_email(identifier, "CivicLink OTP Code", msg)
        return await self.send_sms(identifier, msg)


communication_service = CommunicationService()
