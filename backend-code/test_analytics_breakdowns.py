"""Department workload, monthly trends and feedback metrics (/analytics).

Most tests use their own throwaway SQLite database under pytest's tmp_path and
call the endpoint functions directly; the parameter-validation tests go
through HTTP against the conftest temp database. No real database is opened.
"""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import app.models  # noqa: F401
from app.api.v1.analytics import (
    _month_window, get_department_workload, get_feedback_metrics, get_monthly_trends,
)
from app.core.database import AsyncSessionLocal, Base, engine as app_engine
from app.core.security import create_access_token
from app.main import app
from app.models.complaint import (
    Complaint, ComplaintCategoryEnum, ComplaintPriorityEnum, ComplaintStatusEnum as S,
)
from app.models.municipal import CitizenFeedback
from app.models.user import RoleEnum, User
from app.models.ward import Department, Ward

ADMIN = SimpleNamespace(id="admin-x", role=RoleEnum.ADMIN, ward_id=None, department_id=None)


@pytest_asyncio.fixture
async def db(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'breakdowns.db').as_posix()}")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, expire_on_commit=False)
    async with maker() as session:
        yield session
    await engine.dispose()


_n = 0


def complaint(citizen, ward, dept=None, status=S.SUBMITTED, created_at=None, resolved_at=None,
              rating=None, engineer=None):
    global _n
    _n += 1
    kw = dict(
        tracking_number=f"BRK-{_n:05d}", title="t", description="Breakdown test",
        category=ComplaintCategoryEnum.ROADS_POTHOLES, priority=ComplaintPriorityEnum.MEDIUM,
        status=status, citizen_id=citizen.id, ward_id=ward.id,
        department_id=dept.id if dept else None, latitude=19.4, longitude=72.8,
        resolved_at=resolved_at, citizen_rating=rating,
        assigned_engineer_id=engineer.id if engineer else None,
    )
    if created_at:
        kw["created_at"] = created_at
    return Complaint(**kw)


@pytest_asyncio.fixture
async def base(db):
    """Two wards, two departments, one citizen."""
    wa, wb = Ward(ward_number=1, name="Ward A"), Ward(ward_number=2, name="Ward B")
    roads, water = Department(code="RDS", name="Roads"), Department(code="WTR", name="Water")
    citizen = User(email="c@example.org", full_name="Citizen", hashed_password="x", role=RoleEnum.CITIZEN)
    db.add_all([wa, wb, roads, water, citizen])
    await db.commit()
    return SimpleNamespace(wa=wa, wb=wb, roads=roads, water=water, citizen=citizen)


async def add(db, *objs):
    db.add_all(objs)
    await db.commit()


def staff(role, ward=None, dept=None, uid="staff-x"):
    return SimpleNamespace(id=uid, role=role, ward_id=ward.id if ward else None,
                           department_id=dept.id if dept else None)


# --------------------------------------------------------------------------- #
# Department workload
# --------------------------------------------------------------------------- #

async def test_workload_groups_by_department_with_unassigned_row(db, base):
    t0 = datetime(2026, 5, 1, tzinfo=timezone.utc)
    await add(db,
        complaint(base.citizen, base.wa, base.roads, S.SUBMITTED),
        complaint(base.citizen, base.wa, base.roads, S.IN_PROGRESS),
        complaint(base.citizen, base.wa, base.roads, S.RESOLVED, created_at=t0, resolved_at=t0 + timedelta(hours=10)),
        complaint(base.citizen, base.wb, base.water, S.REJECTED),
        complaint(base.citizen, base.wb, None, S.SUBMITTED),
    )
    out = await get_department_workload(ward_id=None, current_user=ADMIN, db=db)
    rows = {r["department_code"]: r for r in out["departments"]}
    assert out["total_complaints"] == 5
    assert rows["RDS"] == {
        "department_id": base.roads.id, "department_code": "RDS", "department_name": "Roads",
        "total": 3, "open": 2, "resolved": 1, "rejected": 0,
        "avg_resolution_hours": 10.0, "resolution_time_sample_count": 1,
    }
    assert rows["WTR"]["open"] == 0 and rows["WTR"]["rejected"] == 1
    assert rows["WTR"]["avg_resolution_hours"] is None
    assert rows[None]["department_id"] is None and rows[None]["total"] == 1


async def test_workload_with_no_complaints_is_empty_not_invented(db, base):
    out = await get_department_workload(ward_id=None, current_user=ADMIN, db=db)
    assert out == {"departments": [], "total_complaints": 0}


async def test_workload_respects_complaint_scope(db, base):
    await add(db,
        complaint(base.citizen, base.wa, base.roads),
        complaint(base.citizen, base.wb, base.water),
    )
    eng = staff(RoleEnum.ENGINEER, dept=base.roads)
    out = await get_department_workload(ward_id=None, current_user=eng, db=db)
    assert [r["department_code"] for r in out["departments"]] == ["RDS"]

    for nobody in (staff(RoleEnum.NAGAR_SEVAK), staff(RoleEnum.CONTRACTOR), staff(RoleEnum.ENGINEER)):
        out = await get_department_workload(ward_id=None, current_user=nobody, db=db)
        assert out["total_complaints"] == 0, nobody.role

    ns_a = staff(RoleEnum.NAGAR_SEVAK, ward=base.wa)
    # A ward filter can narrow the scope but never widen it.
    out = await get_department_workload(ward_id=base.wb.id, current_user=ns_a, db=db)
    assert out["total_complaints"] == 0


async def test_workload_ward_filter_for_admin(db, base):
    await add(db, complaint(base.citizen, base.wa, base.roads), complaint(base.citizen, base.wb, base.water))
    out = await get_department_workload(ward_id=base.wb.id, current_user=ADMIN, db=db)
    assert [r["department_code"] for r in out["departments"]] == ["WTR"]


# --------------------------------------------------------------------------- #
# Monthly trends
# --------------------------------------------------------------------------- #

def mid_month(months_back):
    start, _ = _month_window(datetime.now(timezone.utc), months_back)
    return start + timedelta(days=10)


async def test_trends_count_filed_by_creation_and_resolved_by_resolution_month(db, base):
    await add(db,
        # Filed 2 months ago, resolved last month.
        complaint(base.citizen, base.wa, status=S.RESOLVED, created_at=mid_month(2), resolved_at=mid_month(1)),
        complaint(base.citizen, base.wa, created_at=mid_month(2)),
        complaint(base.citizen, base.wa, created_at=mid_month(0)),
        complaint(base.citizen, base.wa, created_at=mid_month(5)),  # outside a 3-month window
    )
    out = await get_monthly_trends(months=3, ward_id=None, current_user=ADMIN, db=db)
    months = out["months"]
    assert [m["month"] for m in months] == [mid_month(k).strftime("%Y-%m") for k in (2, 1, 0)]
    assert [m["filed"] for m in months] == [2, 0, 1]
    assert [m["resolved"] for m in months] == [0, 1, 0]
    assert months[1]["avg_resolution_hours"] == round((mid_month(1) - mid_month(2)).total_seconds() / 3600, 1)
    assert months[0]["avg_resolution_hours"] is None


async def test_trends_are_all_zero_with_no_data(db, base):
    out = await get_monthly_trends(months=12, ward_id=None, current_user=ADMIN, db=db)
    assert len(out["months"]) == 12
    assert all(m["filed"] == 0 and m["resolved"] == 0 and m["avg_resolution_hours"] is None for m in out["months"])


async def test_trends_respect_scope(db, base):
    await add(db,
        complaint(base.citizen, base.wa, created_at=mid_month(0)),
        complaint(base.citizen, base.wb, created_at=mid_month(0)),
    )
    ns_a = staff(RoleEnum.NAGAR_SEVAK, ward=base.wa)
    out = await get_monthly_trends(months=1, ward_id=None, current_user=ns_a, db=db)
    assert out["months"][0]["filed"] == 1
    out = await get_monthly_trends(months=1, ward_id=None, current_user=staff(RoleEnum.NAGAR_SEVAK), db=db)
    assert out["months"][0]["filed"] == 0


# --------------------------------------------------------------------------- #
# Feedback metrics
# --------------------------------------------------------------------------- #

async def test_feedback_uses_only_given_ratings(db, base):
    await add(db,
        complaint(base.citizen, base.wa, status=S.RESOLVED, rating=5),
        complaint(base.citizen, base.wa, status=S.RESOLVED, rating=2),
        complaint(base.citizen, base.wa, status=S.RESOLVED),  # no rating: not counted
        CitizenFeedback(citizen_id=base.citizen.id, ward_id=base.wa.id, rating=4, title="ok", comment="Good work done", is_public=True),
        CitizenFeedback(citizen_id=base.citizen.id, ward_id=base.wa.id, rating=1, title="private", comment="Not public at all", is_public=False),
    )
    out = await get_feedback_metrics(ward_id=None, current_user=ADMIN, db=db)
    assert out["complaint_ratings"] == {
        "count": 2, "average": 3.5, "distribution": {"1": 0, "2": 1, "3": 0, "4": 0, "5": 1},
    }
    assert out["public_feedback"]["count"] == 1
    assert out["public_feedback"]["average"] == 4.0


async def test_feedback_with_no_ratings_has_null_average(db, base):
    await add(db, complaint(base.citizen, base.wa))
    out = await get_feedback_metrics(ward_id=None, current_user=ADMIN, db=db)
    for key in ("complaint_ratings", "public_feedback"):
        assert out[key]["count"] == 0 and out[key]["average"] is None


async def test_feedback_scope_for_nagar_sevak(db, base):
    await add(db,
        complaint(base.citizen, base.wa, rating=5),
        complaint(base.citizen, base.wb, rating=1),
        CitizenFeedback(citizen_id=base.citizen.id, ward_id=base.wa.id, rating=5, title="a", comment="Ward A feedback", is_public=True),
        CitizenFeedback(citizen_id=base.citizen.id, ward_id=base.wb.id, rating=1, title="b", comment="Ward B feedback", is_public=True),
    )
    ns_a = staff(RoleEnum.NAGAR_SEVAK, ward=base.wa)
    out = await get_feedback_metrics(ward_id=None, current_user=ns_a, db=db)
    assert out["complaint_ratings"]["count"] == 1 and out["complaint_ratings"]["average"] == 5.0
    assert out["public_feedback"]["count"] == 1 and out["public_feedback"]["average"] == 5.0

    # Asking for another ward returns nothing rather than that ward's data.
    out = await get_feedback_metrics(ward_id=base.wb.id, current_user=ns_a, db=db)
    assert out["complaint_ratings"]["count"] == 0 and out["public_feedback"]["count"] == 0

    out = await get_feedback_metrics(ward_id=None, current_user=staff(RoleEnum.NAGAR_SEVAK), db=db)
    assert out["complaint_ratings"]["count"] == 0 and out["public_feedback"]["count"] == 0


# --------------------------------------------------------------------------- #
# HTTP: authentication and parameter bounds
# --------------------------------------------------------------------------- #

@pytest_asyncio.fixture
async def http_admin():
    async with app_engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as s:
        u = User(email=f"breakdown-admin-{datetime.now().timestamp()}@example.org", full_name="A",
                 hashed_password="x", role=RoleEnum.ADMIN, is_active=True)
        s.add(u)
        await s.commit()
    token = create_access_token(subject=u.id, role=u.role.value, permissions=[])
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.parametrize("path", ["/api/v1/analytics/departments", "/api/v1/analytics/trends", "/api/v1/analytics/feedback"])
async def test_endpoints_require_authentication(path):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        assert (await c.get(path)).status_code == 401


async def test_trend_month_bounds(http_admin):
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as c:
        for months, code in ((0, 422), (25, 422), (1, 200), (24, 200)):
            r = await c.get("/api/v1/analytics/trends", params={"months": months}, headers=http_admin)
            assert r.status_code == code, (months, r.text)
            if code == 200:
                assert len(r.json()["months"]) == months
