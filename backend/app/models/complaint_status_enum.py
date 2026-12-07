# from enum import Enum as PyEnum

# class ComplaintStatusEnum(str, PyEnum):
#     SUBMITTED = "SUBMITTED"
#     APPROVED_BY_NAGAR_SEVAK = "APPROVED_BY_NAGAR_SEVAK"
#     REJECTED = "REJECTED"
#     ASSIGNED = "ASSIGNED"
#     IN_PROGRESS = "IN_PROGRESS"
#     WORK_COMPLETED_PENDING_VERIFICATION = "WORK_COMPLETED_PENDING_VERIFICATION"
#     RESOLVED = "RESOLVED"
#     REWORK = "REWORK"
#     REOPENED = "REOPENED"
#     # keep original older statuses for backward compatibility if any code still references them
#     UNDER_REVIEW = "UNDER_REVIEW"
#     ON_HOLD = "ON_HOLD"
#     CLOSED = "CLOSED"

from enum import Enum as PyEnum

class ComplaintStatusEnum(str, PyEnum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    VERIFIED_BY_OFFICER = "VERIFIED_BY_OFFICER"
    APPROVED_BY_NAGAR_SEVAK = "APPROVED_BY_NAGAR_SEVAK"  # legacy, workflow mein use nahi hota
    REJECTED = "REJECTED"
    ASSIGNED = "ASSIGNED"
    IN_PROGRESS = "IN_PROGRESS"
    ON_HOLD = "ON_HOLD"
    WORK_COMPLETED_PENDING_VERIFICATION = "WORK_COMPLETED_PENDING_VERIFICATION"
    RESOLVED = "RESOLVED"
    REWORK = "REWORK"
    REOPENED = "REOPENED"
    CLOSED = "CLOSED"