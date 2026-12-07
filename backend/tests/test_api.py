import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport
from app.main import app
from app.core.database import AsyncSessionLocal, engine, Base
from seed import seed_database


@pytest_asyncio.fixture(scope="module", autouse=True)
async def setup_test_db():
    await seed_database()
    yield


@pytest.mark.asyncio
async def test_health_check():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res = await ac.get("/health")
        assert res.status_code == 200
        data = res.json()
        assert data["status"] == "healthy"
        assert data["platform"] == "CivicLink Smart Municipal OS"


@pytest.mark.asyncio
async def test_auth_login_citizen():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        assert res.status_code == 200
        data = res.json()
        assert "access_token" in data
        assert data["user"]["role"] == "CITIZEN"


@pytest.mark.asyncio
async def test_auth_login_invalid_password():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "WrongPassword123!",
        })
        assert res.status_code == 401


@pytest.mark.asyncio
async def test_scope_guard_citizen_cannot_access_audit_logs():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]
        res = await ac.get("/api/v1/audit-logs", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403


@pytest.mark.asyncio
async def test_admin_can_access_audit_logs():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "admin@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]
        res = await ac.get("/api/v1/audit-logs", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 200
        assert isinstance(res.json(), list)


@pytest.mark.asyncio
async def test_public_wards_and_departments():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res_wards = await ac.get("/api/v1/wards")
        assert res_wards.status_code == 200
        assert len(res_wards.json()) >= 1

        res_depts = await ac.get("/api/v1/departments")
        assert res_depts.status_code == 200
        assert len(res_depts.json()) >= 1


@pytest.mark.asyncio
async def test_end_to_end_connected_complaint_lifecycle():
    """
    Citizen -> Officer verifies -> Nagar Sevak assigns engineer -> Engineer works
    -> Officer confirms -> Citizen notified, rates and closes.
    """
    async def login(ac, email):
        r = await ac.post("/api/v1/auth/login", json={"email": email, "password": "CivicLink@2026"})
        assert r.status_code == 200
        body = r.json()
        return {"Authorization": f"Bearer {body['access_token']}"}, body["user"]

    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        wards_res = await ac.get("/api/v1/wards")
        ward_12 = next(w for w in wards_res.json() if w["ward_number"] == 12)

        citizen_h, _ = await login(ac, "citizen.aarav@gmail.com")
        officer_h, _ = await login(ac, "officer.sanitation@civiclink.gov.in")
        ns_h, _ = await login(ac, "nagarsevak.ward12@civiclink.gov.in")
        eng_h, eng_user = await login(ac, "engineer.roads@civiclink.gov.in")

        # 1. Citizen submits
        create_res = await ac.post("/api/v1/complaints", headers=citizen_h, json={
            "title": "Severe Pothole Cluster on MG Road Junction",
            "description": "Deep waterlogged potholes causing major vehicle damage and traffic standstill.",
            "category": "ROADS_POTHOLES",
            "priority": "HIGH",
            "ward_id": ward_12["id"],
            "latitude": 19.0760,
            "longitude": 72.8777,
            "address": "MG Road, Ward 12 Central",
        })
        assert create_res.status_code == 201
        cid = create_res.json()["id"]
        assert create_res.json()["status"] == "SUBMITTED"
        url = f"/api/v1/complaints/{cid}/status"

        # Wrong roles cannot skip steps
        r = await ac.patch(url, headers=ns_h, json={"status": "ASSIGNED", "assigned_engineer_id": eng_user["id"]})
        assert r.status_code == 409
        r = await ac.patch(url, headers=eng_h, json={"status": "RESOLVED"})
        assert r.status_code == 409

        # 2. Officer verifies
        r = await ac.patch(url, headers=officer_h, json={"status": "VERIFIED_BY_OFFICER", "remarks": "Verified from evidence."})
        assert r.status_code == 200
        assert r.json()["status"] == "VERIFIED_BY_OFFICER"

        # 3. Nagar Sevak assigns engineer
        r = await ac.patch(url, headers=ns_h, json={"status": "ASSIGNED", "assigned_engineer_id": eng_user["id"], "remarks": "Assigned to road engineer."})
        assert r.status_code == 200
        assert r.json()["status"] == "ASSIGNED"
        assert r.json()["assigned_engineer_id"] == eng_user["id"]

        # 4. Engineer works and reports completion
        r = await ac.patch(url, headers=eng_h, json={"status": "IN_PROGRESS", "remarks": "Crew on site."})
        assert r.status_code == 200
        r = await ac.patch(url, headers=eng_h, json={"status": "WORK_COMPLETED_PENDING_VERIFICATION", "resolution_notes": "Patchwork completed with 80mm asphalt layer."})
        assert r.status_code == 200
        assert r.json()["status"] == "WORK_COMPLETED_PENDING_VERIFICATION"

        # 5. Officer confirms -> RESOLVED
        r = await ac.patch(url, headers=officer_h, json={"status": "RESOLVED", "remarks": "Work verified."})
        assert r.status_code == 200
        assert r.json()["status"] == "RESOLVED"

        # 6. Citizen rates and closes
        r = await ac.post(f"/api/v1/complaints/{cid}/rating", headers=citizen_h, json={
            "rating": 5, "feedback": "Prompt repair.", "close_complaint": True,
        })
        assert r.status_code == 200
        assert r.json()["status"] == "CLOSED"
        assert r.json()["citizen_rating"] == 5

        # 7. Citizen got the resolved notification
        notifs = (await ac.get("/api/v1/notifications", headers=citizen_h)).json()
        assert any(n["type"] == "COMPLAINT_RESOLVED" for n in notifs)


@pytest.mark.asyncio
async def test_connected_project_progress_update_reflection():
    """
    Engineer updates project progress -> Public API sees updated progress.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        eng_auth = await ac.post("/api/v1/auth/login", json={
            "email": "engineer.roads@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        eng_token = eng_auth.json()["access_token"]

        projects_res = await ac.get("/api/v1/projects", headers={"Authorization": f"Bearer {eng_token}"})
        assert projects_res.status_code == 200
        project = projects_res.json()[0]
        project_id = project["id"]

        update_res = await ac.post(f"/api/v1/projects/{project_id}/updates", headers={"Authorization": f"Bearer {eng_token}"}, json={
            "title": "Sub-base Compaction & Drainage Desilting Complete",
            "summary": "Completed 88% of physical road reconstruction.",
            "progress_pct_reported": 88,
        })
        assert update_res.status_code == 200
        assert update_res.json()["progress_pct_reported"] == 88

        public_res = await ac.get("/api/v1/projects/public")
        assert public_res.status_code == 200
        matching_public = next(p for p in public_res.json() if p["id"] == project_id)
        assert matching_public["progress_pct"] == 88


@pytest.mark.asyncio
async def test_cross_ward_security_isolation():
    """
    Nagar Sevak of Ward 12 cannot modify complaints from Ward 15.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        wards_res = await ac.get("/api/v1/wards")
        ward_15 = next((w for w in wards_res.json() if w["ward_number"] == 15), None)
        if not ward_15:
            return

        citizen_auth = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        citizen_token = citizen_auth.json()["access_token"]

        create_res = await ac.post("/api/v1/complaints", headers={"Authorization": f"Bearer {citizen_token}"}, json={
            "title": "Streetlight failure in Ward 15",
            "description": "Lights completely off since yesterday.",
            "category": "STREETLIGHTS",
            "priority": "MEDIUM",
            "ward_id": ward_15["id"],
            "latitude": 19.1200,
            "longitude": 72.8500,
            "address": "Linking Road Ward 15",
        })
        assert create_res.status_code == 201
        complaint_15_id = create_res.json()["id"]

        ns_auth = await ac.post("/api/v1/auth/login", json={
            "email": "nagarsevak.ward12@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        ns_token = ns_auth.json()["access_token"]

        blocked_update = await ac.patch(f"/api/v1/complaints/{complaint_15_id}/status", headers={"Authorization": f"Bearer {ns_token}"}, json={
            "status": "UNDER_REVIEW",
            "remarks": "Unauthorized cross-ward update attempt",
        })
        assert blocked_update.status_code == 403


@pytest.mark.asyncio
async def test_engineer_cannot_update_unassigned_complaint():
    """
    Engineer of Roads department cannot update a complaint from a different department.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        wards_res = await ac.get("/api/v1/wards")
        ward_12 = next(w for w in wards_res.json() if w["ward_number"] == 12)

        citizen_auth = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        citizen_token = citizen_auth.json()["access_token"]

        create_res = await ac.post("/api/v1/complaints", headers={"Authorization": f"Bearer {citizen_token}"}, json={
            "title": "Stagnant water causing dengue mosquito breeding",
            "description": "Waterlogged area near bus stop for over a week. Health hazard.",
            "category": "HEALTH",
            "priority": "HIGH",
            "ward_id": ward_12["id"],
            "latitude": 19.0760,
            "longitude": 72.8777,
            "address": "Ward 12 Bus Stop",
        })
        assert create_res.status_code == 201
        health_complaint_id = create_res.json()["id"]

        eng_auth = await ac.post("/api/v1/auth/login", json={
            "email": "engineer.roads@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        eng_token = eng_auth.json()["access_token"]

        blocked = await ac.patch(
            f"/api/v1/complaints/{health_complaint_id}/status",
            headers={"Authorization": f"Bearer {eng_token}"},
            json={"status": "IN_PROGRESS", "remarks": "Unauthorized cross-dept update"}
        )
        assert blocked.status_code == 403


@pytest.mark.asyncio
async def test_analytics_requires_authentication():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res = await ac.get("/api/v1/analytics/summary")
        assert res.status_code == 401


@pytest.mark.asyncio
async def test_pothole_analytics_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "admin@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]

        res = await ac.get("/api/v1/analytics/potholes", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 200
        data = res.json()
        assert "total_potholes" in data
        assert "by_severity" in data
        assert "by_status" in data
        assert "monthly_trend" in data
        assert "note" in data


@pytest.mark.asyncio
async def test_check_duplicate_complaint_endpoint():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]

        wards_res = await ac.get("/api/v1/wards")
        ward_12 = next(w for w in wards_res.json() if w["ward_number"] == 12)

        await ac.post("/api/v1/complaints", headers={"Authorization": f"Bearer {token}"}, json={
            "title": "Dangerous pothole on SV Road",
            "description": "Deep pothole causing vehicle damage near junction.",
            "category": "ROADS_POTHOLES",
            "priority": "HIGH",
            "ward_id": ward_12["id"],
            "latitude": 19.0760,
            "longitude": 72.8777,
            "address": "SV Road Junction",
        })

        res = await ac.get(
            "/api/v1/complaints/check-duplicate",
            headers={"Authorization": f"Bearer {token}"},
            params={"lat": 19.0760, "lon": 72.8777, "category": "ROADS_POTHOLES", "radius_km": 0.5}
        )
        assert res.status_code == 200
        data = res.json()
        assert "is_duplicate" in data
        assert "nearby_count" in data
        assert "message" in data
        assert data["nearby_count"] >= 1
        assert data["is_duplicate"] is True


@pytest.mark.asyncio
async def test_unauthenticated_api_returns_401():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        endpoints = [
            ("GET", "/api/v1/auth/me"),
            ("GET", "/api/v1/complaints"),
            ("GET", "/api/v1/notifications"),
            ("GET", "/api/v1/analytics/summary"),
        ]
        for method, path in endpoints:
            if method == "GET":
                res = await ac.get(path)
            else:
                res = await ac.post(path, json={})
            assert res.status_code == 401, f"Expected 401 for {method} {path}, got {res.status_code}"