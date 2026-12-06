"""Offset/limit pagination on the public and per-user list endpoints.

Rows are created in the temporary test database (conftest.py) under a ward,
department and user that belong only to this module, and every request filters
on them, so other test modules' rows cannot affect the counts.
"""
from datetime import date, timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

import app.models  # noqa: F401
from app.core.database import AsyncSessionLocal, Base, engine
from app.core.security import create_access_token
from app.main import app
from app.models.municipal import (
    Announcement, AnnouncementStatusEnum, CitizenFeedback, CleaningSchedule,
    EmergencyService, MunicipalOfficial, Notification,
)
from app.models.user import RoleEnum, User
from app.models.ward import Department, Ward

N = 7  # rows per endpoint
CTX = {}


@pytest_asyncio.fixture(scope="module", autouse=True)
async def page_data():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with AsyncSessionLocal() as db:
        ward = Ward(ward_number=9301, name="Pagination Ward")
        dept = Department(code="PAGE1", name="Pagination Dept")
        user = User(email="pager@pagination-test.invalid", full_name="Pager", hashed_password="x",
                    role=RoleEnum.CITIZEN, is_active=True)
        db.add_all([ward, dept, user])
        await db.flush()
        for i in range(N):
            db.add_all([
                Announcement(title=f"Page ann {i}", content="Pagination test", department_id=dept.id,
                             status=AnnouncementStatusEnum.PUBLISHED),
                CleaningSchedule(ward_id=ward.id, area_name=f"Area {i}", assigned_team="Team",
                                 schedule_date=date(2026, 1, 1) + timedelta(days=i)),
                EmergencyService(category="PAGINATION", name=f"Service {i}", helpline_number="100",
                                 ward_id=ward.id),
                MunicipalOfficial(name=f"Official {i}", designation="Clerk", ward_id=ward.id),
                Notification(user_id=user.id, title=f"Note {i}", message="Pagination test"),
                CitizenFeedback(citizen_id=user.id, ward_id=ward.id, rating=4, title=f"Feedback {i}",
                                comment="Pagination test comment", is_public=True),
            ])
        await db.commit()
        CTX.update(ward=ward.id, dept=dept.id, user=user)
    yield


def client():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


def user_headers():
    u = CTX["user"]
    return {"Authorization": f"Bearer {create_access_token(subject=u.id, role=u.role.value, permissions=[])}"}


def endpoints():
    """(path, filter params, needs auth, max limit)"""
    return [
        ("/api/v1/announcements", {"department_id": CTX["dept"]}, False, 100),
        ("/api/v1/cleaning", {"ward_id": CTX["ward"]}, False, 100),
        ("/api/v1/emergency", {"ward_id": CTX["ward"]}, False, 200),
        ("/api/v1/municipal-officials", {"ward_id": CTX["ward"]}, False, 200),
        ("/api/v1/feedback", {"ward_id": CTX["ward"]}, False, 100),
        ("/api/v1/notifications", {}, True, 100),
    ]


ENDPOINT_IDS = ["announcements", "cleaning", "emergency", "officials", "feedback", "notifications"]


async def get(path, params, auth):
    async with client() as c:
        return await c.get(path, params=params, headers=user_headers() if auth else {})


@pytest.mark.asyncio
@pytest.mark.parametrize("idx", range(6), ids=ENDPOINT_IDS)
async def test_default_response_is_still_a_plain_list_with_total_header(idx):
    path, params, auth, _ = endpoints()[idx]
    r = await get(path, params, auth)
    assert r.status_code == 200, r.text
    body = r.json()
    assert isinstance(body, list) and len(body) == N
    assert r.headers["X-Total-Count"] == str(N)


@pytest.mark.asyncio
@pytest.mark.parametrize("idx", range(6), ids=ENDPOINT_IDS)
async def test_offset_and_limit_walk_every_row_exactly_once(idx):
    path, params, auth, _ = endpoints()[idx]
    seen = []
    for offset in range(0, N, 3):
        r = await get(path, {**params, "limit": 3, "offset": offset}, auth)
        assert r.status_code == 200, r.text
        assert r.headers["X-Total-Count"] == str(N)
        seen.extend(row["id"] for row in r.json())
    assert len(seen) == N and len(set(seen)) == N


@pytest.mark.asyncio
@pytest.mark.parametrize("idx", range(6), ids=ENDPOINT_IDS)
async def test_offset_past_the_end_returns_empty_list(idx):
    path, params, auth, _ = endpoints()[idx]
    r = await get(path, {**params, "offset": N + 5}, auth)
    assert r.status_code == 200
    assert r.json() == []
    assert r.headers["X-Total-Count"] == str(N)


@pytest.mark.asyncio
@pytest.mark.parametrize("idx", range(6), ids=ENDPOINT_IDS)
async def test_limit_above_maximum_and_negative_offset_are_rejected(idx):
    path, params, auth, max_limit = endpoints()[idx]
    assert (await get(path, {**params, "limit": max_limit + 1}, auth)).status_code == 422
    assert (await get(path, {**params, "limit": 0}, auth)).status_code == 422
    assert (await get(path, {**params, "offset": -1}, auth)).status_code == 422
    assert (await get(path, {**params, "limit": max_limit}, auth)).status_code == 200


@pytest.mark.asyncio
async def test_notifications_only_count_the_callers_own_rows():
    r = await get("/api/v1/notifications", {"limit": 2}, True)
    assert r.headers["X-Total-Count"] == str(N)
    assert all(n["title"].startswith("Note ") for n in r.json())
