# CivicLink blockers and assumptions

Updated: 2026-12-07

## Awaiting authoritative information

1. **Routing policy and owner rules** — Backend uses category-to-department codes (`PWD`/`RDS`, `SAN`, `WTR`, `HLT`, `PWR`) when those departments exist. This is an implementation assumption, not an approved municipal routing policy. Confirm categories, department mapping, Nagar Sevak ownership on intake, and who may forward/reject/approve. Until confirmed, do not silently route unknown categories.
2. **Task deadlines and escalation** — `Department.sla_hours_default` can set a complaint SLA, but there is no task assignment schedule, email worker, one-click acknowledgement endpoint, or head-officer mapping. Needed: approved SLA by problem type/priority, mail provider/configuration, acknowledgement rules, and escalation recipient(s). A human or municipal administrator must provide these; no contact/person should be invented.
3. **Completion evidence** — Existing engineer UI accepts a free-form evidence URL and backend stores it. It does not prove a final photo was uploaded or verified. Need the approved required report fields and evidence upload policy. A resolution must not be treated as verified until enforced.
4. **GIS completeness** — Source GIS/review files are present under `backend/data/`, but the active database's ward count, polygon coverage, source dates and official verification state have not been inspected. Do not invent boundaries. Confirm the intended municipal boundary dataset and import into the active database.
5. **Emergency contacts** — The national number **112** is verified by the [Ministry of Home Affairs](https://www.mha.gov.in/emergency-response-support-system-erss) as India's unified emergency number, and is the only number currently shown as clickable. The emergency table also contains fictional demo entries; local numbers are hidden until an official, current source verifies each number and service.
6. **Aaple Sarkar scope** — Official portal located: [Maharashtra Aaple Sarkar](https://aaplesarkar.mahaonline.gov.in/en/Login/). The portal provides authenticated government services; whether the requested municipal complaint belongs there and its required government form fields are unknown. Keep CivicLink reference and any eventual portal reference separate. Never automate CAPTCHA, OTP, or sign-in.
7. **Python test runtime** — Backend test run is blocked because `backend/venv/Scripts/python.exe` cannot be accessed and `python`/`py` are unavailable on PATH. A usable Python installation/environment is needed for backend tests and migration validation.

## Assumptions recorded

- Ward boundary data and emergency contacts cannot be considered complete/verified just because files or rows exist.
- Category-to-department mapping currently present in code is not treated as an authoritative rule.
- No new role is added; allowed roles remain Citizen, Nagar Sevak, Officer, Engineer, Admin.
