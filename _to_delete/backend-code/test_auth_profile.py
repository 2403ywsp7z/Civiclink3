"""Registration, login errors and self-service profile updates.

Runs against the conftest temp database; accounts are created through the
API (or directly in that temp DB) and never touch a real database.
"""
import uuid

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

import app.main as app_module
import app.models  # noqa: F401
from app.core.database import AsyncSessionLocal, Base, engine
from app.models.ward import Ward

PASSWORD = f"pw-{uuid.uuid4().hex[:12]}"


def client():
    return AsyncClient(transport=ASGITransport(app=app_module.app), base_url="http://test")



def unique_email(tag):
    return f"{tag}-{uuid.uuid4().hex[:8]}@example.org"


@pytest_asyncio.fixture(scope="module", autouse=True)
async def schema():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    yield


async def register(c, email, **extra):
    body = {"full_name": "Profile Tester", "email": email, "password": PASSWORD, "confirm_password": PASSWORD}
    body.update(extra)
    return await c.post("/api/v1/auth/register", json=body)


def bearer(token_response):
    return {"Authorization": f"Bearer {token_response.json()['access_token']}"}


async def test_registration_always_creates_a_citizen():
    async with client() as c:
        r = await register(c, unique_email("role"), role="ADMIN")
        assert r.status_code in (200, 201), r.text
        assert r.json()["user"]["role"] == "CITIZEN"
        me = await c.get("/api/v1/auth/me", headers=bearer(r))
        assert me.json()["role"] == "CITIZEN"


async def test_duplicate_email_is_rejected_with_409_and_clear_message():
    email = unique_email("dup")
    async with client() as c:
        assert (await register(c, email)).status_code in (200, 201)
        r = await register(c, email.upper())
        assert r.status_code == 409
        assert r.json()["detail"] == "An account with this email already exists."


async def test_wrong_password_is_401_unknown_email_is_401():
    email = unique_email("login")
    async with client() as c:
        await register(c, email)
        wrong = await c.post("/api/v1/auth/login", json={"email": email, "password": "not-it"})
        unknown = await c.post("/api/v1/auth/login", json={"email": unique_email("nobody"), "password": "x"})
    assert wrong.status_code == 401 and unknown.status_code == 401
    # Same message either way, so the form cannot reveal which emails exist.
    assert wrong.json()["detail"] == unknown.json()["detail"]


async def test_refresh_token_issues_a_working_access_token():
    async with client() as c:
        reg = await register(c, unique_email("refresh"))
        r = await c.post("/api/v1/auth/refresh", json={"refresh_token": reg.json()["refresh_token"]})
        assert r.status_code == 200
        me = await c.get("/api/v1/auth/me", headers=bearer(r))
        assert me.status_code == 200


async def test_invalid_token_is_401():
    async with client() as c:
        r = await c.get("/api/v1/auth/me", headers={"Authorization": "Bearer not-a-token"})
    assert r.status_code == 401


async def test_user_can_update_own_name_and_phone():
    async with client() as c:
        reg = await register(c, unique_email("edit"))
        uid = reg.json()["user"]["id"]
        r = await c.patch(f"/api/v1/users/{uid}", json={"full_name": "  New Name  ", "phone": "+91 98200 00000"},
                          headers=bearer(reg))
        assert r.status_code == 200, r.text
        me = (await c.get("/api/v1/auth/me", headers=bearer(reg))).json()
        assert me["full_name"] == "New Name" and me["phone"] == "+91 98200 00000"

        # Empty string clears the phone number.
        r = await c.patch(f"/api/v1/users/{uid}", json={"phone": ""}, headers=bearer(reg))
        assert r.status_code == 200
        assert (await c.get("/api/v1/auth/me", headers=bearer(reg))).json()["phone"] is None


@pytest.mark.parametrize("payload", [{"full_name": " "}, {"full_name": "A"}, {"phone": "call me"}, {"phone": "1" * 25}])
async def test_invalid_profile_values_are_rejected(payload):
    async with client() as c:
        reg = await register(c, unique_email("bad"))
        uid = reg.json()["user"]["id"]
        r = await c.patch(f"/api/v1/users/{uid}", json=payload, headers=bearer(reg))
        assert r.status_code == 422
        me = (await c.get("/api/v1/auth/me", headers=bearer(reg))).json()
        assert me["full_name"] == "Profile Tester"  # unchanged


async def test_user_cannot_edit_someone_else():
    async with client() as c:
        a = await register(c, unique_email("a"))
        b = await register(c, unique_email("b"))
        r = await c.patch(f"/api/v1/users/{b.json()['user']['id']}", json={"full_name": "Hijacked"}, headers=bearer(a))
    assert r.status_code == 403


async def test_citizen_cannot_change_own_ward_or_status_via_profile_update():
    async with AsyncSessionLocal() as db:
        ward = Ward(ward_number=9401, name="Profile Ward")
        db.add(ward)
        await db.commit()
        ward_id = ward.id
    async with client() as c:
        reg = await register(c, unique_email("ward"))
        uid = reg.json()["user"]["id"]
        r = await c.patch(f"/api/v1/users/{uid}", json={"ward_id": ward_id, "is_active": False, "is_verified": False},
                          headers=bearer(reg))
        assert r.status_code == 200
        me = (await c.get("/api/v1/auth/me", headers=bearer(reg))).json()
    assert me["ward_id"] is None and me["is_active"] is True
