from typing import Optional
from app.models.user import RoleEnum as R
from app.models.complaint_status_enum import ComplaintStatusEnum as S

# role -> {current status -> allowed next statuses}
TRANSITIONS = {
    R.OFFICER: {
        S.SUBMITTED: {S.UNDER_REVIEW, S.VERIFIED_BY_OFFICER, S.REJECTED},
        S.UNDER_REVIEW: {S.VERIFIED_BY_OFFICER, S.REJECTED},
        S.REOPENED: {S.UNDER_REVIEW, S.VERIFIED_BY_OFFICER},
        S.WORK_COMPLETED_PENDING_VERIFICATION: {S.RESOLVED, S.REWORK},
    },
    R.NAGAR_SEVAK: {
        S.VERIFIED_BY_OFFICER: {S.ASSIGNED, S.ON_HOLD},
        S.ASSIGNED: {S.ASSIGNED},          # engineer badalna
        S.REWORK: {S.ASSIGNED},
        S.ON_HOLD: {S.ASSIGNED},
    },
    R.ENGINEER: {
        S.ASSIGNED: {S.IN_PROGRESS},
        S.REWORK: {S.IN_PROGRESS},
        S.IN_PROGRESS: {S.ON_HOLD, S.WORK_COMPLETED_PENDING_VERIFICATION},
        S.ON_HOLD: {S.IN_PROGRESS},
    },
    R.CITIZEN: {
        S.RESOLVED: {S.CLOSED, S.REOPENED},
    },
}

# In statuses ke saath remarks zaroori hain
REMARKS_REQUIRED = {S.REJECTED, S.REWORK, S.ON_HOLD, S.REOPENED}

# Citizen ko dikhne wala message har status ke liye
CITIZEN_MESSAGES = {
    S.UNDER_REVIEW: ("Complaint under review", "An officer is reviewing your complaint."),
    S.VERIFIED_BY_OFFICER: ("Complaint verified", "Your complaint was verified and sent to your ward Nagar Sevak."),
    S.REJECTED: ("Complaint rejected", "Your complaint could not be accepted."),
    S.ASSIGNED: ("Engineer assigned", "An engineer has been assigned to your complaint."),
    S.IN_PROGRESS: ("Work started", "Work on your complaint is in progress."),
    S.ON_HOLD: ("Work on hold", "Work on your complaint is temporarily on hold."),
    S.WORK_COMPLETED_PENDING_VERIFICATION: ("Work completed", "Work is done and is being verified by an officer."),
    S.RESOLVED: ("Your complaint is resolved", "The work on your complaint is complete. Please review it and share feedback."),
    S.REWORK: ("Rework required", "The completed work did not pass verification and will be redone."),
}


def check_transition(role: R, old: S, new: S) -> Optional[str]:
    """None agar allowed hai, warna error message. Admin sab kar sakta hai (audit log mein record hota hai)."""
    if role == R.ADMIN:
        return None
    if new in TRANSITIONS.get(role, {}).get(old, set()):
        return None
    return f"{role.value.replace('_', ' ').title()} cannot move a complaint from {old.value} to {new.value}."


def complaint_link(c) -> str:
    # TODO: ComplaintTrackingPage dekhne ke baad exact URL confirm karenge
    return f"/track?tracking={c.tracking_number}"