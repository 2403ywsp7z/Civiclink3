# CivicLink status

Updated: 2026-12-07

## Architecture and data

- Frontend: React 18, Vite, TypeScript, React Router, Tailwind tokens, Leaflet; `frontend/src/services/api.ts` calls `/api/v1` with bearer tokens.
- Backend: FastAPI, SQLAlchemy async, Pydantic, Alembic, local SQLite by default or configured PostgreSQL. `backend/app/main.py` registers routers and has a generic 500 handler. Supabase Realtime is not wired into the current stack.
- Database tables: `users`, `role_permissions`, `wards`, `departments`, `complaints`, `complaint_evidence`, `complaint_status_history`, `complaint_comments`, `projects`, `project_milestones`, `project_updates`, `development_reels`, `reel_likes`, `reel_comments`, `reel_saves`, `announcements`, `cleaning_schedules`, `emergency_services`, `municipal_officials`, `citizen_feedback`, `notifications`, `audit_logs`.
- Complaint records already include ward, optional department, assigned officer/engineer, SLA deadline, resolution notes/evidence URL, ratings, evidence and status history. There is no task model with a separate start date, deadline and current owner.

## API route inventory

Routes are under `/api/v1` except `/health`:

- `/auth`: register, login, refresh, me, change-password, logout.
- `/users`: list/detail/create, change role, update profile.
- `/roles`: permission matrix read/write.
- `/wards`: list/detail/create/update and `/geojson` boundary collection.
- `/departments`: list/create.
- `/complaints`: list, nearby geo markers, duplicate check, create, detail, status update, rating, comments.
- `/evidence`: upload.
- `/projects`: list/public/detail/create/update/progress updates.
- `/reels`: list/create/moderate/views/likes/comments/delete.
- `/announcements`: list/create/delete.
- `/cleaning`: list/create/status update.
- `/emergency`: list/create.
- `/municipal-officials`: list/create.
- `/feedback`: list/create/respond.
- `/analytics`: summary, potholes, departments, trends, feedback.
- `/audit-logs`: Admin-only list.
- `/notifications`: list/read/mark all read.
- `/system/integrations`: integration configuration status, with secrets hidden.

## Frontend static/mock-data scan

- No hard-coded complaint dashboard dataset was found. Citizen, Nagar Sevak, Officer, Engineer and Admin components call the API for their main data. `WardAnalyticsDashboard.tsx` uses `/analytics/summary`.
- Selectable complaint categories/statuses and status labels are UI constants, not complaint records: `ComplaintForm.tsx`, `LiveCivicMap.tsx`, `ComplaintTimeline.tsx`, `StatusBadge.tsx`.
- `LandingPage.tsx` and `AntigravityBackground.tsx` contain decorative copy/visuals; they are not civic records.
- `backend/seed.py` inserts fictional `[DEMO]` wards, staff, projects, complaints, schedules, emergency services and feedback. The seed script refuses protected real database names and its tests use temporary data. Do not seed a production database.
- No direct `console.log` statements were found in `frontend/src`.
- Role dashboard data, analytics, and the map now poll every 15 seconds while visible and refresh when the browser tab becomes visible. Notifications already poll every 15 seconds. This is polling, not server push.

## Visible technical text and privacy

- Error banners and toasts may render caught `Error.message` values, but the API client now maps HTTP failures to short plain-language messages and no longer forwards FastAPI detail, validation locations, or server exception text to the UI.
- Complaint timeline labels and Admin audit actions are human-readable. Admin audit state details are summarized from a safe allowlist of fields; raw JSON and record IDs are not rendered. No evidence of raw JSON being rendered directly on other dashboards was found.
- Public map markers contain location/category/status only. Citizen-owned complaint details can include the citizen's own contact-bound record; these are authenticated and scope-limited. Verify each non-map public response before treating it as anonymous.

## Workflow and feature gaps

- Complaint creation starts at `SUBMITTED`, sets a department from a hard-coded category map only when matching departments exist, and may set `sla_deadline` from department configuration. There is no explicit Nagar Sevak owner on creation.
- Status update currently changes status and assignments in one request without role-specific transition enforcement; `RESOLVED`/`CLOSED` are not protected by a required uploaded completion photo/report. Comments/history exist, and citizen rating can close a complaint.
- Existing statuses include `APPROVED_BY_NAGAR_SEVAK`, `WORK_COMPLETED_PENDING_VERIFICATION`, `REWORK` and `REOPENED`, but the frontend status type/selector/timeline do not fully model them.
- No repeated engineer progress-update entity for complaints exists. `project_updates` apply to projects, not complaints.
- Ward list and GeoJSON endpoints are live. The map consumes every boundary in the API response, but completeness depends on imported database content. GIS files exist in `backend/data/`; database import/provenance/completeness was not verified.
- Analytics are SQL/database aggregations. Role dashboards, analytics, and maps refresh by visible-tab polling; this is not server push.
- Emergency phone values come from the database, but the seed has fictional numbers; production values must be verified before enabling click-to-call.
- No Aaple Sarkar complaint page exists. The official Aaple Sarkar portal is linked in BLOCKERS.md pending confirmation of complaint applicability and required form fields.
- No deadline email acknowledgement/escalation worker or head-officer mapping was found.

## Frontend/backend gap list

- **Frontend behavior without matching complaint backend behavior:** role dashboards offer status controls, but the status endpoint does not enforce the requested role-by-role workflow; the engineer completion field accepts a URL rather than requiring an uploaded final photo and report. The citizen dashboard selects from the complaint list response, which does not include history/evidence details, so a full public tracking timeline is not currently guaranteed there.
- **Backend capability without complete user-facing workflow:** the backend stores complaint comments, status history, evidence and assignments, but repeated engineer progress reports, task start dates/deadlines/current-owner presentation, missed-deadline email acknowledgement/escalation, and Aaple Sarkar reference tracking are absent. Project progress updates are separate and do not complete complaint workflow.
- **Data-dependent features:** map boundaries and markers, category graphs, wards, and directory records use real API/database responses. Completeness and official verification depend on the active database, not the client code. No fake graph counts or complaint cards were found in dashboard source.

## Steps and validation

| Step | State | Evidence / validation |
| --- | --- | --- |
| 0. Cleanup | Partial | Backup commit `de9b4ee` created before cleanup. Moved stale duplicate source snapshots and obsolete migration artifacts into `_to_delete/`. Existing `.gitignore` already excludes venvs, uploads, `.env`, node_modules, `*.db`, and `__pycache__`. Preserved the database and its backup. `npm run build` passed after cleanup. Backend tests could not start: the bundled `backend/venv/Scripts/python.exe` is inaccessible and no Python launcher is available on PATH. |
| 1. Codebase scan | Done | Architecture, tables/routes, mock sources, and visible technical text documented here. |
| 2. Workflow | Partial | Existing status history/evidence/assignment support documented; transition enforcement, task deadlines, proof gate, and escalations remain. |
| 3. Transparency | Partial | Scope helpers, public geo privacy and Admin-only audit logs exist. Timeline/audit text is human-readable and raw audit JSON is hidden. Full response privacy review, progress photos and task deadlines remain. |
| 4. Dynamic/live updates | Partial | Main views use APIs. Role dashboards, analytics and map now refresh by visible-tab polling. Frontend build passes; E2E server could not start because Python runtime is unavailable. |
| 5a. Map | Partial | Live ward GeoJSON and filters exist; authoritative database completeness still needs checking. |
| 5b. Graphs | Partial | Analytics summaries are database-backed; broader category graphs need validation. |
| 5c. Emergency | Partial | Verified national 112 is clickable with official Ministry of Home Affairs information. Local numbers and demo entries are withheld pending verification. |
| 5d. Aaple Sarkar | Partial | Official portal link identified; proper municipal complaint form/relationship needs confirmation. |
| Account and reporting flow | Partial | Sign-in, citizen registration, protected routes, and category-specific report redirects are restored. The bundled Python executable cannot be launched normally; an elevated Uvicorn process logged startup completion, but shell health checks still could not reach port 8000. Registration and complaint submission remain unverified. |
| Public home and service routes | Done | Restored public navigation and homepage sections; service cards link to category pages, ward info uses live ward and verified-boundary API data, and tracking explains the authenticated lookup requirement. Guest complaint submission remains unavailable while account UI is hidden. |
| Phase 0–3 Complaint Workflow & Frontend Preview | Done (Checkpoint) | Audited existing frontend, backend, and schema gaps. Created `diagrams/complaint_management_workflow.md` (Phase 1) and built isolated interactive 6-screen preview under `/preview/complaints` (`frontend/src/preview/` + `frontend/src/pages/ComplaintPreviewPage.tsx`) demonstrating Citizen submission, Citizen tracking, Nagar Sevak triage/assignment/review, Engineer execution, Government Officer monitoring, and Admin oversight on the same canonical complaint record in local preview state (no Supabase writes). Pending user approval before Phase 5 (FastAPI), Phase 6 (Supabase PostgreSQL + RLS), Phase 7 (Realtime), Phase 8 (Ward/RBAC), and Phase 9 (E2E verification). |

Frontend build: **PASS** after restoring authentication and report navigation (`npm run build`, TypeScript and Vite production build, 2026-12-07). Backend/API health and registration: **UNVERIFIED** (normal Python launch is blocked; elevated Uvicorn startup completed but shell health checks could not reach port 8000). Frontend E2E: **BLOCKED**. Backend tests: **NOT RUN**. No other test suites were run.
