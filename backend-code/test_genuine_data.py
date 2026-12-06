"""Tests for the "no fabricated data" rules: integrations never fake success,
complaints need a real location, evidence checksums must match stored bytes,
and the ward importer's geometry/source checks.

Runs on the temporary database configured in tests/conftest.py.
"""
import io

import httpx
import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient

from app.core.config import settings
from app.main import app
from app.services.communication import CommunicationService
from seed import seed_database


@pytest_asyncio.fixture(scope="module", autouse=True)
async def seeded():
    await seed_database()  # temp DB only (guarded in seed.py)
    yield


async def _login(ac: AsyncClient, email: str) -> dict:
    res = await ac.post("/api/v1/auth/login", json={"email": email, "password": "CivicLink@2026"})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


# ------------------------------------------------------------ integrations --
async def test_email_and_sms_are_disabled_without_keys():
    svc = CommunicationService()
    email = await svc.send_email("person@example.org", "Subject", "<p>Body</p>")
    sms = await svc.send_sms("+15005550006", "Body")
    assert (email.status, sms.status) == ("disabled", "disabled")
    assert not email.ok and not sms.ok


async def test_sendgrid_success_requires_202(monkeypatch):
    monkeypatch.setattr(settings, "EMAIL_PROVIDER", "sendgrid")
    monkeypatch.setattr(settings, "EMAIL_API_KEY", "SG.test-key")
    monkeypatch.setattr(settings, "EMAIL_FROM", "sender@example.org")
    seen = {}

    def handler(request: httpx.Request) -> httpx.Response:
        seen["auth"] = request.headers["Authorization"]
        return httpx.Response(202, headers={"X-Message-Id": "abc123"})

    result = await CommunicationService(httpx.MockTransport(handler)).send_email("to@example.org", "s", "b")
    assert result.status == "sent" and result.provider_message_id == "abc123"
    assert seen["auth"] == "Bearer SG.test-key"

    rejected = await CommunicationService(httpx.MockTransport(lambda r: httpx.Response(401, text="bad key"))).send_email(
        "to@example.org", "s", "b")
    assert rejected.status == "failed"


async def test_twilio_success_requires_201(monkeypatch):
    monkeypatch.setattr(settings, "SMS_PROVIDER", "twilio")
    monkeypatch.setattr(settings, "TWILIO_ACCOUNT_SID", "ACtest")
    monkeypatch.setattr(settings, "TWILIO_AUTH_TOKEN", "token")
    monkeypatch.setattr(settings, "TWILIO_FROM_NUMBER", "+15005550006")
    ok = await CommunicationService(httpx.MockTransport(lambda r: httpx.Response(201, json={"sid": "SM1"}))).send_sms(
        "+15005550009", "hi")
    assert ok.status == "sent" and ok.provider_message_id == "SM1"
    failed = await CommunicationService(httpx.MockTransport(lambda r: httpx.Response(400, json={}))).send_sms(
        "+15005550009", "hi")
    assert failed.status == "failed"


async def test_integrations_endpoint_reports_missing_keys_and_is_admin_only():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        citizen = await _login(ac, "citizen.aarav@gmail.com")
        assert (await ac.get("/api/v1/system/integrations", headers=citizen)).status_code == 403
        admin = await _login(ac, "admin@civiclink.gov.in")
        data = (await ac.get("/api/v1/system/integrations", headers=admin)).json()
        assert data["email"]["enabled"] is False and data["sms"]["enabled"] is False
        assert data["storage"]["active_provider"] == "local"
        body = str(data)
        assert "SG." not in body and "token" not in body.lower().replace("auth_token", "")


# -------------------------------------------------------------- complaints --
async def _ward_id(ac: AsyncClient) -> str:
    return (await ac.get("/api/v1/wards")).json()[0]["id"]


async def test_complaint_without_gps_or_address_is_rejected():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        headers = await _login(ac, "citizen.aarav@gmail.com")
        res = await ac.post("/api/v1/complaints", headers=headers, json={
            "title": "No location given", "description": "There is no location here at all.",
            "category": "GARBAGE_WASTE", "ward_id": await _ward_id(ac),
        })
        assert res.status_code == 422
        assert "location is required" in res.json()["detail"]


async def test_manual_address_complaint_has_no_coordinates_or_invented_sla():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        headers = await _login(ac, "citizen.aarav@gmail.com")
        res = await ac.post("/api/v1/complaints", headers=headers, json={
            "title": "Manual address report", "description": "Reported with a typed address only.",
            "category": "OTHER", "ward_id": await _ward_id(ac), "address": "Test Lane, Test Nagar",
        })
        assert res.status_code == 201, res.text
        body = res.json()
        assert body["latitude"] is None and body["longitude"] is None
        assert body["location_source"] == "MANUAL" and body["is_gps_verified"] is False
        assert body["department_id"] is None  # OTHER has no mapped department: no arbitrary fallback
        assert body["sla_deadline"] is None


async def test_unknown_ward_is_rejected():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        headers = await _login(ac, "citizen.aarav@gmail.com")
        res = await ac.post("/api/v1/complaints", headers=headers, json={
            "title": "Bad ward", "description": "Ward id does not exist anywhere.",
            "category": "OTHER", "ward_id": "does-not-exist", "address": "Somewhere",
        })
        assert res.status_code == 422


async def test_evidence_checksum_must_match_stored_file():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        headers = await _login(ac, "citizen.aarav@gmail.com")
        png = b"\x89PNG\r\n\x1a\n" + b"test-bytes" * 10
        up = await ac.post("/api/v1/evidence/upload", headers=headers,
                           files={"file": ("e.png", io.BytesIO(png), "image/png")})
        assert up.status_code == 200, up.text
        ev = up.json()
        base = {"title": "Checksum test", "description": "Checks evidence checksum handling.",
                "category": "OTHER", "ward_id": await _ward_id(ac), "address": "Test Road"}
        item = {"file_url": ev["file_url"], "file_type": "image/png", "file_size_bytes": ev["file_size_bytes"]}

        bad = await ac.post("/api/v1/complaints", headers=headers,
                            json={**base, "evidence_items": [{**item, "sha256_hash": "0" * 64}]})
        assert bad.status_code == 422

        good = await ac.post("/api/v1/complaints", headers=headers,
                             json={**base, "evidence_items": [{**item, "sha256_hash": ev["sha256_hash"]}]})
        assert good.status_code == 201, good.text
        assert good.json()["evidence"][0]["sha256_hash"] == ev["sha256_hash"]

        external = await ac.post("/api/v1/complaints", headers=headers, json={
            **base, "evidence_items": [{**item, "file_url": "https://example.org/x.png"}]})
        assert external.status_code == 422


async def test_reel_rejects_external_video_url():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        headers = await _login(ac, "admin@civiclink.gov.in")
        res = await ac.post("/api/v1/reels", headers=headers, json={
            "title": "Stock video", "video_url": "https://assets.mixkit.co/videos/x.mp4",
            "ward_id": await _ward_id(ac), "category": "Uncategorized",
        })
        assert res.status_code == 422


async def test_ward_geojson_endpoint_is_valid_feature_collection():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        data = (await ac.get("/api/v1/wards/geojson")).json()
        assert data["type"] == "FeatureCollection"
        assert isinstance(data["features"], list)


# ------------------------------------------------------------ ward import --
def test_ward_import_geometry_helpers():
    from scripts.import_wards import area_sq_km, centroid

    # ~1.05 km x ~1.11 km box at latitude 19.4N
    square = {"type": "Polygon", "coordinates": [[[72.80, 19.40], [72.81, 19.40], [72.81, 19.41], [72.80, 19.41], [72.80, 19.40]]]}
    lat, lon = centroid(square)
    assert abs(lat - 19.405) < 1e-6 and abs(lon - 72.805) < 1e-6
    assert 1.1 < area_sq_km(square) < 1.2


def test_ward_import_source_records_match_official_table():
    from scripts.import_wards import DATA_DIR, build_records

    if not (DATA_DIR / "final_ward_map.pdf").exists():
        pytest.skip("Official PDF not present (not committed to git)")
    records, excluded = build_records()
    assert len(records) == 42 and len(excluded) == 8
    assert sum(r["population"] for r in records) == 1234690  # official total on the map
    pending = [r for r in records if r["verification_status"] == "NEEDS_OFFICIAL_VERIFICATION"]
    assert len(pending) == 16 and all(r["lgd_ward_code"] is None for r in pending)
    assert all(r["zone"] is None for r in records if "zone" in r)
