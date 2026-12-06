import math
import json
from datetime import datetime, timezone
from typing import Dict, Any, Optional, Tuple
from app.models.complaint import VerificationStatusEnum, EvidenceSourceEnum


def calculate_haversine_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance in meters between two lat/long points."""
    R = 6371000.0  # Earth radius in meters
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


class EvidenceVerificationService:
    """
    Heuristic plausibility checks (NOT independent proof of authenticity):
    - Capture source as declared by the client (camera vs file upload)
    - Distance between the complaint location and coordinates attached to the
      evidence (both are client-reported; no EXIF parsing is performed)
    - Capture timestamp vs submission time
    - Exact-duplicate SHA-256 hash against previously stored evidence

    The resulting score is a heuristic and is labelled as such in the UI.
    No external AI service is called (AI_VERIFICATION_PROVIDER is informational).
    """

    async def verify_evidence(
        self,
        file_url: str,
        file_type: str,
        source: EvidenceSourceEnum,
        reported_lat: Optional[float],
        reported_lon: Optional[float],
        evidence_lat: Optional[float] = None,
        evidence_lon: Optional[float] = None,
        captured_at: Optional[datetime] = None,
        sha256_hash: Optional[str] = None,
        existing_hashes: Optional[set] = None,
    ) -> Tuple[VerificationStatusEnum, float, str, Dict[str, Any]]:
        notes = []
        confidence_score = 0.5
        flags = {
            "source_type": source.value,
            "has_gps": False,
            "gps_distance_meters": None,
            "timestamp_delta_seconds": None,
            "is_duplicate_hash": False,
        }

        # 1. Duplicate Hash Check
        if sha256_hash and existing_hashes and sha256_hash in existing_hashes:
            flags["is_duplicate_hash"] = True
            notes.append("Identical image hash detected across multiple complaint records.")
            return (
                VerificationStatusEnum.SUSPICIOUS,
                0.2,
                "Evidence requires administrative review. Duplicate image detected.",
                flags,
            )

        # 2. Source Evaluation
        if source == EvidenceSourceEnum.CAMERA_CAPTURE:
            confidence_score += 0.25
            notes.append("Client reports a direct camera capture (not independently verified).")
        else:
            notes.append("File uploaded from gallery/storage.")

        # 3. GPS Proximity Evaluation
        if (evidence_lat is not None and evidence_lon is not None
                and reported_lat is not None and reported_lon is not None):
            flags["has_gps"] = True
            dist = calculate_haversine_distance(reported_lat, reported_lon, evidence_lat, evidence_lon)
            flags["gps_distance_meters"] = round(dist, 1)

            if dist <= 200:  # within 200m
                confidence_score += 0.2
                notes.append(f"Client-reported evidence location is near the complaint location ({round(dist)}m).")
            elif dist <= 1000:  # within 1km
                confidence_score += 0.05
                notes.append(f"Client-reported evidence location is within 1km ({round(dist)}m).")
            else:
                confidence_score -= 0.3
                notes.append(f"Location discrepancy: evidence coordinates are {round(dist / 1000, 1)}km from the complaint location.")

        # 4. Timestamp Correlation
        now = datetime.now(timezone.utc)
        if captured_at:
            if captured_at.tzinfo is None:
                captured_at = captured_at.replace(tzinfo=timezone.utc)
            delta = abs((now - captured_at).total_seconds())
            flags["timestamp_delta_seconds"] = round(delta)

            if delta < 3600:  # captured within 1 hour
                confidence_score += 0.1
                notes.append("Capture timestamp closely matches submission time.")
            elif delta > 86400 * 30:  # older than 30 days
                confidence_score -= 0.15
                notes.append("Capture timestamp is older than 30 days.")

        # Clamp confidence score
        confidence_score = max(0.0, min(1.0, confidence_score))

        # Determine Final Status
        if confidence_score >= 0.75:
            status = VerificationStatusEnum.VERIFIED
            summary = "Heuristic checks passed (not an independent authenticity verification)."
        elif confidence_score >= 0.45:
            status = VerificationStatusEnum.NEEDS_REVIEW
            summary = "Evidence passed basic checks but requires standard administrative review."
        elif confidence_score > 0.25:
            status = VerificationStatusEnum.UNVERIFIED
            summary = "Insufficient spatial or temporal metadata to auto-verify."
        else:
            status = VerificationStatusEnum.SUSPICIOUS
            summary = "Evidence requires administrative review. Inconsistencies detected."

        full_notes = f"{summary} " + " | ".join(notes)
        return status, confidence_score, full_notes, flags


evidence_verifier = EvidenceVerificationService()
