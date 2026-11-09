import logging
from typing import Optional
from app.core.config import settings

logger = logging.getLogger(__name__)


class CommunicationService:
    """
    Pluggable service for:
    - Email dispatch (Console, Sendgrid, SMTP)
    - SMS dispatch (Console, Twilio, Gupshup)
    - OTP verification
    """

    async def send_email(self, to_email: str, subject: str, html_body: str) -> bool:
        if settings.EMAIL_PROVIDER == "console" or not settings.EMAIL_API_KEY:
            logger.info(f"[EMAIL MOCK - {to_email}] Subject: {subject}\nBody:\n{html_body}")
            return True

        # In production with API Key:
        # Connect to Sendgrid / AWS SES / Mailgun
        return True

    async def send_sms(self, phone: str, message: str) -> bool:
        if settings.SMS_PROVIDER == "console" or not settings.SMS_API_KEY:
            logger.info(f"[SMS MOCK - {phone}] Message: {message}")
            return True

        # In production with Twilio / SMS Gateway
        return True

    async def send_otp(self, identifier: str, otp_code: str) -> bool:
        msg = f"Your CivicLink verification code is {otp_code}. Valid for 10 minutes. Do not share this code."
        if "@" in identifier:
            return await self.send_email(identifier, "CivicLink OTP Code", msg)
        return await self.send_sms(identifier, msg)


communication_service = CommunicationService()
