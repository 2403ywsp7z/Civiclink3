"""Complaint scope enforcement for every role, including users with missing
ward/department assignments, plus the /nearby/geo privacy rules and the reel
view endpoint.

All rows are created directly in the temporary test database (see
conftest.py); no seed script is involved. Tokens are minted with the app's own
signing helper, so no passwords are needed.
"""
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

import app.models  # noqa: F401  (registers every model on Base.metadata)
from app.core.database import AsyncSessionLocal, Base, engine
from app.core.security import create_access_token
from app.main import app
from app.models.complaint import (
    Complaint, ComplaintCategoryEnum, ComplaintComment, ComplaintPriorityEnum, ComplaintStatusEnum,
)
from app.models.reel import DevelopmentReel
from app.models.user import RoleEnum, User
from app.models.ward import Department, Ward

LAT, LON = 19.40, 72.80
PREFIX = "SCOPE-T-"

U = {}  # user key -> User
C = {}  # complaint key -> Complaint id
R = {}  # reel key -> reel id


def _user(key, role, ward=None, dept=None):
    return User(
        email=f"{key}@scope-test.invalid",
        full_name=f"Scope {key}",
        hashed_password="not-a-real-hash",
        role=role,
        ward_id=ward.id if ward else None,
        department_id=dept.id if dept else None,
        is_active=True,
    )


@pytest_asyncio.fixture(scope="module", autouse=True)
async def scope_data():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as db:
        ward_a = Ward(ward_number=9101, name="Scope Ward A")
        ward_b = Ward(ward_number=9102, name="Scope Ward B")
        d1 = Department(code="SCOPE1", name="Scope Dept 1")
        d2 = Department(code="SCOPE2", name="Scope Dept 2")
        db.add_all([ward_a, ward_b, d1, d2])
        await db.flush()

        specs = {
            "admin": (RoleEnum.ADMIN, None, None),
            "citizen1": (RoleEnum.CITIZEN, ward_a, None),
            "citizen2": (RoleEnum.CITIZEN, ward_b, None),
            "ns_none": (RoleEnum.NAGAR_SEVAK, None, None),
            "ns_a": (RoleEnum.NAGAR_SEVAK, ward_a, None),
            "off_none": (RoleEnum.OFFICER, None, None),
            "off_d1": (RoleEnum.OFFICER, None, d1),
            "eng_none": (RoleEnum.ENGINEER, None, None),
            "eng_d1": (RoleEnum.ENGINEER, None, d1),
            "con_none": (RoleEnum.CONTRACTOR, None, None),
            "con_a": (RoleEnum.CONTRACTOR, ward_a, None),
        }
        for key, (role, ward, dept) in specs.items():
            U[key] = _user(key, role, ward, dept)
            db.add(U[key])
        await db.flush()

        def complaint(key, citizen, ward, dept=None, engineer=None, officer=None):
            c = Complaint(
                tracking_number=f"{PREFIX}{key}",
                title=f"Scope complaint {key}",
                description="Scope test complaint",
                category=ComplaintCategoryEnum.ROADS_POTHOLES,
                priority=ComplaintPriorityEnum.MEDIUM,
                status=ComplaintStatusEnum.SUBMITTED,
                citizen_id=U[citizen].id,
                ward_id=ward.id,
                department_id=dept.id if dept else None,
                assigned_engineer_id=U[engineer].id if engineer else None,
                assigned_officer_id=U[officer].id if officer else None,
                latitude=LAT,
                longitude=LON,
            )
            db.add(c)
            return c

        objs = {
            "a_d1": complaint("a_d1", "citizen1", ward_a, d1),
            "b_d2": complaint("b_d2", "citizen2", ward_b, d2),
            "b_nodept": complaint("b_nodept", "citizen2", ward_b),
            "eng_assigned": complaint("eng_assigned", "citizen2", ward_b, d2, engineer="eng_none"),
            "off_assigned": complaint("off_assigned", "citizen2", ward_b, officer="off_none"),
        }
        await db.flush()
        for key, c in objs.items():
            C[key] = c.id

        db.add(ComplaintComment(
            complaint_id=C["a_d1"], user_id=U["admin"].id, user_name="Scope admin",
            user_role="ADMIN", comment="staff-only note", is_internal=True,
        ))
        db.add(ComplaintComment(
            complaint_id=C["a_d1"], user_id=U["admin"].id, user_name="Scope admin",
            user_role="ADMIN", comment="public reply", is_internal=False,
        ))

        published = DevelopmentReel(
            title="Scope reel", video_url="/uploads/scope.mp4", ward_id=ward_a.id,
            author_id=U["admin"].id, category="ROADS", status="approved", is_published=True,
        )
        pending = DevelopmentReel(
            title="Scope pending reel", video_url="/uploads/scope2.mp4", ward_id=ward_a.id,
            author_id=U["citizen1"].id, category="ROADS", status="pending", is_published=False,
        )
        db.add_all([published, pending])
        await db.commit()
        R["published"], R["pending"] = published.id, pending.id
    yield


def auth(key):
    user = U[key]
    token = create_access_token(subject=user.id, role=user.role.value, permissions=[])
    return {"Authorization": f"Bearer {token}"}


def client():
    return AsyncClient(transport=ASGITransport(app=app), base_url="http://test")


ALL = {"a_d1", "b_d2", "b_nodept", "eng_assigned", "off_assigned"}
EXPECTED = {
    "admin": ALL,
    "citizen1": {"a_d1"},
    "citizen2": {"b_d2", "b_nodept", "eng_assigned", "off_assigned"},
    "ns_none": set(),            # Nagar Sevak with no ward sees nothing
    "ns_a": {"a_d1"},
    "off_none": {"off_assigned"},  # Officer with no ward/dept: only assigned to them
    "off_d1": {"a_d1"},
    "eng_none": {"eng_assigned"},  # Engineer with no dept: only assigned to them
    "eng_d1": {"a_d1"},
    "con_none": set(),           # Contractor with no ward sees nothing
    "con_a": {"a_d1"},
}


def _keys(ids):
    by_id = {v: k for k, v in C.items()}
    return {by_id[i] for i in ids if i in by_id}


@pytest.mark.parametrize("user_key", sorted(EXPECTED))
async def test_list_complaints_scope(user_key):
    async with client() as ac:
        res = await ac.get("/api/v1/complaints", params={"search": PREFIX}, headers=auth(user_key))
    assert res.status_code == 200, res.text
    assert _keys(c["id"] for c in res.json()) == EXPECTED[user_key]


@pytest.mark.parametrize("user_key", sorted(EXPECTED))
async def test_complaint_detail_scope(user_key):
    async with client() as ac:
        for key, cid in C.items():
            res = await ac.get(f"/api/v1/complaints/{cid}", headers=auth(user_key))
            expected = 200 if key in EXPECTED[user_key] else 403
            assert res.status_code == expected, f"{user_key} -> {key}: {res.status_code}"


async def test_citizen_nearby_scope_param_no_longer_widens_list():
    async with client() as ac:
        res = await ac.get("/api/v1/complaints", params={"scope": "nearby", "search": PREFIX},
                           headers=auth("citizen1"))
    assert _keys(c["id"] for c in res.json()) == {"a_d1"}


@pytest.mark.parametrize("user_key", ["con_none", "ns_none", "off_none", "eng_none", "con_a"])
async def test_status_update_and_comment_blocked_out_of_scope(user_key):
    target = "b_d2"  # outside every one of these users' scopes
    async with client() as ac:
        upd = await ac.patch(f"/api/v1/complaints/{C[target]}/status", headers=auth(user_key),
                             json={"status": "UNDER_REVIEW", "remarks": "out of scope"})
        com = await ac.post(f"/api/v1/complaints/{C[target]}/comments", headers=auth(user_key),
                            json={"comment": "out of scope"})
    assert upd.status_code == 403
    assert com.status_code == 403


async def test_internal_comments_hidden_from_citizen():
    async with client() as ac:
        cit = await ac.get(f"/api/v1/complaints/{C['a_d1']}", headers=auth("citizen1"))
        adm = await ac.get(f"/api/v1/complaints/{C['a_d1']}", headers=auth("admin"))
    assert [c["comment"] for c in cit.json()["comments"]] == ["public reply"]
    assert {c["comment"] for c in adm.json()["comments"]} == {"staff-only note", "public reply"}


async def _geo(user_key):
    async with client() as ac:
        res = await ac.get("/api/v1/complaints/nearby/geo",
                           params={"lat": LAT, "lon": LON, "radius_km": 1}, headers=auth(user_key))
    assert res.status_code == 200, res.text
    return {p["id"]: p for p in res.json() if p["id"] in C.values()}


async def test_geo_citizen_gets_only_public_fields_for_others():
    points = await _geo("citizen1")
    assert set(points) == set(C.values())  # every complaint in radius is on the map
    for cid, p in points.items():
        assert "citizen_name" not in p and "citizen_id" not in p
        assert {"latitude", "longitude", "category", "status"} <= p.keys()
        if cid == C["a_d1"]:
            assert p["in_scope"] and p["tracking_number"] == f"{PREFIX}a_d1"
        else:
            assert not p["in_scope"]
            assert p["tracking_number"] is None and p["title"] is None and p["created_at"] is None


@pytest.mark.parametrize("user_key", ["admin", "ns_none", "ns_a", "off_none", "eng_none", "con_none", "con_a"])
async def test_geo_staff_scoped(user_key):
    points = await _geo(user_key)
    assert _keys(points) == EXPECTED[user_key]
    for p in points.values():
        assert "citizen_name" not in p
        assert p["in_scope"]


async def test_geo_response_never_contains_citizen_names():
    for key in EXPECTED:
        async with client() as ac:
            res = await ac.get("/api/v1/complaints/nearby/geo",
                               params={"lat": LAT, "lon": LON, "radius_km": 1}, headers=auth(key))
        assert "Scope citizen" not in res.text


async def test_reel_view_endpoint_counts_published_reels():
    async with client() as ac:
        first = await ac.post(f"/api/v1/reels/{R['published']}/view")
        second = await ac.post(f"/api/v1/reels/{R['published']}/view")
        hidden = await ac.post(f"/api/v1/reels/{R['pending']}/view")
        missing = await ac.post("/api/v1/reels/does-not-exist/view")
    assert first.status_code == 200, first.text
    assert second.json()["views_count"] == first.json()["views_count"] + 1
    assert hidden.status_code == 404
    assert missing.status_code == 404


@pytest.mark.asyncio
async def test_reel_list_is_public_but_only_published_for_non_admins():
    async with client() as ac:
        anon = await ac.get("/api/v1/reels", params={"limit": 100})
        citizen = await ac.get("/api/v1/reels", params={"limit": 100}, headers=auth("citizen1"))
        admin = await ac.get("/api/v1/reels", params={"limit": 100}, headers=auth("admin"))
        bad = await ac.get("/api/v1/reels", headers={"Authorization": "Bearer not-a-token"})
    assert anon.status_code == 200 and citizen.status_code == 200 and admin.status_code == 200
    for r in (anon, citizen):
        ids = {x["id"] for x in r.json()}
        assert R["published"] in ids and R["pending"] not in ids
    assert R["pending"] in {x["id"] for x in admin.json()}
    # A token that is present but invalid is still rejected (session-expiry detection).
    assert bad.status_code == 401
