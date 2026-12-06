"""Read-only view of which external integrations are actually configured.

Never returns secret values, only whether each required setting is present.
"""
import logging
from typing import Any, Dict

from fastapi import APIRouter, Depends

from app.core.config import settings
from app.core.permissions import RequireRole
from app.models.user import RoleEnum, User
from app.services.communication import email_missing_settings, sms_missing_settings
from app.services.storage import s3_missing_settings, storage_service

router = APIRouter(prefix="/system", tags=["System"])
logger = logging.getLogger(__name__)


def integration_status() -> Dict[str, Any]:
    email_missing = email_missing_settings()
    sms_missing = sms_missing_settings()
    requested_storage = (settings.STORAGE_PROVIDER or "local").lower()
    s3_missing = s3_missing_settings() if requested_storage in ("s3", "supabase") else []
    return {
        "storage": {
            "requested_provider": requested_storage,
            "active_provider": storage_service.name,
            "enabled": True,
            "missing_settings": s3_missing,
            "note": (
                "S3 requested but not configured; files are stored locally."
                if s3_missing else None
            ),
        },
        "email": {
            "provider": "sendgrid",
            "enabled": not email_missing,
            "missing_settings": email_missing,
        },
        "sms": {
            "provider": "twilio",
            "enabled": not sms_missing,
            "missing_settings": sms_missing,
        },
        "maps": {
            "provider": "OpenStreetMap tiles via Leaflet (no API key required)",
            "enabled": True,
            "missing_settings": [],
        },
        "evidence_verification": {
            "provider": "heuristic",
            "enabled": True,
            "note": "Local plausibility heuristics only; no external AI service is called.",
            "missing_settings": [],
        },
    }


def log_integration_status() -> None:
    for name, info in integration_status().items():
        if info.get("missing_settings"):
            logger.warning("Integration %s: DISABLED/limited (missing: %s)", name, ", ".join(info["missing_settings"]))
        else:
            logger.info("Integration %s: enabled", name)


@router.get("/integrations")
async def get_integrations(current_user: User = Depends(RequireRole([RoleEnum.ADMIN]))) -> Dict[str, Any]:
    return integration_status()
