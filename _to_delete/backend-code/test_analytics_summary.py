"""
Focused tests for /analytics/summary null-handling and ward scoping.

Each test builds its own throwaway SQLite database under pytest's tmp_path and
calls the endpoint function directly. The configured application database is
never opened, and no seed script is run.
"""
from datetime import datetime, timedelta, timezone
from types import SimpleNamespace

import pytest
import pytest_asyncio
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

import app.models  # noqa: F401  (registers every model on Base.metadata)
from app.api.v1.analytics import _month_window, get_analytics_summary
from app.core.database import Base
from app.models.complaint import (
    Complaint,
    ComplaintCategoryEnum,
    ComplaintPriorityEnum,
    ComplaintStatusEnum,
)
from app.models.user import RoleEnum, User
from app.models.ward import Ward

ADMIN = SimpleNamespace(role=RoleEnum.ADMIN, ward_id=None)


@pytest_asyncio.fixture
async def session(tmp_path):
    engine = create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'analytics.db').as_posix()}")
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    maker = async_sessionmaker(engine, expire_on_commit=False)
    async with maker() as db:
        yield db
    await engine.dispose()


def make_ward(number: int, health: float = 80.0) -> Ward:
    return Ward(ward_number=number, name=f"Test Ward {number}", zone="Test Zone", health_score=health)


def make_citizen(email: str = "citizen@test.invalid") -> User:
    return User(email=email, full_name="Test Citizen", hashed_password="not-a-real-hash", role=RoleEnum.CITIZEN)


_counter = 0


def make_complaint(citizen: User, ward: Ward, *, status=ComplaintStatusEnum.SUBMITTED,
                   created_at=None, resolved_at=None, rating=None) -> Complaint:
    global _counter
    _counter += 1
    kwargs = dict(
        tracking_number=f"TEST-{_counter:05d}",
        title="Test complaint",
        description="Test complaint description",
        category=ComplaintCategoryEnum.ROADS_POTHOLES,
        priority=ComplaintPriorityEnum.MEDIUM,
        status=status,
        citizen_id=citizen.id,
        ward_id=ward.id,
        latitude=19.4,
        longitude=72.8,
        resolved_at=resolved_at,
        citizen_rating=rating,
    )
    if created_at is not None:
        kwargs["created_at"] = created_at
    return Complaint(**kwargs)


async def add_all(db, *objs):
    db.add_all(objs)
    await db.commit()


async def summary(db, user=ADMIN, ward_id=None) -> dict:
    result = await get_analytics_summary(ward_id=ward_id, current_user=user, db=db)
    return result.model_dump()


# --------------------------------------------------------------------------- #
# Null handling
# --------------------------------------------------------------------------- #

async def test_zero_complaints_gives_null_statistics(session):
    ward = make_ward(1)
    await add_all(session, ward)

    data = await summary(session)

    assert data["total_complaints"] == 0
    assert data["resolution_rate_pct"] is None
    assert data["avg_resolution_hours"] is None
    assert data["citizen_satisfaction_score"] is None
    assert data["citizen_rating_count"] == 0
    assert data["resolution_time_sample_count"] == 0
    assert data["ward_performance"][0]["resolution_rate_pct"] is None


async def test_no_ratings_gives_null_satisfaction(session):
    ward, citizen = make_ward(1), make_citizen()
    await add_all(session, ward, citizen)
    await add_all(session, make_complaint(citizen, ward), make_complaint(citizen, ward))

    data = await summary(session)

    assert data["total_complaints"] == 2
    assert data["citizen_satisfaction_score"] is None
    assert data["citizen_rating_count"] == 0


async def test_ratings_produce_satisfaction_percentage(session):
    ward, citizen = make_ward(1), make_citizen()
    await add_all(session, ward, citizen)
    await add_all(session, make_complaint(citizen, ward, rating=4), make_complaint(citizen, ward, rating=5))

    data = await summary(session)

    assert data["citizen_satisfaction_score"] == 90.0  # mean 4.5 / 5 * 100
    assert data["citizen_rating_count"] == 2


async def test_no_valid_resolution_timestamps_gives_null_average(session):
    ward, citizen = make_ward(1), make_citizen()
    await add_all(session, ward, citizen)
    created = datetime(2026, 1, 10, 12, 0, tzinfo=timezone.utc)
    await add_all(
        session,
        # Closed but no resolved_at recorded
        make_complaint(citizen, ward, status=ComplaintStatusEnum.CLOSED, created_at=created),
        # resolved_at earlier than created_at (invalid, excluded)
        make_complaint(citizen, ward, status=ComplaintStatusEnum.RESOLVED,
                       created_at=created, resolved_at=created - timedelta(hours=5)),
    )

    data = await summary(session)

    assert data["resolved_complaints"] == 2
    assert data["resolution_rate_pct"] == 100.0
    assert data["avg_resolution_hours"] is None
    assert data["resolution_time_sample_count"] == 0


async def test_valid_resolution_timestamps_give_average(session):
    ward, citizen = make_ward(1), make_citizen()
    await add_all(session, ward, citizen)
    created = datetime(2026, 1, 10, 12, 0, tzinfo=timezone.utc)
    await add_all(
        session,
        make_complaint(citizen, ward, status=ComplaintStatusEnum.RESOLVED,
                       created_at=created, resolved_at=created + timedelta(hours=10)),
        make_complaint(citizen, ward, status=ComplaintStatusEnum.RESOLVED,
                       created_at=created, resolved_at=created + timedelta(hours=20)),
        make_complaint(citizen, ward),  # open complaint, no resolution time
    )

    data = await summary(session)

    assert data["avg_resolution_hours"] == 15.0
    assert data["resolution_time_sample_count"] == 2
    assert data["resolution_rate_pct"] == 66.7


async def test_empty_ward_list_gives_null_ward_average(session):
    data = await summary(session)

    assert data["ward_health_score_avg"] is None
    assert data["ward_performance"] == []
    assert data["total_complaints"] == 0


# --------------------------------------------------------------------------- #
# Ward scoping
# --------------------------------------------------------------------------- #

async def _two_ward_fixture(db):
    ward_a, ward_b, citizen = make_ward(1, health=70.0), make_ward(2, health=90.0), make_citizen()
    await add_all(db, ward_a, ward_b, citizen)
    await add_all(
        db,
        make_complaint(citizen, ward_a, status=ComplaintStatusEnum.RESOLVED),
        make_complaint(citizen, ward_a),
        make_complaint(citizen, ward_b),
    )
    return ward_a, ward_b


async def test_nagar_sevak_scope_returns_only_their_ward(session):
    ward_a, _ = await _two_ward_fixture(session)
    sevak = SimpleNamespace(role=RoleEnum.NAGAR_SEVAK, ward_id=ward_a.id)

    data = await summary(session, user=sevak)

    assert [w["ward_id"] for w in data["ward_performance"]] == [ward_a.id]
    assert data["ward_performance"][0]["total_complaints"] == 2
    assert data["ward_performance"][0]["resolved_complaints"] == 1
    assert data["total_complaints"] == 2
    assert data["ward_health_score_avg"] == 70.0


async def test_admin_ward_filter_returns_only_requested_ward(session):
    _, ward_b = await _two_ward_fixture(session)

    data = await summary(session, ward_id=ward_b.id)

    assert [w["ward_id"] for w in data["ward_performance"]] == [ward_b.id]
    assert data["ward_performance"][0]["total_complaints"] == 1
    assert data["total_complaints"] == 1


async def test_unscoped_admin_sees_each_ward_with_its_own_counts(session):
    ward_a, ward_b = await _two_ward_fixture(session)

    data = await summary(session)

    per_ward = {w["ward_id"]: w["total_complaints"] for w in data["ward_performance"]}
    assert per_ward == {ward_a.id: 2, ward_b.id: 1}
    assert data["ward_health_score_avg"] == 80.0


# --------------------------------------------------------------------------- #
# Calendar month windows
# --------------------------------------------------------------------------- #

def _labels(now, count=5):
    return [_month_window(now, back)[0].strftime("%Y-%m") for back in range(count - 1, -1, -1)]


def test_month_window_crosses_year_boundary_backwards():
    now = datetime(2026, 2, 14, 9, 30, tzinfo=timezone.utc)
    assert _labels(now) == ["2025-10", "2025-11", "2025-12", "2026-01", "2026-02"]


def test_month_window_december_end_rolls_into_next_year():
    start, end = _month_window(datetime(2026, 12, 31, 23, 59, tzinfo=timezone.utc), 0)
    assert start == datetime(2026, 12, 1, tzinfo=timezone.utc)
    assert end == datetime(2027, 1, 1, tzinfo=timezone.utc)


def test_month_window_does_not_skip_february():
    now = datetime(2026, 3, 1, 0, 30, tzinfo=timezone.utc)
    assert _labels(now, 3) == ["2026-01", "2026-02", "2026-03"]


def test_month_window_starts_at_midnight_and_is_contiguous():
    now = datetime(2026, 7, 15, 18, 45, 12, 999, tzinfo=timezone.utc)
    windows = [_month_window(now, back) for back in range(4, -1, -1)]
    for start, _ in windows:
        assert (start.day, start.hour, start.minute, start.second, start.microsecond) == (1, 0, 0, 0, 0)
    for (_, prev_end), (next_start, _) in zip(windows, windows[1:]):
        assert prev_end == next_start


async def test_wards_without_stored_health_score_are_not_averaged(session):
    # Imported wards have health_score NULL (unknown); they must not crash or count as 0.
    await add_all(session, make_ward(1, health=None), make_ward(2, health=None))
    data = await summary(session)
    assert data["ward_health_score_avg"] is None

    await add_all(session, make_ward(3, health=60.0))
    data = await summary(session)
    assert data["ward_health_score_avg"] == 60.0
