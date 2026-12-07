import uuid
import random
from datetime import datetime, timezone, timedelta
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, and_, or_, desc, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.permissions import get_current_user
from app.core.complaint_scope import complaint_scope_filter, can_access_complaint
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.models.complaint import (
    Complaint, ComplaintEvidence, ComplaintStatusHistory, ComplaintComment,
    ComplaintCategoryEnum, ComplaintStatusEnum, ComplaintPriorityEnum,
    EvidenceSourceEnum, VerificationStatusEnum
)
from app.models.municipal import Notification
from app.schemas.complaint import (
    ComplaintCreate, ComplaintStatusUpdate, CitizenRatingUpdate,
    ComplaintCommentCreate, ComplaintResponse, ComplaintDetailResponse,
    ComplaintEvidenceResponse, ComplaintStatusHistoryResponse, ComplaintCommentResponse,
    ComplaintGeoPoint,
)
from app.services.audit import audit_logger
from app.services.evidence_verification import evidence_verifier
from app.services.storage import storage_service
from app.core.complaint_workflow import (
    check_transition, REMARKS_REQUIRED, CITIZEN_MESSAGES, complaint_link,
)

router = APIRouter(prefix="/complaints", tags=["Complaints"])


def generate_tracking_number() -> str:
    rand_digits = random.randint(10000, 99999)
    return f"CIV-{datetime.now(timezone.utc).year}-{rand_digits}"


def serialize_complaint(c: Complaint) -> ComplaintResponse:
    primary_img = None
    if c.evidence and len(c.evidence) > 0:
        primary_img = c.evidence[0].file_url

    return ComplaintResponse(
        id=c.id,
        tracking_number=c.tracking_number,
        title=c.title,
        description=c.description,
        category=c.category,
        status=c.status,
        priority=c.priority,
        citizen_id=c.citizen_id,
        citizen_name=c.citizen.full_name if c.citizen else None,
        ward_id=c.ward_id,
        ward_name=c.ward.name if c.ward else None,
        ward_number=c.ward.ward_number if c.ward else None,
        department_id=c.department_id,
        department_name=c.department.name if c.department else None,
        assigned_officer_id=c.assigned_officer_id,
        assigned_officer_name=c.assigned_officer.full_name if c.assigned_officer else None,
        assigned_engineer_id=c.assigned_engineer_id,
        assigned_engineer_name=c.assigned_engineer.full_name if c.assigned_engineer else None,
        latitude=c.latitude,
        longitude=c.longitude,
        location_source=c.location_source,
        is_gps_verified=bool(c.is_gps_verified),
        address=c.address,
        landmark=c.landmark,
        sla_deadline=c.sla_deadline,
        resolved_at=c.resolved_at,
        resolution_notes=c.resolution_notes,
        resolution_evidence_url=c.resolution_evidence_url,
        citizen_rating=c.citizen_rating,
        citizen_feedback=c.citizen_feedback,
        is_closed_by_citizen=c.is_closed_by_citizen,
        evidence_count=len(c.evidence) if c.evidence else 0,
        primary_image_url=primary_img,
        created_at=c.created_at,
        updated_at=c.updated_at,
    )


def serialize_complaint_detail(c: Complaint, viewer: Optional[User] = None) -> ComplaintDetailResponse:
    # Internal (staff-only) comments are never sent to citizens.
    hide_internal = viewer is not None and viewer.role == RoleEnum.CITIZEN
    base = serialize_complaint(c)
    
    evidence_list = [
        ComplaintEvidenceResponse(
            id=e.id,
            file_url=e.file_url,
            thumbnail_url=e.thumbnail_url,
            file_type=e.file_type,
            file_size_bytes=e.file_size_bytes,
            source=e.source,
            sha256_hash=e.sha256_hash,
            latitude=e.latitude,
            longitude=e.longitude,
            captured_at=e.captured_at,
            verification_status=e.verification_status,
            verification_score=e.verification_score,
            verification_notes=e.verification_notes,
            created_at=e.created_at,
        ) for e in (c.evidence or [])
    ]

    history_list = [
        ComplaintStatusHistoryResponse(
            id=h.id,
            from_status=h.from_status,
            to_status=h.to_status,
            remarks=h.remarks,
            changed_by_name=h.changed_by_name,
            changed_by_role=h.changed_by_role,
            created_at=h.created_at,
        ) for h in (c.status_history or [])
    ]

    comments_list = [
        ComplaintCommentResponse(
            id=comm.id,
            user_id=comm.user_id,
            user_name=comm.user_name,
            user_role=comm.user_role,
            comment=comm.comment,
            is_internal=comm.is_internal,
            created_at=comm.created_at,
        ) for comm in (c.comments or [])
        if not (hide_internal and comm.is_internal)
    ]

    return ComplaintDetailResponse(
        **base.model_dump(),
        evidence=evidence_list,
        status_history=history_list,
        comments=comments_list,
    )


@router.get("", response_model=List[ComplaintResponse])
async def list_complaints(
    status_filter: Optional[ComplaintStatusEnum] = None,
    category_filter: Optional[ComplaintCategoryEnum] = None,
    ward_id: Optional[str] = None,
    department_id: Optional[str] = None,
    scope: Optional[str] = None,  # 'own', 'ward', 'all'
    search: Optional[str] = None,
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    List complaints with scope-based authorization filters applied in database query:
    rules live in app.core.complaint_scope.complaint_scope_filter.
    """
    stmt = select(Complaint).order_by(desc(Complaint.created_at))

    # Strict RBAC scope filtering (see app/core/complaint_scope.py).
    # The old citizen scope='nearby' branch returned other citizens' full
    # records (including names); public map data now comes only from
    # /complaints/nearby/geo, which returns minimal fields.
    stmt = stmt.where(complaint_scope_filter(current_user))

    # Optional query filters (Admin or allowed scopes)
    if status_filter:
        stmt = stmt.where(Complaint.status == status_filter)
    if category_filter:
        stmt = stmt.where(Complaint.category == category_filter)
    # ward_id/department_id filters only for ADMIN — prevents scope bypass by non-admin roles
    if ward_id and current_user.role == RoleEnum.ADMIN:
        stmt = stmt.where(Complaint.ward_id == ward_id)
    if department_id and current_user.role == RoleEnum.ADMIN:
        stmt = stmt.where(Complaint.department_id == department_id)

    if search:
        search_term = f"%{search.strip()}%"
        stmt = stmt.where(
            or_(
                Complaint.title.ilike(search_term),
                Complaint.tracking_number.ilike(search_term),
                Complaint.description.ilike(search_term),
                Complaint.address.ilike(search_term)
            )
        )

    stmt = stmt.offset(offset).limit(limit)
    result = await db.execute(stmt)
    complaints = result.scalars().all()
    return [serialize_complaint(c) for c in complaints]


@router.get("/nearby/geo", response_model=List[ComplaintGeoPoint])
async def get_nearby_complaints(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
    radius_km: float = Query(5.0, ge=0.5, le=25.0),
    limit: int = Query(30, ge=1, le=50),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Complaint markers within a radius.

    - Citizens get every complaint in the radius, but only public fields
      (location, category, status); their own complaints also carry the
      tracking number and title.
    - All other roles get only complaints inside their scope.
    - No response ever contains citizen names or contact details.
    """
    deg_lat = radius_km / 111.0
    deg_lon = radius_km / (111.0 * 0.9)  # approx for mid-latitudes

    stmt = select(Complaint).where(
        and_(
            Complaint.latitude.between(lat - deg_lat, lat + deg_lat),
            Complaint.longitude.between(lon - deg_lon, lon + deg_lon),
        )
    )
    if current_user.role != RoleEnum.CITIZEN:
        stmt = stmt.where(complaint_scope_filter(current_user))
    stmt = stmt.order_by(desc(Complaint.created_at)).limit(limit)

    result = await db.execute(stmt)
    points = []
    for c in result.scalars().all():
        authorized = can_access_complaint(current_user, c)
        points.append(ComplaintGeoPoint(
            id=c.id,
            category=c.category,
            status=c.status,
            latitude=c.latitude,
            longitude=c.longitude,
            ward_number=c.ward.ward_number if c.ward else None,
            in_scope=authorized,
            tracking_number=c.tracking_number if authorized else None,
            title=c.title if authorized else None,
            created_at=c.created_at if authorized else None,
        ))
    return points


@router.get("/check-duplicate", response_model=dict)
async def check_duplicate_complaint(
    lat: float = Query(..., description="Latitude of the new report"),
    lon: float = Query(..., description="Longitude of the new report"),
    category: ComplaintCategoryEnum = Query(..., description="Complaint category to check"),
    radius_km: float = Query(0.1, ge=0.01, le=1.0, description="Search radius in km"),
    days_back: int = Query(30, ge=1, le=90, description="Days to look back for duplicates"),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Check if a similar complaint already exists near the given coordinates.
    Used to warn citizen before submitting (especially for pothole reports).
    Returns: { is_duplicate: bool, nearby_count: int, nearest_complaint: {...} | null }
    """
    deg_lat = radius_km / 111.0
    deg_lon = radius_km / (111.0 * 0.9)
    cutoff_date = datetime.now(timezone.utc) - timedelta(days=days_back)

    stmt = select(Complaint).where(
        and_(
            Complaint.category == category,
            Complaint.latitude.between(lat - deg_lat, lat + deg_lat),
            Complaint.longitude.between(lon - deg_lon, lon + deg_lon),
            Complaint.created_at >= cutoff_date,
            Complaint.status.notin_([
                ComplaintStatusEnum.REJECTED,
                ComplaintStatusEnum.CLOSED,
                ComplaintStatusEnum.RESOLVED,
            ]),
        )
    ).order_by(desc(Complaint.created_at)).limit(5)

    result = await db.execute(stmt)
    nearby = result.scalars().all()

    nearest = None
    if nearby:
        c = nearby[0]
        nearest = {
            "id": c.id,
            "tracking_number": c.tracking_number,
            "title": c.title,
            "status": c.status.value,
            "priority": c.priority.value,
            "ward_name": c.ward.name if c.ward else None,
            "created_at": c.created_at.isoformat(),
        }

    return {
        "is_duplicate": len(nearby) > 0,
        "nearby_count": len(nearby),
        "nearest_complaint": nearest,
        "message": f"Found {len(nearby)} similar report(s) within {radius_km*1000:.0f}m in the last {days_back} days." if nearby else "No similar nearby reports found."
    }


@router.post("", response_model=ComplaintDetailResponse, status_code=status.HTTP_201_CREATED)
async def create_complaint(
    payload: ComplaintCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    # --- Location: real device GPS, or a manually entered address + ward. ---
    has_coords = payload.latitude is not None and payload.longitude is not None
    if (payload.latitude is None) != (payload.longitude is None):
        raise HTTPException(status_code=422, detail="Provide both latitude and longitude, or neither.")
    address = (payload.address or "").strip() or None
    if not has_coords and not address:
        raise HTTPException(
            status_code=422,
            detail="A location is required: capture device GPS, or enter the address manually.",
        )
    location_source = payload.location_source or ("GPS" if has_coords else "MANUAL")
    if location_source == "GPS" and not has_coords:
        raise HTTPException(status_code=422, detail="location_source=GPS requires latitude and longitude.")

    ward_res = await db.execute(select(Ward.id).where(Ward.id == payload.ward_id))
    if ward_res.scalar() is None:
        raise HTTPException(status_code=422, detail="Unknown ward. Select the ward where the issue is located.")

    tracking_no = generate_tracking_number()

    # Auto-resolve department from category if not provided. Only departments
    # that actually exist are used; there is no "first department" fallback, so
    # unmapped categories stay unassigned for manual triage.
    dept_id = payload.department_id
    if not dept_id:
        dept_code_map = {
            ComplaintCategoryEnum.ROADS_POTHOLES: ["PWD", "RDS"],
            ComplaintCategoryEnum.GARBAGE_WASTE: ["SAN"],
            ComplaintCategoryEnum.SANITATION: ["SAN"],
            ComplaintCategoryEnum.WATER_LEAKAGE: ["WTR"],
            ComplaintCategoryEnum.DRAINAGE: ["WTR"],
            ComplaintCategoryEnum.HEALTH: ["HLT"],
            ComplaintCategoryEnum.STREETLIGHTS: ["PWR"],
            ComplaintCategoryEnum.ELECTRICITY: ["PWR"],
        }
        for dept_code in dept_code_map.get(payload.category, []):
            dept_res = await db.execute(select(Department).where(Department.code == dept_code))
            dept_obj = dept_res.scalars().first()
            if dept_obj:
                dept_id = dept_obj.id
                break

    # SLA deadline only when the responsible department defines one.
    sla_deadline = None
    if dept_id:
        sla_res = await db.execute(select(Department.sla_hours_default).where(Department.id == dept_id))
        sla_hours = sla_res.scalar()
        if sla_hours:
            sla_deadline = datetime.now(timezone.utc) + timedelta(hours=sla_hours)

    new_complaint = Complaint(
        tracking_number=tracking_no,
        title=payload.title.strip(),
        description=payload.description.strip(),
        category=payload.category,
        status=ComplaintStatusEnum.SUBMITTED,
        priority=payload.priority,
        citizen_id=current_user.id,
        ward_id=payload.ward_id,
        department_id=dept_id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        location_source=location_source,
        is_gps_verified=(location_source == "GPS"),
        address=address,
        landmark=payload.landmark,
        sla_deadline=sla_deadline,
        is_closed_by_citizen=False,
    )
    db.add(new_complaint)
    await db.flush()  # to get new_complaint.id

    # Add initial status history entry
    init_history = ComplaintStatusHistory(
        complaint_id=new_complaint.id,
        from_status=None,
        to_status=ComplaintStatusEnum.SUBMITTED,
        remarks=(
            "Complaint submitted by citizen"
            + (" with device GPS location" if location_source == "GPS" else " with a manually entered address")
            + (f" and {len(payload.evidence_items)} evidence file(s)." if payload.evidence_items else ".")
        ),
        changed_by_id=current_user.id,
        changed_by_name=current_user.full_name,
        changed_by_role=current_user.role.value,
    )
    db.add(init_history)

    # Attach evidence items and run verification pipeline
    if payload.evidence_items:
        hash_rows = await db.execute(
            select(ComplaintEvidence.sha256_hash).where(ComplaintEvidence.sha256_hash.is_not(None))
        )
        existing_hashes = {h for (h,) in hash_rows.all()}
        for ev in payload.evidence_items:
            # The checksum must match the bytes we actually stored; otherwise it is dropped
            # rather than shown as "verified".
            stored_hash = await storage_service.stored_sha256(ev.file_url)
            if stored_hash is None:
                raise HTTPException(status_code=422, detail="Evidence file was not uploaded through CivicLink storage.")
            if ev.sha256_hash and ev.sha256_hash != stored_hash:
                raise HTTPException(status_code=422, detail="Evidence checksum does not match the stored file.")
            ev.sha256_hash = stored_hash

            # Evidence coordinates are the same client-reported location (no EXIF
            # parsing), so they are not used as an independent proximity signal.
            v_status, v_score, v_notes, flags = await evidence_verifier.verify_evidence(
                file_url=ev.file_url,
                file_type=ev.file_type,
                source=ev.source,
                reported_lat=payload.latitude,
                reported_lon=payload.longitude,
                evidence_lat=None,
                evidence_lon=None,
                captured_at=ev.captured_at,
                sha256_hash=ev.sha256_hash,
                existing_hashes=existing_hashes,
            )
            existing_hashes.add(stored_hash)

            evidence_record = ComplaintEvidence(
                complaint_id=new_complaint.id,
                file_url=ev.file_url,
                thumbnail_url=ev.thumbnail_url,
                file_type=ev.file_type,
                file_size_bytes=ev.file_size_bytes,
                source=ev.source,
                sha256_hash=ev.sha256_hash,
                latitude=ev.latitude,
                longitude=ev.longitude,
                captured_at=ev.captured_at,
                metadata_json=ev.metadata_json,
                verification_status=v_status,
                verification_score=v_score,
                verification_notes=v_notes,
                uploaded_by_id=current_user.id,
            )
            db.add(evidence_record)

    # Notification for citizen
    notif = Notification(
        user_id=current_user.id,
        title="Complaint Submitted",
        message=f"Your complaint '{payload.title}' has been registered with tracking number {tracking_no}.",
        type="COMPLAINT_UPDATE",
        link_url=complaint_link(new_complaint),
    )
    db.add(notif)

      # Naya complaint pehle sirf Officer ke paas jata hai (department ke, na mile to sab officers)
    off_stmt = select(User).where(User.role == RoleEnum.OFFICER)
    if dept_id:
        off_stmt = off_stmt.where(User.department_id == dept_id)
    officers = (await db.execute(off_stmt)).scalars().all()
    if not officers:
        officers = (await db.execute(select(User).where(User.role == RoleEnum.OFFICER))).scalars().all()
    for off in officers:
        db.add(Notification(
            user_id=off.id,
            title="New complaint to verify",
            message=f"New complaint #{tracking_no} needs verification: '{payload.title}'.",
            type="COMPLAINT_UPDATE",
            link_url=complaint_link(new_complaint),
        ))
    await db.commit()
    await db.refresh(new_complaint)

    await audit_logger.log_action(
        db=db,
        actor=current_user,
        action="COMPLAINT_SUBMIT",
        module="complaints",
        record_id=new_complaint.id,
        new_state={"tracking_no": tracking_no, "category": payload.category.value, "ward_id": payload.ward_id}
    )

    return serialize_complaint_detail(new_complaint)


@router.get("/{complaint_id}", response_model=ComplaintDetailResponse)
async def get_complaint_detail(
    complaint_id: str,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Complaint).where(Complaint.id == complaint_id)
    result = await db.execute(stmt)
    complaint = result.scalars().first()

    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    # Scope validation (all roles, see app/core/complaint_scope.py)
    if not can_access_complaint(current_user, complaint):
        raise HTTPException(status_code=403, detail="You are not authorized to view this complaint.")

    return serialize_complaint_detail(complaint, current_user)


@router.patch("/{complaint_id}/status", response_model=ComplaintDetailResponse)
async def update_complaint_status(
    complaint_id: str,
    payload: ComplaintStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """
    Citizen -> Officer (verify) -> Nagar Sevak (assign engineer) -> Engineer (work)
    -> Officer (confirm) -> Citizen (notified). Rules: app/core/complaint_workflow.py
    """
    result = await db.execute(select(Complaint).where(Complaint.id == complaint_id))
    complaint = result.scalars().first()
    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")
    if not can_access_complaint(current_user, complaint):
        raise HTTPException(status_code=403, detail="This complaint is outside your assigned scope.")

    old_status = complaint.status
    new_status = payload.status

    error = check_transition(current_user.role, old_status, new_status)
    if error:
        raise HTTPException(status_code=409, detail=error)

    remarks = (payload.remarks or "").strip()
    if new_status in REMARKS_REQUIRED and not remarks:
        raise HTTPException(status_code=422, detail="Remarks are required for this action.")

    if new_status == ComplaintStatusEnum.ASSIGNED:
        if not payload.assigned_engineer_id:
            raise HTTPException(status_code=422, detail="Select an engineer to assign.")
        eng = (await db.execute(select(User).where(User.id == payload.assigned_engineer_id))).scalars().first()
        if not eng or eng.role != RoleEnum.ENGINEER or not eng.is_active:
            raise HTTPException(status_code=422, detail="Selected user is not an active engineer.")
        if complaint.department_id and eng.department_id and eng.department_id != complaint.department_id:
            raise HTTPException(status_code=422, detail="Engineer belongs to a different department.")
        complaint.assigned_engineer_id = eng.id

    if new_status == ComplaintStatusEnum.WORK_COMPLETED_PENDING_VERIFICATION:
        if not (payload.resolution_notes or "").strip():
            raise HTTPException(status_code=422, detail="Describe the completed work before submitting.")

    if new_status == ComplaintStatusEnum.VERIFIED_BY_OFFICER and current_user.role == RoleEnum.OFFICER:
        complaint.assigned_officer_id = current_user.id

    if payload.resolution_notes:
        complaint.resolution_notes = payload.resolution_notes
    if payload.resolution_evidence_url:
        complaint.resolution_evidence_url = payload.resolution_evidence_url

    now = datetime.now(timezone.utc)
    complaint.status = new_status
    complaint.updated_at = now
    if new_status == ComplaintStatusEnum.RESOLVED:
        complaint.resolved_at = now
    elif new_status == ComplaintStatusEnum.REOPENED:
        complaint.resolved_at = None

    db.add(ComplaintStatusHistory(
        complaint_id=complaint.id,
        from_status=old_status,
        to_status=new_status,
        remarks=remarks or f"Status updated from {old_status.value} to {new_status.value}",
        changed_by_id=current_user.id,
        changed_by_name=current_user.full_name,
        changed_by_role=current_user.role.value,
    ))

    # --- Notifications ---
    link = complaint_link(complaint)
    tn = complaint.tracking_number

    # Citizen: har step par. RESOLVED par alag type, taaki popup dikhe.
    if complaint.citizen_id != current_user.id:
        title, text = CITIZEN_MESSAGES.get(
            new_status, (f"Complaint status: {new_status.value}", "Your complaint was updated."))
        db.add(Notification(
            user_id=complaint.citizen_id,
            title=title,
            message=f"#{tn}: {text}" + (f" Remarks: {remarks}" if remarks else ""),
            type="COMPLAINT_RESOLVED" if new_status == ComplaintStatusEnum.RESOLVED else "COMPLAINT_UPDATE",
            link_url=link,
        ))

    # Staff: sirf agle role ko
    staff = []  # (user_id, title, message)
    if new_status == ComplaintStatusEnum.VERIFIED_BY_OFFICER:
        ns_ids = (await db.execute(
            select(User.id).where(and_(User.role == RoleEnum.NAGAR_SEVAK, User.ward_id == complaint.ward_id))
        )).scalars().all()
        staff += [(i, "Verified complaint awaiting assignment",
                   f"#{tn} was verified by an officer. Assign an engineer.") for i in ns_ids]
    elif new_status in (ComplaintStatusEnum.ASSIGNED, ComplaintStatusEnum.REWORK) and complaint.assigned_engineer_id:
        staff.append((complaint.assigned_engineer_id, "Complaint assigned to you",
                      f"#{tn} needs your attention."))
    elif new_status == ComplaintStatusEnum.WORK_COMPLETED_PENDING_VERIFICATION and complaint.assigned_officer_id:
        staff.append((complaint.assigned_officer_id, "Completed work awaiting verification",
                      f"#{tn}: the engineer reports the work is complete."))
    for uid, t, m in staff:
        if uid != current_user.id:
            db.add(Notification(user_id=uid, title=t, message=m, type="COMPLAINT_UPDATE", link_url=link))

    # TODO (Phase 4): RESOLVED par email/SMS service yahin call hogi.

    await db.commit()
    await db.refresh(complaint)

    await audit_logger.log_action(
        db=db, actor=current_user, action="COMPLAINT_STATUS_UPDATE", module="complaints",
        record_id=complaint.id,
        previous_state={"status": old_status.value},
        new_state={"status": new_status.value, "remarks": remarks},
    )
    return serialize_complaint_detail(complaint, current_user)

@router.post("/{complaint_id}/rating", response_model=ComplaintDetailResponse)
async def submit_citizen_rating(
    complaint_id: str,
    payload: CitizenRatingUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Citizen rates resolution and closes complaint."""
    stmt = select(Complaint).where(Complaint.id == complaint_id)
    result = await db.execute(stmt)
    complaint = result.scalars().first()

    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    if complaint.citizen_id != current_user.id and current_user.role != RoleEnum.ADMIN:
        raise HTTPException(status_code=403, detail="Only the reporting citizen can submit rating.")

    if complaint.status not in (ComplaintStatusEnum.RESOLVED, ComplaintStatusEnum.CLOSED):
        raise HTTPException(status_code=409, detail="You can rate a complaint only after it is resolved.")

    complaint.citizen_rating = payload.rating
    complaint.citizen_feedback = payload.feedback

    if payload.close_complaint:
        # GAP 6 FIX: Capture old_status BEFORE changing it, to record correct history
        old_status = complaint.status
        complaint.status = ComplaintStatusEnum.CLOSED
        complaint.is_closed_by_citizen = True

        history = ComplaintStatusHistory(
            complaint_id=complaint.id,
            from_status=old_status,  # correctly records the previous status, not CLOSED
            to_status=ComplaintStatusEnum.CLOSED,
            remarks=f"Citizen confirmed resolution with {payload.rating}/5 stars rating.",
            changed_by_id=current_user.id,
            changed_by_name=current_user.full_name,
            changed_by_role="CITIZEN",
        )
        db.add(history)

    await db.commit()
    await db.refresh(complaint)

    return serialize_complaint_detail(complaint, current_user)


@router.post("/{complaint_id}/comments", response_model=ComplaintCommentResponse)
async def add_complaint_comment(
    complaint_id: str,
    payload: ComplaintCommentCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    stmt = select(Complaint).where(Complaint.id == complaint_id)
    result = await db.execute(stmt)
    complaint = result.scalars().first()

    if not complaint:
        raise HTTPException(status_code=404, detail="Complaint not found.")

    # Comment scope: same rules as viewing (see app/core/complaint_scope.py)
    if not can_access_complaint(current_user, complaint):
        raise HTTPException(status_code=403, detail="This complaint is outside your assigned scope.")

    new_comment = ComplaintComment(
        complaint_id=complaint.id,
        user_id=current_user.id,
        user_name=current_user.full_name,
        user_role=current_user.role.value,
        comment=payload.comment.strip(),
        is_internal=payload.is_internal if current_user.role != RoleEnum.CITIZEN else False,
    )
    db.add(new_comment)
    await db.commit()
    await db.refresh(new_comment)

    return ComplaintCommentResponse(
        id=new_comment.id,
        user_id=new_comment.user_id,
        user_name=new_comment.user_name,
        user_role=new_comment.user_role,
        comment=new_comment.comment,
        is_internal=new_comment.is_internal,
        created_at=new_comment.created_at,
    )
