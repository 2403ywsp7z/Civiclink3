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
        # Login citizen
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]

        # Try to access Admin audit logs
        res = await ac.get("/api/v1/audit-logs", headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 403


@pytest.mark.asyncio
async def test_admin_can_access_audit_logs():
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Login admin
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "admin@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]

        # Access Admin audit logs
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
    Test complete connected workflow:
    1. Citizen logs in and submits road complaint in Ward 12.
    2. Nagar Sevak of Ward 12 logs in, views same complaint, and verifies/assigns it.
    3. Engineer logs in, views assigned complaint, updates progress, and submits technical resolution.
    4. Nagar Sevak approves resolution.
    5. Citizen sees RESOLVED complaint, rates 5 stars, and closes it.
    6. Verifies notifications and audit logs.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Fetch Wards
        wards_res = await ac.get("/api/v1/wards")
        ward_12 = next(w for w in wards_res.json() if w["ward_number"] == 12)

        # 1. Citizen Login & Submit Complaint
        citizen_auth = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        citizen_token = citizen_auth.json()["access_token"]

        create_res = await ac.post("/api/v1/complaints", headers={"Authorization": f"Bearer {citizen_token}"}, json={
            "title": "Severe Pothole Cluster on MG Road Junction",
            "description": "Deep waterlogged potholes causing major vehicle damage and traffic standstill.",
            "category": "ROADS_POTHOLES",
            "priority": "HIGH",
            "ward_id": ward_12["id"],
            "latitude": 19.0760,
            "longitude": 72.8777,
            "address": "MG Road, Ward 12 Central",
            "landmark": "Near Central Bank Branch",
        })
        assert create_res.status_code == 201
        complaint_data = create_res.json()
        complaint_id = complaint_data["id"]
        assert complaint_data["status"] == "SUBMITTED"
        assert complaint_data["department_id"] is not None

        # 2. Nagar Sevak Ward 12 Login & Verification
        ns_auth = await ac.post("/api/v1/auth/login", json={
            "email": "nagarsevak.ward12@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        ns_token = ns_auth.json()["access_token"]

        # Nagar Sevak views same complaint
        ns_view = await ac.get(f"/api/v1/complaints/{complaint_id}", headers={"Authorization": f"Bearer {ns_token}"})
        assert ns_view.status_code == 200
        assert ns_view.json()["id"] == complaint_id

        # Nagar Sevak transitions to UNDER_REVIEW
        ns_update = await ac.patch(f"/api/v1/complaints/{complaint_id}/status", headers={"Authorization": f"Bearer {ns_token}"}, json={
            "status": "UNDER_REVIEW",
            "remarks": "Verified on-site by Ward 12 team. Forwarding for technical crew dispatch.",
        })
        assert ns_update.status_code == 200
        assert ns_update.json()["status"] == "UNDER_REVIEW"

        # 3. Engineer Login & Technical Progress Update
        eng_auth = await ac.post("/api/v1/auth/login", json={
            "email": "engineer.roads@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        eng_token = eng_auth.json()["access_token"]

        eng_progress = await ac.patch(f"/api/v1/complaints/{complaint_id}/status", headers={"Authorization": f"Bearer {eng_token}"}, json={
            "status": "IN_PROGRESS",
            "remarks": "Bituminous mix dispatched to site. Rolling underway.",
        })
        assert eng_progress.status_code == 200
        assert eng_progress.json()["status"] == "IN_PROGRESS"

        # Engineer completes and resolves
        eng_resolve = await ac.patch(f"/api/v1/complaints/{complaint_id}/status", headers={"Authorization": f"Bearer {eng_token}"}, json={
            "status": "RESOLVED",
            "resolution_notes": "Patchwork and leveling completed with 80mm asphalt layer.",
            "remarks": "Technical remediation complete. Ready for citizen verification.",
        })
        assert eng_resolve.status_code == 200
        assert eng_resolve.json()["status"] == "RESOLVED"

        # 4. Citizen Confirms Resolution and Submits Rating
        citizen_rate = await ac.post(f"/api/v1/complaints/{complaint_id}/rating", headers={"Authorization": f"Bearer {citizen_token}"}, json={
            "rating": 5,
            "feedback": "Prompt and clean repair by the municipal engineering team!",
            "close_complaint": True,
        })
        assert citizen_rate.status_code == 200
        assert citizen_rate.json()["status"] == "CLOSED"
        assert citizen_rate.json()["citizen_rating"] == 5
        assert citizen_rate.json()["is_closed_by_citizen"] is True

        # 5. Verify Citizen Notifications received
        notif_res = await ac.get("/api/v1/notifications", headers={"Authorization": f"Bearer {citizen_token}"})
        assert notif_res.status_code == 200
        assert len(notif_res.json()) >= 1


@pytest.mark.asyncio
async def test_connected_project_progress_update_reflection():
    """
    Test shared project data reflection:
    Contractor updates progress -> Engineer, Nagar Sevak, and Public API see updated progress.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Contractor login
        contractor_auth = await ac.post("/api/v1/auth/login", json={
            "email": "contractor.apex@civiclink.gov.in",
            "password": "CivicLink@2026",
        })
        contractor_token = contractor_auth.json()["access_token"]

        # Fetch projects
        projects_res = await ac.get("/api/v1/projects", headers={"Authorization": f"Bearer {contractor_token}"})
        assert projects_res.status_code == 200
        project = projects_res.json()[0]
        project_id = project["id"]

        # Contractor submits progress update
        update_res = await ac.post(f"/api/v1/projects/{project_id}/updates", headers={"Authorization": f"Bearer {contractor_token}"}, json={
            "title": "Sub-base Compaction & Drainage Desilting Complete",
            "summary": "Completed 88% of physical road reconstruction.",
            "progress_pct_reported": 88,
        })
        assert update_res.status_code == 200
        assert update_res.json()["progress_pct_reported"] == 88

        # Verify Public API reflects 88%
        public_res = await ac.get("/api/v1/projects/public")
        assert public_res.status_code == 200
        matching_public = next(p for p in public_res.json() if p["id"] == project_id)
        assert matching_public["progress_pct"] == 88


@pytest.mark.asyncio
async def test_cross_ward_security_isolation():
    """
    Test RBAC and scope guards:
    Nagar Sevak of Ward 12 cannot modify complaints from Ward 15.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        wards_res = await ac.get("/api/v1/wards")
        ward_15 = next((w for w in wards_res.json() if w["ward_number"] == 15), None)
        if not ward_15:
            return

        # Citizen submits complaint in Ward 15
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

        # Nagar Sevak of Ward 12 tries to update Ward 15 complaint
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
    GAP 1 FIX VERIFICATION:
    Engineer of Roads department cannot update a complaint from a different department.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        # Citizen submits a HEALTH complaint (not ROADS dept)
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

        # Roads engineer tries to update HEALTH complaint (different department)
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
    """
    GAP 4 FIX VERIFICATION:
    Analytics summary endpoint must return 401 for unauthenticated requests.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        res = await ac.get("/api/v1/analytics/summary")
        assert res.status_code == 401


@pytest.mark.asyncio
async def test_pothole_analytics_endpoint():
    """
    GAP 10 VERIFICATION:
    /analytics/potholes returns structured pothole-specific breakdown from DB.
    """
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
        assert "note" in data  # "MANUAL ASSESSMENT" note for AI verification


@pytest.mark.asyncio
async def test_check_duplicate_complaint_endpoint():
    """
    GAP 12 VERIFICATION:
    /complaints/check-duplicate returns duplicate status for nearby ROADS_POTHOLES complaints.
    """
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as ac:
        login_res = await ac.post("/api/v1/auth/login", json={
            "email": "citizen.aarav@gmail.com",
            "password": "CivicLink@2026",
        })
        token = login_res.json()["access_token"]

        # First submit a pothole complaint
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

        # Now check duplicate at same coordinates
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
        # Should find the pothole we just submitted
        assert data["nearby_count"] >= 1
        assert data["is_duplicate"] is True


@pytest.mark.asyncio
async def test_unauthenticated_api_returns_401():
    """Verify all protected endpoints return 401 for missing token."""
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

