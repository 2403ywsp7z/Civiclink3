from typing import Dict, Any, List, Optional
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func, and_, extract, false
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.complaint_scope import complaint_scope_filter
from app.core.permissions import get_current_user
from app.models.user import User, RoleEnum
from app.models.ward import Department, Ward
from app.models.municipal import CitizenFeedback
from app.models.complaint import Complaint, ComplaintStatusEnum, ComplaintCategoryEnum, ComplaintPriorityEnum
from app.models.project import Project, ProjectStatusEnum
from app.schemas.municipal import AnalyticsSummaryResponse

router = APIRouter(prefix="/analytics", tags=["Ward & City Analytics"])


def _month_window(now: datetime, months_back: int):
    """Return [start, end) of the calendar month `months_back` months before `now`."""
    month_index = now.year * 12 + (now.month - 1) - months_back
    start = now.replace(year=month_index // 12, month=month_index % 12 + 1, day=1,
                        hour=0, minute=0, second=0, microsecond=0)
    next_index = month_index + 1
    end = start.replace(year=next_index // 12, month=next_index % 12 + 1)
    return start, end


@router.get("/summary", response_model=AnalyticsSummaryResponse)
async def get_analytics_summary(
    ward_id: Optional[str] = None,
    # GAP 4 FIX: Require authentication — analytics data is not public
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Dynamic analytics aggregation computed directly from database tables.
    - Nagar Sevak: scoped automatically to their assigned ward
    - Admin/Officer: across all wards or filtered by requested ward_id
    - Others: scoped to their own ward
    """
    effective_ward_id = ward_id

    # Enforce ward scope based on role
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id:
        effective_ward_id = current_user.ward_id
    elif current_user.role not in (RoleEnum.ADMIN, RoleEnum.OFFICER) and current_user.ward_id:
        effective_ward_id = current_user.ward_id

    # 1. Total Complaints Count
    complaint_base = select(Complaint)
    if effective_ward_id:
        complaint_base = complaint_base.where(Complaint.ward_id == effective_ward_id)

    res_all = await db.execute(complaint_base)
    all_complaints = res_all.scalars().all()

    total_c = len(all_complaints)
    resolved_c = sum(1 for c in all_complaints if c.status in [ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED])
    in_prog_c = sum(1 for c in all_complaints if c.status in [ComplaintStatusEnum.IN_PROGRESS, ComplaintStatusEnum.ASSIGNED, ComplaintStatusEnum.UNDER_REVIEW])
    pending_c = sum(1 for c in all_complaints if c.status == ComplaintStatusEnum.SUBMITTED)

    # Statistics are None (not a placeholder) when there is no underlying data.
    resolution_rate = round((resolved_c / total_c * 100), 1) if total_c > 0 else None

    # Calculate average resolution time in hours
    res_times = []
    for c in all_complaints:
        if c.resolved_at and c.created_at:
            delta_hrs = (c.resolved_at - c.created_at).total_seconds() / 3600.0
            if delta_hrs > 0:
                res_times.append(delta_hrs)
    avg_res_hours = round(sum(res_times) / len(res_times), 1) if res_times else None

    # Citizen satisfaction calculation from ratings (1-5 stars -> percentage)
    ratings = [c.citizen_rating for c in all_complaints if c.citizen_rating is not None]
    citizen_sat = round((sum(ratings) / len(ratings) / 5.0 * 100), 1) if ratings else None

    # 2. Projects Aggregation
    project_base = select(Project)
    if effective_ward_id:
        project_base = project_base.where(Project.ward_id == effective_ward_id)

    res_proj = await db.execute(project_base)
    all_projects = res_proj.scalars().all()

    total_p = len(all_projects)
    completed_p = sum(1 for p in all_projects if p.status == ProjectStatusEnum.COMPLETED)
    active_p = sum(1 for p in all_projects if p.status in [ProjectStatusEnum.IN_PROGRESS, ProjectStatusEnum.APPROVED])
    total_budget = sum(p.budget_inr for p in all_projects)
    total_spent = sum(p.spent_inr for p in all_projects)

    # 3. Category Distribution
    cat_dist: Dict[str, int] = {}
    for c in all_complaints:
        cat_key = c.category.value
        cat_dist[cat_key] = cat_dist.get(cat_key, 0) + 1

    # 4. Status Distribution
    status_dist: Dict[str, int] = {}
    for c in all_complaints:
        s_key = c.status.value
        status_dist[s_key] = status_dist.get(s_key, 0) + 1

    # 5. Ward Performance Comparison
    ward_stmt = select(Ward)
    if effective_ward_id:
        # Scoped requests only describe the scoped ward (previously every ward
        # was listed with the scoped ward's complaint totals).
        ward_stmt = ward_stmt.where(Ward.id == effective_ward_id)
    res_wards = await db.execute(ward_stmt)
    wards = res_wards.scalars().all()
    # NOTE: Ward.health_score is a stored value, not computed from complaint data.
    # Only wards that actually have a stored score are averaged (NULL = unknown).
    stored_scores = [w.health_score for w in wards if w.health_score is not None]
    ward_health_avg = round(sum(stored_scores) / len(stored_scores), 1) if stored_scores else None

    ward_perf = []
    for w in wards:
        w_complaints = [c for c in all_complaints if c.ward_id == w.id]
        w_resolved = sum(1 for c in w_complaints if c.status in [ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED])
        w_total = len(w_complaints)
        w_rate = round((w_resolved / w_total * 100), 1) if w_total > 0 else None

        ward_perf.append({
            "ward_id": w.id,
            "ward_number": w.ward_number,
            "ward_name": w.name,
            "health_score": w.health_score,
            "total_complaints": w_total,
            "resolved_complaints": w_resolved,
            "resolution_rate_pct": w_rate,
        })

    # 6. GAP 7 FIX: Monthly trend from real DB data (last 5 months)
    monthly_trend = []
    now = datetime.now(timezone.utc)
    for months_back in range(4, -1, -1):  # 4 months ago → current month
        month_start, month_end = _month_window(now, months_back)

        month_complaints = [
            c for c in all_complaints
            if month_start <= c.created_at.replace(tzinfo=timezone.utc) < month_end
        ] if all_complaints and all_complaints[0].created_at.tzinfo else [
            c for c in all_complaints
            if month_start.replace(tzinfo=None) <= c.created_at < month_end.replace(tzinfo=None)
        ]

        filed = len(month_complaints)
        resolved = sum(
            1 for c in month_complaints
            if c.status in [ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED]
        )
        monthly_trend.append({
            "month": month_start.strftime("%b"),
            "filed": filed,
            "resolved": resolved,
        })

    return AnalyticsSummaryResponse(
        total_complaints=total_c,
        resolved_complaints=resolved_c,
        in_progress_complaints=in_prog_c,
        pending_complaints=pending_c,
        resolution_rate_pct=resolution_rate,
        avg_resolution_hours=avg_res_hours,
        total_projects=total_p,
        completed_projects=completed_p,
        active_projects=active_p,
        total_budget_allocated=total_budget,
        total_budget_spent=total_spent,
        ward_health_score_avg=ward_health_avg,
        citizen_satisfaction_score=citizen_sat,
        citizen_rating_count=len(ratings),
        resolution_time_sample_count=len(res_times),
        category_distribution=cat_dist,
        status_distribution=status_dist,
        ward_performance=ward_perf,
        monthly_trend=monthly_trend,
    )


@router.get("/potholes")
async def get_pothole_analytics(
    ward_id: Optional[str] = None,
    # GAP 10: Pothole-specific analytics endpoint
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Pothole-specific analytics: counts by severity, status, ward distribution,
    and monthly trend. Scoped by role automatically.
    """
    effective_ward_id = ward_id
    if current_user.role == RoleEnum.NAGAR_SEVAK and current_user.ward_id:
        effective_ward_id = current_user.ward_id
    elif current_user.role not in (RoleEnum.ADMIN, RoleEnum.OFFICER) and current_user.ward_id:
        effective_ward_id = current_user.ward_id

    stmt = select(Complaint).where(Complaint.category == ComplaintCategoryEnum.ROADS_POTHOLES)
    if effective_ward_id:
        stmt = stmt.where(Complaint.ward_id == effective_ward_id)

    res = await db.execute(stmt)
    potholes = res.scalars().all()

    total = len(potholes)

    # By severity (reuses priority field)
    by_severity: Dict[str, int] = {}
    for p in potholes:
        sev = p.priority.value
        by_severity[sev] = by_severity.get(sev, 0) + 1

    # By status
    by_status: Dict[str, int] = {}
    for p in potholes:
        s = p.status.value
        by_status[s] = by_status.get(s, 0) + 1

    resolved = sum(1 for p in potholes if p.status in [ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED])
    in_progress = sum(1 for p in potholes if p.status in [ComplaintStatusEnum.IN_PROGRESS, ComplaintStatusEnum.ASSIGNED, ComplaintStatusEnum.UNDER_REVIEW])
    pending = sum(1 for p in potholes if p.status == ComplaintStatusEnum.SUBMITTED)

    # By ward distribution
    by_ward: Dict[str, int] = {}
    for p in potholes:
        ward_name = p.ward.name if p.ward else "Unknown"
        by_ward[ward_name] = by_ward.get(ward_name, 0) + 1

    # Avg resolution time for potholes
    res_times = []
    for p in potholes:
        if p.resolved_at and p.created_at:
            hrs = (p.resolved_at - p.created_at).total_seconds() / 3600.0
            if hrs > 0:
                res_times.append(hrs)
    avg_resolution_hours = round(sum(res_times) / len(res_times), 1) if res_times else None

    # Monthly trend (last 5 months)
    now = datetime.now(timezone.utc)
    monthly_trend = []
    for months_back in range(4, -1, -1):
        month_start, month_end = _month_window(now, months_back)

        try:
            month_potholes = [
                p for p in potholes
                if month_start <= p.created_at.replace(tzinfo=timezone.utc) < month_end
            ]
        except TypeError:
            month_potholes = [
                p for p in potholes
                if month_start.replace(tzinfo=None) <= p.created_at < month_end.replace(tzinfo=None)
            ]

        filed = len(month_potholes)
        month_resolved = sum(
            1 for p in month_potholes
            if p.status in [ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED]
        )
        monthly_trend.append({
            "month": month_start.strftime("%b"),
            "reported": filed,
            "resolved": month_resolved,
        })

    return {
        "total_potholes": total,
        "resolved": resolved,
        "in_progress": in_progress,
        "pending": pending,
        "resolution_rate_pct": round((resolved / total * 100), 1) if total > 0 else None,
        "avg_resolution_hours": avg_resolution_hours,
        "by_severity": by_severity,
        "by_status": by_status,
        "by_ward": by_ward,
        "monthly_trend": monthly_trend,
        "note": "AI/computer vision verification: MANUAL ASSESSMENT (AI Vision not connected). Severity mapped from complaint priority field.",
    }


# --------------------------------------------------------------------------- #
# Department workload, monthly trends and feedback metrics.
#
# Every complaint figure is restricted by complaint_scope_filter, the same
# rule set the complaint endpoints use, so analytics can never reveal counts
# for complaints the caller could not open. Statistics with no underlying data
# are None, never a placeholder.
# --------------------------------------------------------------------------- #

CLOSED_STATUSES = (ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED)
INACTIVE_STATUSES = CLOSED_STATUSES + (ComplaintStatusEnum.REJECTED,)


def _as_utc(dt: Optional[datetime]) -> Optional[datetime]:
    """SQLite returns naive datetimes; stored values are UTC."""
    if dt is None:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def _resolution_hours(c: Complaint) -> Optional[float]:
    created, resolved = _as_utc(c.created_at), _as_utc(c.resolved_at)
    if not created or not resolved:
        return None
    hours = (resolved - created).total_seconds() / 3600.0
    return hours if hours > 0 else None


def _avg(values: List[float]) -> Optional[float]:
    return round(sum(values) / len(values), 1) if values else None


async def _scoped_complaints(db: AsyncSession, user: User, ward_id: Optional[str]) -> List[Complaint]:
    stmt = select(Complaint).where(complaint_scope_filter(user))
    if ward_id:
        stmt = stmt.where(Complaint.ward_id == ward_id)  # can only narrow the scope
    return list((await db.execute(stmt)).scalars().all())


@router.get("/departments")
async def get_department_workload(
    ward_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Complaint workload per department within the caller's scope.

    Complaints with no department are reported in a separate row
    (department_id = None) rather than being dropped.
    """
    complaints = await _scoped_complaints(db, current_user, ward_id)
    dept_ids = {c.department_id for c in complaints if c.department_id}
    names: Dict[str, Department] = {}
    if dept_ids:
        rows = await db.execute(select(Department).where(Department.id.in_(dept_ids)))
        names = {d.id: d for d in rows.scalars().all()}

    groups: Dict[Optional[str], List[Complaint]] = {}
    for c in complaints:
        groups.setdefault(c.department_id, []).append(c)

    result = []
    for dept_id, items in groups.items():
        hours = [h for h in (_resolution_hours(c) for c in items) if h is not None]
        dept = names.get(dept_id) if dept_id else None
        result.append({
            "department_id": dept_id,
            "department_code": dept.code if dept else None,
            "department_name": dept.name if dept else None,
            "total": len(items),
            "open": sum(1 for c in items if c.status not in INACTIVE_STATUSES),
            "resolved": sum(1 for c in items if c.status in CLOSED_STATUSES),
            "rejected": sum(1 for c in items if c.status == ComplaintStatusEnum.REJECTED),
            "avg_resolution_hours": _avg(hours),
            "resolution_time_sample_count": len(hours),
        })
    # Busiest first; the unassigned row sorts by its own counts like any other.
    result.sort(key=lambda r: (-r["open"], -r["total"], r["department_name"] or "~"))
    return {"departments": result, "total_complaints": len(complaints)}


@router.get("/trends")
async def get_monthly_trends(
    months: int = Query(12, ge=1, le=24),
    ward_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Per calendar month (UTC), oldest first: complaints filed (by created_at)
    and complaints resolved (by resolved_at) within the caller's scope."""
    complaints = await _scoped_complaints(db, current_user, ward_id)
    now = datetime.now(timezone.utc)
    trend = []
    for months_back in range(months - 1, -1, -1):
        start, end = _month_window(now, months_back)
        filed = [c for c in complaints if start <= _as_utc(c.created_at) < end]
        resolved = [c for c in complaints if c.resolved_at and start <= _as_utc(c.resolved_at) < end]
        hours = [h for h in (_resolution_hours(c) for c in resolved) if h is not None]
        trend.append({
            "month": start.strftime("%Y-%m"),
            "label": start.strftime("%b %Y"),
            "filed": len(filed),
            "resolved": len(resolved),
            "avg_resolution_hours": _avg(hours),
        })
    return {"months": trend}


def _rating_stats(ratings: List[int]) -> Dict[str, Any]:
    return {
        "count": len(ratings),
        "average": round(sum(ratings) / len(ratings), 2) if ratings else None,
        "distribution": {str(star): sum(1 for r in ratings if r == star) for star in range(1, 6)},
    }


@router.get("/feedback")
async def get_feedback_metrics(
    ward_id: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Only ratings citizens actually gave:
    - complaint_ratings: Complaint.citizen_rating on complaints in the caller's scope
      (complaints without a rating are not counted);
    - public_feedback: ratings on public CitizenFeedback entries (already public
      via GET /feedback). A Nagar Sevak sees only their own ward, and nothing
      if they have no ward.
    """
    complaints = await _scoped_complaints(db, current_user, ward_id)
    complaint_ratings = [c.citizen_rating for c in complaints if c.citizen_rating is not None]

    fb_stmt = select(CitizenFeedback.rating).where(CitizenFeedback.is_public == True)  # noqa: E712
    if current_user.role == RoleEnum.NAGAR_SEVAK:
        if not current_user.ward_id or (ward_id and ward_id != current_user.ward_id):
            fb_stmt = fb_stmt.where(false())
        else:
            fb_stmt = fb_stmt.where(CitizenFeedback.ward_id == current_user.ward_id)
    elif ward_id:
        fb_stmt = fb_stmt.where(CitizenFeedback.ward_id == ward_id)
    feedback_ratings = list((await db.execute(fb_stmt)).scalars().all())

    return {
        "complaint_ratings": _rating_stats(complaint_ratings),
        "public_feedback": _rating_stats(feedback_ratings),
    }
