# CivicLink — Centralized Complaint Management & Cross-Dashboard Synchronization Workflow

**Status:** Phase 1 Design Blueprint (Pre-Backend Implementation)  
**Scope:** End-to-end complaint lifecycle shared across **Citizen**, **Nagar Sevak**, **Engineer**, **Government Officer**, and **Admin** dashboards using one canonical complaint record.

---

## 1. End-to-End Architecture & Cross-Dashboard Flow

```mermaid
flowchart TD
    %% Actors
    C["👤 Citizen"]
    NS["🏛️ Nagar Sevak (Ward Rep)"]
    ENG["🛠️ Engineer (Field Dept)"]
    OFF["📋 Government Officer (Dept/Zonal)"]
    ADM["🛡️ Admin (Municipal Control)"]

    %% Backend & DB
    API["⚡ FastAPI Validation & RBAC Gate<br/>(JWT + Scope + Transition Rules)"]
    DB[("🗄️ Supabase PostgreSQL<br/>complaints • complaint_evidence<br/>complaint_status_history • audit_logs")]
    STG[("📦 Supabase Storage / S3<br/>SHA-256 Verified Media")]
    RT["📡 Supabase Realtime<br/>(postgres_changes Broadcast)"]

    %% Citizen submission
    C -->|"1. Submit complaint + GPS/address + media"| API
    API -->|"Upload & hash evidence"| STG
    API -->|"Validate payload & generate CIV-YYYY-XXXXX"| DB
    DB -->|"2. Emit INSERT event"| RT

    %% Realtime fan-out
    RT -->|"Ward-scoped live update"| NS
    RT -->|"Dept/Zonal live update"| OFF
    RT -->|"Global live update"| ADM
    RT -->|"Own complaint live update"| C

    %% Nagar Sevak triage & assignment
    NS -->|"3. Verify & assign Engineer"| API
    API -->|"Check ward scope & status transition"| DB
    DB -->|"4. Emit UPDATE (ASSIGNED)"| RT
    RT -->|"Assigned task notification"| ENG

    %% Engineer field execution
    ENG -->|"5. Accept assignment & mark IN_PROGRESS"| API
    ENG -->|"6. Upload completion proof & submit review"| API
    DB -->|"7. Emit UPDATE (WORK_COMPLETED_PENDING_VERIFICATION)"| RT

    %% Verification & Oversight
    NS -->|"8a. Review completion (RESOLVED / REWORK)"| API
    OFF -->|"8b. Monitor SLA / Escalate / Co-verify"| API
    ADM -->|"8c. System-wide oversight & audit"| DB

    %% Citizen closure
    RT -->|"9. Live status & timeline synced"| C
    C -->|"10. Rate & confirm closure (CLOSED / REOPENED)"| API
```

---

## 2. Role-Gated Status State Machine

```mermaid
stateDiagram-v2
    [*] --> SUBMITTED : Citizen submits complaint<br/>(Unique CIV-YYYY-XXXXX generated)

    SUBMITTED --> UNDER_REVIEW : Nagar Sevak / Officer opens triage
    SUBMITTED --> APPROVED_BY_NAGAR_SEVAK : Nagar Sevak verifies grievance
    SUBMITTED --> REJECTED : Nagar Sevak / Officer rejects (invalid/duplicate)

    UNDER_REVIEW --> APPROVED_BY_NAGAR_SEVAK : Nagar Sevak approves for dispatch
    UNDER_REVIEW --> REJECTED : Invalid or out-of-jurisdiction

    APPROVED_BY_NAGAR_SEVAK --> ASSIGNED : Nagar Sevak assigns Engineer + SLA
    SUBMITTED --> ASSIGNED : Direct assignment by Nagar Sevak

    ASSIGNED --> IN_PROGRESS : Engineer accepts assignment & starts work
    IN_PROGRESS --> ON_HOLD : Engineer / Officer pauses (materials/permit)
    ON_HOLD --> IN_PROGRESS : Work resumed by Engineer

    IN_PROGRESS --> WORK_COMPLETED_PENDING_VERIFICATION : Engineer uploads proof & submits completion

    WORK_COMPLETED_PENDING_VERIFICATION --> RESOLVED : Nagar Sevak / Officer approves completion
    WORK_COMPLETED_PENDING_VERIFICATION --> REWORK : Nagar Sevak / Officer requests rework

    REWORK --> IN_PROGRESS : Engineer resumes remediation

    RESOLVED --> CLOSED : Citizen rates & confirms closure
    RESOLVED --> REOPENED : Citizen reports recurring issue
    REOPENED --> ASSIGNED : Nagar Sevak re-dispatches Engineer
```

---

## 3. Role-Based Access, Assignment & Synchronization Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Citizen
    participant UI as CivicLink Frontend (5 Role Views)
    participant API as FastAPI + RBAC Guard
    participant DB as Supabase PostgreSQL (RLS)
    participant RT as Supabase Realtime
    actor NagarSevak as Nagar Sevak
    actor Engineer
    actor Officer as Gov. Officer
    actor Admin

    Citizen->>UI: Fill pothole complaint + GPS + photo
    UI->>UI: Client validation (title, desc, ward, location)
    UI->>API: POST /api/v1/complaints
    API->>API: Verify JWT + CITIZEN role + SHA-256 evidence
    API->>DB: INSERT complaint (status=SUBMITTED, tracking=CIV-2026-XXXXX) + history + notifications
    DB-->>RT: Broadcast INSERT on complaints
    API-->>Citizen: 201 Created (CIV-2026-XXXXX)

    RT-->>NagarSevak: Live ward queue receives CIV-2026-XXXXX
    RT-->>Officer: Live dept monitor receives CIV-2026-XXXXX
    RT-->>Admin: Global monitor receives CIV-2026-XXXXX

    NagarSevak->>UI: Verify complaint & select Engineer
    UI->>API: PATCH /api/v1/complaints/{id}/status (ASSIGNED, assigned_engineer_id)
    API->>API: Check ward scope + valid transition + target engineer role
    API->>DB: UPDATE complaint + INSERT history + notification
    DB-->>RT: Broadcast UPDATE
    RT-->>Engineer: Assigned queue shows CIV-2026-XXXXX
    RT-->>Citizen: Timeline updates to "Assigned"

    Engineer->>UI: Accept assignment & start field repair
    UI->>API: PATCH /api/v1/complaints/{id}/status (IN_PROGRESS)
    API->>DB: UPDATE status=IN_PROGRESS + history
    DB-->>RT: Broadcast UPDATE
    RT-->>Citizen: Timeline updates to "In Progress"
    RT-->>NagarSevak: Ward view updates to "In Progress"
    RT-->>Officer: Monitoring view updates to "In Progress"
    RT-->>Admin: System view updates to "In Progress"

    Engineer->>UI: Upload completion proof & submit for review
    UI->>API: PATCH /api/v1/complaints/{id}/status (WORK_COMPLETED_PENDING_VERIFICATION)
    API->>DB: UPDATE status + resolution_notes + proof + history
    DB-->>RT: Broadcast UPDATE

    NagarSevak->>UI: Review completion evidence & approve
    UI->>API: PATCH /api/v1/complaints/{id}/status (RESOLVED)
    API->>DB: UPDATE status=RESOLVED, resolved_at + history
    DB-->>RT: Broadcast UPDATE
    RT-->>Citizen: Prompt citizen to rate & close (CLOSED)
```

---

## 4. Role Permissions & Scope Matrix

| Role | Scope Boundary | Permitted Complaint Actions | Permitted Transitions |
| --- | --- | --- | --- |
| **Citizen** | `citizen_id == user.id` | Create complaint, view own complaints, upload evidence, comment (public), rate & close/reopen | `-> SUBMITTED` (create), `RESOLVED -> CLOSED`, `RESOLVED -> REOPENED` |
| **Nagar Sevak** | `ward_id == user.ward_id` | View ward complaints, verify grievance, assign Engineer, review completed work, approve/rework | `SUBMITTED/UNDER_REVIEW -> APPROVED_BY_NAGAR_SEVAK / ASSIGNED / REJECTED`, `WORK_COMPLETED_PENDING_VERIFICATION -> RESOLVED / REWORK` |
| **Engineer** | `assigned_engineer_id == user.id` or `department_id == user.department_id` | View assigned queue, accept assignment, post field progress, upload completion proof | `ASSIGNED -> IN_PROGRESS`, `IN_PROGRESS <-> ON_HOLD`, `IN_PROGRESS -> WORK_COMPLETED_PENDING_VERIFICATION` |
| **Government Officer** | `department_id == user.department_id` or `ward_id == user.ward_id` or `assigned_officer_id == user.id` | Monitor department/zonal SLA & evidence authenticity, co-verify resolution, escalate or request rework | `UNDER_REVIEW -> ASSIGNED`, `WORK_COMPLETED_PENDING_VERIFICATION -> RESOLVED / REWORK`, `-> ON_HOLD` |
| **Admin** | Global (All wards & departments) | Full system monitoring, SLA oversight, reassign ward/dept/engineer, view forensic audit logs | Any valid administrative override (audit-logged) |

---

## 5. Error Handling & Edge-Case Matrix

| Failure Scenario | Layer | Handling Behavior |
| --- | --- | --- |
| Missing title/description/ward/location | Frontend & FastAPI (`422`) | Inline field error + toast; submission blocked until valid |
| Unauthenticated / expired JWT | FastAPI (`401`) & `api.ts` | Automatic single refresh attempt; on failure, emit `SESSION_EXPIRED_EVENT` and redirect to `/login` |
| Cross-ward or cross-role unauthorized access | FastAPI (`403`) + Supabase RLS | Query returns empty/403; never leak another citizen's PII |
| Invalid status transition (e.g. Citizen trying `RESOLVED`, or skipping verification) | FastAPI (`409` / `422`) | Reject transition with clear rule message; UI keeps canonical state |
| Concurrent edit / stale status | FastAPI (`409` Conflict) | Version/status precondition mismatch prompts UI refresh from canonical record |
| Evidence upload / checksum mismatch | `storage_service` & FastAPI (`422` / `502`) | Reject unverified URLs; show retryable error banner without creating orphaned complaint |
| Realtime socket disconnected | Frontend Realtime Client | Fall back to visible-tab polling + show "Reconnecting live sync" indicator |
