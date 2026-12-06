import os
from typing import Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.models.user import User
from app.models.complaint import EvidenceSourceEnum, VerificationStatusEnum
from app.services.storage import storage_service
from app.services.evidence_verification import evidence_verifier

router = APIRouter(prefix="/evidence", tags=["Evidence & Media"])


@router.post("/upload")
async def upload_evidence_file(
    file: UploadFile = File(...),
    source: EvidenceSourceEnum = Form(EvidenceSourceEnum.UPLOADED_FILE),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    captured_at: Optional[datetime] = Form(None),
    subfolder: str = Form("evidence"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Secure evidence upload with checksum generation, storage handling,
    and automatic verification heuristics.
    """
    file_url, sha256_hash, file_size = await storage_service.save_file(file, subfolder=subfolder)

    # Run preliminary verification check if location provided
    v_status = VerificationStatusEnum.UNVERIFIED
    v_score = 0.5
    v_notes = "Evidence received."

    # Preliminary heuristic only; the authoritative check runs when the
    # evidence is attached to a complaint (POST /complaints).
    v_status, v_score, v_notes, flags = await evidence_verifier.verify_evidence(
        file_url=file_url,
        file_type=file.content_type,
        source=source,
        reported_lat=latitude,
        reported_lon=longitude,
        evidence_lat=None,
        evidence_lon=None,
        captured_at=captured_at,
        sha256_hash=sha256_hash,
    )

    return {
        "file_url": file_url,
        "file_type": file.content_type,
        "file_size_bytes": file_size,
        "sha256_hash": sha256_hash,
        "source": source.value,
        "latitude": latitude,
        "longitude": longitude,
        "captured_at": captured_at.isoformat() if captured_at else None,
        "verification_status": v_status.value,
        "verification_score": v_score,
        "verification_notes": v_notes,
    }
