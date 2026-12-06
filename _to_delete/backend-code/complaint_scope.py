"""Single source of truth for which complaints a user may see or act on.

Every complaint endpoint uses these two helpers so the list query, the detail
view, status updates, comments and the geo endpoint cannot drift apart.

Rules (a missing assignment never widens access - it narrows it):
- ADMIN: every complaint.
- CITIZEN: only complaints they reported.
- NAGAR_SEVAK: complaints in their ward; no ward -> nothing.
- OFFICER: complaints assigned to them, plus their department and/or ward;
  no ward and no department -> only complaints assigned to them.
- ENGINEER: complaints assigned to them, plus their department;
  no department -> only complaints assigned to them.
- CONTRACTOR: complaints in their ward; no ward -> nothing (complaints have
  no contractor assignment field, so nothing can be "explicitly assigned").
"""
from sqlalchemy import false, or_, true
from sqlalchemy.sql.elements import ColumnElement

from app.models.complaint import Complaint
from app.models.user import RoleEnum, User


def complaint_scope_filter(user: User) -> ColumnElement:
    """SQL WHERE clause restricting a Complaint query to the user's scope."""
    role = user.role
    if role == RoleEnum.ADMIN:
        return true()
    if role == RoleEnum.CITIZEN:
        return Complaint.citizen_id == user.id
    if role in (RoleEnum.NAGAR_SEVAK, RoleEnum.CONTRACTOR):
        return Complaint.ward_id == user.ward_id if user.ward_id else false()
    if role == RoleEnum.OFFICER:
        clauses = [Complaint.assigned_officer_id == user.id]
        if user.department_id:
            clauses.append(Complaint.department_id == user.department_id)
        if user.ward_id:
            clauses.append(Complaint.ward_id == user.ward_id)
        return or_(*clauses)
    if role == RoleEnum.ENGINEER:
        clauses = [Complaint.assigned_engineer_id == user.id]
        if user.department_id:
            clauses.append(Complaint.department_id == user.department_id)
        return or_(*clauses)
    return false()


def can_access_complaint(user: User, complaint: Complaint) -> bool:
    """Python mirror of complaint_scope_filter for an already-loaded row."""
    role = user.role
    if role == RoleEnum.ADMIN:
        return True
    if role == RoleEnum.CITIZEN:
        return complaint.citizen_id == user.id
    if role in (RoleEnum.NAGAR_SEVAK, RoleEnum.CONTRACTOR):
        return bool(user.ward_id) and complaint.ward_id == user.ward_id
    if role == RoleEnum.OFFICER:
        return (
            complaint.assigned_officer_id == user.id
            or (bool(user.department_id) and complaint.department_id == user.department_id)
            or (bool(user.ward_id) and complaint.ward_id == user.ward_id)
        )
    if role == RoleEnum.ENGINEER:
        return (
            complaint.assigned_engineer_id == user.id
            or (bool(user.department_id) and complaint.department_id == user.department_id)
        )
    return False
