import asyncio
import uuid
from pathlib import Path
from datetime import datetime, date, timezone, timedelta
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine, Base
from app.core.security import get_password_hash
from app.models.user import User, RoleEnum
from app.models.ward import Ward, Department
from app.models.complaint import (
    Complaint, ComplaintEvidence, ComplaintStatusHistory,
    ComplaintCategoryEnum, ComplaintStatusEnum, ComplaintPriorityEnum,
    EvidenceSourceEnum, VerificationStatusEnum
)
from app.models.project import (
    Project, ProjectMilestone, ProjectUpdate,
    ProjectStatusEnum, MilestoneStatusEnum
)
from app.models.reel import DevelopmentReel, ReelCategoryEnum, ReelStatusEnum
from app.models.municipal import (
    Announcement, CleaningSchedule, EmergencyService, MunicipalOfficial,
    CitizenFeedback, Notification, AnnouncementPriorityEnum, AnnouncementStatusEnum,
    EmergencyStatusEnum
)


# Databases that must never receive fabricated demo/test fixtures.
PROTECTED_DATABASES = {"civiclink.db", "civiclink_old.db", "civiclink_demo.db"}


def _assert_not_protected() -> None:
    db_file = Path(engine.url.database or "").name
    if db_file in PROTECTED_DATABASES:
        raise SystemExit(
            f"Refusing to seed demo fixtures into {db_file}. seed.py is only for throwaway "
            "test databases (see tests/conftest.py)."
        )


async def seed_database():
    _assert_not_protected()
    print("[INIT] Initializing CivicLink Database Tables & Seed Data...")

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async with AsyncSessionLocal() as session:
        # Check if already seeded
        check_user = await session.execute(select(User).where(User.email == "admin@civiclink.gov.in"))
        if check_user.scalars().first():
            print("[INFO] Database already seeded. Skipping.")
            return

        demo_password_hash = get_password_hash("CivicLink@2026")

        # 1. Seed Wards
        wards_data = [
            {"num": 12, "name": "[DEMO] Central Civic Ward 12", "zone": "Zone 1 (Central)", "score": 92.4, "pop": 64000, "lat": 19.0760, "lon": 72.8777, "counselor": "[DEMO] Priya Deshmukh"},
            {"num": 14, "name": "[DEMO] North Industrial Ward 14", "zone": "Zone 2 (North)", "score": 78.5, "pop": 82000, "lat": 19.1136, "lon": 72.8697, "counselor": "[DEMO] Sunil Kulkarni"},
            {"num": 15, "name": "[DEMO] Coastal Promenade Ward 15", "zone": "Zone 3 (West)", "score": 88.0, "pop": 51000, "lat": 19.0544, "lon": 72.8402, "counselor": "[DEMO] Meera Joshi"},
            {"num": 18, "name": "[DEMO] Tech Corridor Ward 18", "zone": "Zone 4 (East)", "score": 84.2, "pop": 95000, "lat": 19.1197, "lon": 72.9051, "counselor": "[DEMO] Aniket Rane"},
        ]

        ward_objects = {}
        for w in wards_data:
            ward = Ward(
                ward_number=w["num"],
                name=w["name"],
                zone=w["zone"],
                health_score=w["score"],
                population=w["pop"],
                area_sq_km=5.2,
                counselor_name=w["counselor"],
                center_latitude=w["lat"],
                center_longitude=w["lon"],
            )
            session.add(ward)
            ward_objects[w["num"]] = ward

        # 2. Seed Departments
        depts_data = [
            {"code": "SAN", "name": "Solid Waste & Sanitation Department", "head": "[DEMO] Vikram Malhotra", "sla": 24},
            {"code": "RDS", "name": "Roads & Traffic Infrastructure", "head": "[DEMO] Ananya Roy", "sla": 48},
            {"code": "WTR", "name": "Water Supply & Drainage Management", "head": "[DEMO] R. K. Iyer", "sla": 24},
            {"code": "PWR", "name": "Municipal Power & Streetlighting", "head": "[DEMO] Sanjay Verma", "sla": 36},
            {"code": "HLT", "name": "Public Health & Disinfection Services", "head": "[DEMO] Dr. Neha Sen", "sla": 12},
        ]

        dept_objects = {}
        for d in depts_data:
            dept = Department(
                code=d["code"],
                name=d["name"],
                head_officer_name=d["head"],
                sla_hours_default=d["sla"],
                contact_email=f"{d['code'].lower()}@civiclink.gov.in",
                contact_phone="+91 22 2840 5500",
            )
            session.add(dept)
            dept_objects[d["code"]] = dept

        await session.flush()

        # 3. Seed Users (The 6 Personas)
        users_data = [
            {
                "email": "admin@civiclink.gov.in",
                "name": "[DEMO] Rajesh Sharma",
                "role": RoleEnum.ADMIN,
                "ward_id": None,
                "dept_id": None,
                "designation": "Chief Municipal Administrator",
                "phone": "+91 98200 11000",
            },
            {
                "email": "nagarsevak.ward12@civiclink.gov.in",
                "name": "[DEMO] Priya Deshmukh",
                "role": RoleEnum.NAGAR_SEVAK,
                "ward_id": ward_objects[12].id,
                "dept_id": None,
                "designation": "Elected Nagar Sevak (Ward 12)",
                "phone": "+91 98200 11001",
            },
            {
                "email": "officer.sanitation@civiclink.gov.in",
                "name": "[DEMO] Vikram Malhotra",
                "role": RoleEnum.OFFICER,
                "ward_id": ward_objects[12].id,
                "dept_id": dept_objects["SAN"].id,
                "designation": "Zonal Sanitation Officer",
                "phone": "+91 98200 11002",
            },
            {
                "email": "engineer.roads@civiclink.gov.in",
                "name": "[DEMO] Ananya Roy",
                "role": RoleEnum.ENGINEER,
                "ward_id": ward_objects[12].id,
                "dept_id": dept_objects["RDS"].id,
                "designation": "Executive Road Infrastructure Engineer",
                "phone": "+91 98200 11003",
            },
            {
                "email": "contractor.apex@civiclink.gov.in",
                "name": "[DEMO] Ramesh Patel",
                "role": RoleEnum.CONTRACTOR,
                "ward_id": ward_objects[12].id,
                "dept_id": None,
                "org": "Apex Municipal Infrastructure Ltd.",
                "designation": "Principal Government Contractor",
                "phone": "+91 98200 11004",
            },
            {
                "email": "citizen.aarav@gmail.com",
                "name": "[DEMO] Aarav Mehta",
                "role": RoleEnum.CITIZEN,
                "ward_id": ward_objects[12].id,
                "dept_id": None,
                "designation": "Registered Citizen (Ward 12)",
                "phone": "+91 98200 11005",
            },
        ]

        user_objects = {}
        for u in users_data:
            user = User(
                email=u["email"],
                full_name=u["name"],
                hashed_password=demo_password_hash,
                role=u["role"],
                ward_id=u.get("ward_id"),
                department_id=u.get("dept_id"),
                designation=u.get("designation"),
                organization_name=u.get("org"),
                phone=u.get("phone"),
                is_active=True,
                is_verified=True,
            )
            session.add(user)
            user_objects[u["email"]] = user

        await session.flush()

        # 4. Seed Projects
        proj1 = Project(
            code="PRJ-W12-001",
            title="[DEMO] Central Promenade Smart LED & Solar Grid",
            description="Complete overhaul of streetlighting on 4.5km arterial corridor with intelligent IoT dimming and solar battery backups.",
            ward_id=ward_objects[12].id,
            department_id=dept_objects["PWR"].id,
            location_name="MG Road & Central Promenade, Ward 12",
            latitude=19.0772,
            longitude=72.8789,
            budget_inr=14500000.0,
            spent_inr=9200000.0,
            progress_pct=65.0,
            status=ProjectStatusEnum.IN_PROGRESS,
            start_date=date(2026, 3, 1),
            expected_completion=date(2026, 11, 30),
            nagar_sevak_id=user_objects["nagarsevak.ward12@civiclink.gov.in"].id,
            engineer_id=user_objects["engineer.roads@civiclink.gov.in"].id,
            contractor_id=user_objects["contractor.apex@civiclink.gov.in"].id,
            cover_image_url="https://images.unsplash.com/photo-1519501025264-65ba15a82390?auto=format&fit=crop&w=1000&q=80",
        )
        session.add(proj1)
        await session.flush()

        # Milestones for Project 1
        m1 = ProjectMilestone(project_id=proj1.id, title="Phase 1: Civil Ducting & Wiring", status=MilestoneStatusEnum.COMPLETED, weightage_pct=30.0, order_index=0)
        m2 = ProjectMilestone(project_id=proj1.id, title="Phase 2: Smart Pole & Solar Battery Installation", status=MilestoneStatusEnum.IN_PROGRESS, weightage_pct=35.0, order_index=1)
        m3 = ProjectMilestone(project_id=proj1.id, title="Phase 3: Central SCADA Telemetry & Commissioning", status=MilestoneStatusEnum.PENDING, weightage_pct=35.0, order_index=2)
        session.add_all([m1, m2, m3])

        # Updates for Project 1
        upd1 = ProjectUpdate(
            project_id=proj1.id,
            author_id=user_objects["contractor.apex@civiclink.gov.in"].id,
            author_name="[DEMO] Ramesh Patel (Contractor)",
            author_role="CONTRACTOR",
            title="Poles Erected on West Corridor (Section A-D)",
            summary="84 out of 120 intelligent lighting masts successfully installed with structural integrity sign-off from Municipal Engineers.",
            progress_pct_reported=65.0,
        )
        session.add(upd1)

        proj2 = Project(
            code="PRJ-W12-002",
            title="[DEMO] Model Community Park & Rainwater Recharge Well",
            description="Rejuvenation of 3-acre public garden with automated drip irrigation, native botanical canopy, and 500,000L groundwater percolation wells.",
            ward_id=ward_objects[12].id,
            department_id=dept_objects["SAN"].id,
            location_name="Shastri Garden, Ward 12",
            latitude=19.0745,
            longitude=72.8752,
            budget_inr=8500000.0,
            spent_inr=8500000.0,
            progress_pct=100.0,
            status=ProjectStatusEnum.COMPLETED,
            start_date=date(2026, 1, 10),
            expected_completion=date(2026, 7, 15),
            actual_completion=date(2026, 7, 10),
            nagar_sevak_id=user_objects["nagarsevak.ward12@civiclink.gov.in"].id,
            engineer_id=user_objects["engineer.roads@civiclink.gov.in"].id,
            contractor_id=user_objects["contractor.apex@civiclink.gov.in"].id,
            cover_image_url="https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=1000&q=80",
        )
        session.add(proj2)

        # 5. Seed Complaints
        c1 = Complaint(
            tracking_number="CIV-2026-10492",
            title="[DEMO] Hazardous Pothole Near Central Market Bus Stop",
            description="Deep pothole causing sudden braking and near-misses for two-wheelers during evening rush hours.",
            category=ComplaintCategoryEnum.ROADS_POTHOLES,
            status=ComplaintStatusEnum.IN_PROGRESS,
            priority=ComplaintPriorityEnum.HIGH,
            citizen_id=user_objects["citizen.aarav@gmail.com"].id,
            ward_id=ward_objects[12].id,
            department_id=dept_objects["RDS"].id,
            assigned_officer_id=user_objects["officer.sanitation@civiclink.gov.in"].id,
            assigned_engineer_id=user_objects["engineer.roads@civiclink.gov.in"].id,
            latitude=19.0765,
            longitude=72.8780,
            address="Opposite Central Market, MG Road, Ward 12",
            landmark="Near Bus Stop #4",
            sla_deadline=datetime.now(timezone.utc) + timedelta(hours=24),
        )
        session.add(c1)
        await session.flush()

        ev1 = ComplaintEvidence(
            complaint_id=c1.id,
            file_url="https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=800&q=80",
            file_type="image/jpeg",
            file_size_bytes=1048576,
            source=EvidenceSourceEnum.CAMERA_CAPTURE,
            sha256_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
            latitude=19.0765,
            longitude=72.8780,
            captured_at=datetime.now(timezone.utc) - timedelta(hours=5),
            verification_status=VerificationStatusEnum.VERIFIED,
            verification_score=0.92,
            verification_notes="Direct camera capture verified. Geolocation matches reported incident site (12m delta).",
            uploaded_by_id=user_objects["citizen.aarav@gmail.com"].id,
        )
        session.add(ev1)

        hist1_1 = ComplaintStatusHistory(
            complaint_id=c1.id,
            from_status=None,
            to_status=ComplaintStatusEnum.SUBMITTED,
            remarks="Complaint registered with live camera evidence and GPS telemetry.",
            changed_by_name="[DEMO] Aarav Mehta",
            changed_by_role="CITIZEN",
        )
        hist1_2 = ComplaintStatusHistory(
            complaint_id=c1.id,
            from_status=ComplaintStatusEnum.SUBMITTED,
            to_status=ComplaintStatusEnum.ASSIGNED,
            remarks="Assigned to Road Engineering Rapid Response Team.",
            changed_by_name="[DEMO] Vikram Malhotra",
            changed_by_role="OFFICER",
        )
        hist1_3 = ComplaintStatusHistory(
            complaint_id=c1.id,
            from_status=ComplaintStatusEnum.ASSIGNED,
            to_status=ComplaintStatusEnum.IN_PROGRESS,
            remarks="Asphalt patch truck dispatched for hot-mix resurfacing.",
            changed_by_name="[DEMO] Ananya Roy",
            changed_by_role="ENGINEER",
        )
        session.add_all([hist1_1, hist1_2, hist1_3])

        # Complaint 2 (Resolved)
        c2 = Complaint(
            tracking_number="CIV-2026-10488",
            title="[DEMO] Overflowing Waste Bin at Flower Market Alley",
            description="Commercial garbage container overflowing, attracting stray animals and blocking pedestrian walkway.",
            category=ComplaintCategoryEnum.GARBAGE_WASTE,
            status=ComplaintStatusEnum.CLOSED,
            priority=ComplaintPriorityEnum.MEDIUM,
            citizen_id=user_objects["citizen.aarav@gmail.com"].id,
            ward_id=ward_objects[12].id,
            department_id=dept_objects["SAN"].id,
            assigned_officer_id=user_objects["officer.sanitation@civiclink.gov.in"].id,
            latitude=19.0751,
            longitude=72.8762,
            address="Lane 3, Flower Market, Ward 12",
            resolved_at=datetime.now(timezone.utc) - timedelta(days=1),
            resolution_notes="Compactor truck deployed. Area cleaned, disinfected, and dual-bin segregators placed.",
            resolution_evidence_url="https://images.unsplash.com/photo-1532996122724-e3c354a0b15b?auto=format&fit=crop&w=800&q=80",
            citizen_rating=5,
            citizen_feedback="Extremely fast response within 6 hours! Area is now spotless.",
            is_closed_by_citizen=True,
        )
        session.add(c2)

        # 6. Seed Development Reels
        reel1 = DevelopmentReel(
            title="[DEMO] New Road & Storm Drain Overhaul — Ward 12",
            description="Transforming the main transit spine with anti-skid mastic asphalt, underground utility ducts, and flood-proof box drains.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-top-aerial-shot-of-city-traffic-at-night-41551-large.mp4",
            thumbnail_url="https://images.unsplash.com/photo-1578916171728-46686eac8d58?auto=format&fit=crop&w=600&q=80",
            duration_seconds=42,
            ward_id=ward_objects[12].id,
            project_id=proj1.id,
            author_id=user_objects["nagarsevak.ward12@civiclink.gov.in"].id,
            category=ReelCategoryEnum.UNCATEGORIZED.value,
            status=ReelStatusEnum.APPROVED.value,  # published => approved
            is_official_verified=True,
            is_published=True,
            views_count=1240,
            likes_count=385,
            comments_count=29,
            shares_count=54,
        )
        reel2 = DevelopmentReel(
            title="[DEMO] Community Park Inauguration & Solar Walkway",
            description="Watch the community celebration as Ward 12 gets a vibrant 3-acre green lung with jogging tracks and rainwater harvesting.",
            video_url="https://assets.mixkit.co/videos/preview/mixkit-urban-traffic-in-a-busy-city-at-night-41552-large.mp4",
            thumbnail_url="https://images.unsplash.com/photo-1519331379826-f10be5486c6f?auto=format&fit=crop&w=600&q=80",
            duration_seconds=35,
            ward_id=ward_objects[12].id,
            project_id=proj2.id,
            author_id=user_objects["nagarsevak.ward12@civiclink.gov.in"].id,
            category=ReelCategoryEnum.UNCATEGORIZED.value,
            status=ReelStatusEnum.APPROVED.value,  # published => approved
            is_official_verified=True,
            is_published=True,
            views_count=2150,
            likes_count=612,
            comments_count=48,
            shares_count=92,
        )
        session.add_all([reel1, reel2])

        # 7. Seed Announcements
        a1 = Announcement(
            title="[DEMO] Automated Waste Segregation Drive & Bin Distribution",
            content="Starting this Wednesday, municipal green and blue bins will be distributed to every residential society in Ward 12. Wet and dry waste separation is now mandatory.",
            ward_id=ward_objects[12].id,
            department_id=dept_objects["SAN"].id,
            author_id=user_objects["nagarsevak.ward12@civiclink.gov.in"].id,
            author_name="[DEMO] Priya Deshmukh (Nagar Sevak)",
            priority=AnnouncementPriorityEnum.HIGH,
            status=AnnouncementStatusEnum.PUBLISHED,
            is_pinned=True,
        )
        a2 = Announcement(
            title="[DEMO] Scheduled Water Pipeline Maintenance — 12 AM to 6 AM",
            content="Pre-monsoon valve testing and pipeline reinforcement on North-Central line. Pressure will be normalized by 6:00 AM.",
            ward_id=None,  # Citywide
            department_id=dept_objects["WTR"].id,
            author_id=user_objects["admin@civiclink.gov.in"].id,
            author_name="[DEMO] Municipal Control Center",
            priority=AnnouncementPriorityEnum.NORMAL,
            status=AnnouncementStatusEnum.PUBLISHED,
            is_pinned=False,
        )
        session.add_all([a1, a2])

        # 8. Seed Cleaning Schedule
        c_sched1 = CleaningSchedule(
            ward_id=ward_objects[12].id,
            area_name="MG Road Commercial Corridor & Market Squares",
            route_details="From Gandhi Chowk to Station Flyover via Promenade",
            service_type="Mechanical Road Sweeping & Disinfection",
            schedule_date=date.today(),
            start_time="06:00 AM",
            end_time="10:00 AM",
            assigned_team="Rapid Sanitation Unit Alpha",
            supervisor_name="[DEMO] Suresh Gaikwad",
            supervisor_contact="+91 98200 55441",
            status="IN_PROGRESS",
        )
        c_sched2 = CleaningSchedule(
            ward_id=ward_objects[12].id,
            area_name="Sector 4 & 5 Residential Lanes",
            route_details="Door-to-door organic waste collection and recycling pickup",
            service_type="Door-to-Door Segregated Collection",
            schedule_date=date.today(),
            start_time="07:30 AM",
            end_time="11:30 AM",
            assigned_team="Green Ward Eco Squad",
            supervisor_name="[DEMO] Kavita Shinde",
            supervisor_contact="+91 98200 55442",
            status="SCHEDULED",
        )
        session.add_all([c_sched1, c_sched2])

        # 9. Seed Emergency Services
        emergencies = [
            {"cat": "Ambulance & Trauma", "name": "[DEMO] Central Municipal Trauma Care & Ambulance", "phone": "108 / +91 22 2840 0108", "lat": 19.0760, "lon": 72.8770, "avg": 11},
            {"cat": "Police & Control Room", "name": "[DEMO] Ward 12 Police Station & Rapid Patrol", "phone": "112 / +91 22 2840 0100", "lat": 19.0780, "lon": 72.8790, "avg": 8},
            {"cat": "Fire & Rescue", "name": "[DEMO] Zone 1 Fire Brigade Station", "phone": "101 / +91 22 2840 0101", "lat": 19.0730, "lon": 72.8740, "avg": 9},
            {"cat": "Disaster Helpline", "name": "[DEMO] 24x7 Municipal Monsoon & Disaster Cell", "phone": "1916 / +91 22 2269 4725", "lat": 19.0760, "lon": 72.8777, "avg": 15},
            {"cat": "Women Helpline", "name": "[DEMO] Municipal Women & Child Safety Rapid Unit", "phone": "1090", "lat": 19.0750, "lon": 72.8760, "avg": 7},
        ]
        for em in emergencies:
            service = EmergencyService(
                category=em["cat"],
                name=em["name"],
                helpline_number=em["phone"],
                ward_id=ward_objects[12].id,
                latitude=em["lat"],
                longitude=em["lon"],
                availability_status=EmergencyStatusEnum.AVAILABLE,
                is_live_connected=False,  # Clearly marked live data unavailable unless real integration connected
                average_response_mins=em["avg"],
                notes="Verified public municipal emergency responder channel.",
            )
            session.add(service)

        # 10. Seed Municipal Officials Directory
        officials = [
            {
                "name": "[DEMO] Rajesh Sharma",
                "desig": "Municipal Commissioner & Administrator",
                "dept": "General Municipal Administration",
                "ward": "All Wards (Headquarters)",
                "email": "commissioner@civiclink.gov.in",
                "phone": "+91 22 2262 0251",
                "hours": "Mon - Fri: 10:00 AM - 05:30 PM",
                "resp": "Overall urban policy execution, budgeting, departmental coordination, and executive oversight.",
                "is_elected": False,
            },
            {
                "name": "[DEMO] Priya Deshmukh",
                "desig": "Elected Nagar Sevak (Ward 12)",
                "dept": "Ward 12 Committee",
                "ward": "Central Civic Ward 12",
                "email": "nagarsevak.ward12@civiclink.gov.in",
                "phone": "+91 98200 11001",
                "hours": "Mon - Sat: 09:30 AM - 01:00 PM (Ward Office)",
                "resp": "Citizen representation, ward development planning, sanitation audits, and local project approvals.",
                "is_elected": True,
                "party": "Citizen Welfare Coalition",
                "term": "2024 - 2029",
            },
            {
                "name": "[DEMO] Vikram Malhotra",
                "desig": "Chief Sanitation Officer",
                "dept": "Solid Waste & Sanitation",
                "ward": "Central Zone",
                "email": "officer.sanitation@civiclink.gov.in",
                "phone": "+91 22 2840 5510",
                "hours": "Mon - Fri: 08:30 AM - 04:30 PM",
                "resp": "Waste collection logistics, landfill management, mechanized street sweeping, and hygiene compliance.",
                "is_elected": False,
            },
            {
                "name": "[DEMO] Ananya Roy",
                "desig": "Executive Roads Engineer",
                "dept": "Roads & Infrastructure",
                "ward": "Central Zone",
                "email": "engineer.roads@civiclink.gov.in",
                "phone": "+91 22 2840 5520",
                "hours": "Mon - Fri: 09:30 AM - 05:00 PM",
                "resp": "Structural quality inspection, contractor compliance, pothole remediation, and traffic corridor design.",
                "is_elected": False,
            },
        ]
        for off in officials:
            official = MunicipalOfficial(
                name=off["name"],
                designation=off["desig"],
                department_name=off["dept"],
                ward_name=off["ward"],
                official_email=off["email"],
                official_phone=off["phone"],
                office_hours=off["hours"],
                public_responsibilities=off["resp"],
                is_elected=off["is_elected"],
                party_label=off.get("party"),
                term_info=off.get("term"),
            )
            session.add(official)

        # 11. Seed Citizen Feedback
        f1 = CitizenFeedback(
            citizen_id=user_objects["citizen.aarav@gmail.com"].id,
            ward_id=ward_objects[12].id,
            category="Sanitation & Cleanliness",
            rating=5,
            title="[DEMO] Rapid response on flower market cleanliness",
            comment="The new mechanized sweeping initiative has made a visible difference to Ward 12. Great job to the team!",
            official_response="Thank you for your feedback! Our sanitation teams are working 24x7 to maintain high cleanliness standards.",
            responded_by_name="[DEMO] Priya Deshmukh (NAGAR_SEVAK)",
            responded_at=datetime.now(timezone.utc) - timedelta(hours=12),
            is_public=True,
        )
        session.add(f1)

        await session.commit()
        print("[SUCCESS] Seed data successfully populated with all 6 personas, wards, complaints, reels, projects, and directory records!")


if __name__ == "__main__":
    asyncio.run(seed_database())
