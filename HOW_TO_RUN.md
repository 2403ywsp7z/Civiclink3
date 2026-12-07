# How to run CivicLink on this laptop

Setup is already done (backend `venv`, `backend/.env` with fresh JWT secrets, frontend `node_modules`,
demo database `backend/civiclink_local.db`). Just start the two servers.

**1. Backend (PowerShell window 1)**

```powershell
cd D:\civicllinkdin\backend
.\venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

**2. Frontend (PowerShell window 2)**

```powershell
cd D:\civicllinkdin\frontend
npm run dev
```

Open http://localhost:5173 · API docs http://localhost:8000/docs

## Demo logins (fictional data from `backend/seed.py`)

Password for all: `CivicLink@2026`

- Admin: admin@civiclink.gov.in
- Nagar Sevak: nagarsevak.ward12@civiclink.gov.in
- Officer: officer.sanitation@civiclink.gov.in
- Engineer: engineer.roads@civiclink.gov.in
- Citizens: see `backend/seed.py`

## Fixes made to get it running

- `requirements.txt`: `sqlalchemy` -> `sqlalchemy[asyncio]` (missing `greenlet` crashed startup).
- `.env.example`: `CORS_ORIGINS` must be a JSON list, the old comma format crashed config loading.
- Backend venv uses Python 3.12 (`py -3.12 -m venv venv`).
