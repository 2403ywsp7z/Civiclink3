# CivicLink — Hosting Guide (free plan)

This guide is for the person who **owns the GitHub repo** `2403ywsp7z/Civiclink3` (or has admin access to it).
Follow the steps in order. It takes about 45 minutes the first time.

Everything here uses **free plans**. No card is needed.

---

## What goes where

| Part | Service | Free plan limits |
|---|---|---|
| Database (PostgreSQL) | **Neon** — neon.tech | 0.5 GB storage. Does not expire. |
| Backend API (FastAPI, `backend/`) | **Render** — render.com | Sleeps after 15 min with no visits. First visit after that takes ~50 seconds. |
| Website (React, `frontend/`) | **Vercel** — vercel.com | Fine for a non-commercial / student / civic project. |

How they talk to each other:

```
Visitor's phone/laptop
        |
        v
  Vercel (website)  --- /api/... and /uploads/... are forwarded --->  Render (backend API)
                                                                          |
                                                                          v
                                                                     Neon (PostgreSQL)
```

The website calls `/api/...` on its own address. Vercel forwards those calls to Render
(this is set in `frontend/vercel.json`). So no CORS changes are needed.

**Files already added to the repo for hosting:**

- `render.yaml` — tells Render how to build and start the backend.
- `frontend/vercel.json` — tells Vercel how to build the website and where the backend is.
- `backend/scripts/bootstrap_admin.py` — creates the first Admin login in the hosted database.
- `backend/scripts/copy_reference_data.py` — copies wards + departments from your local database to the hosted one.

---

## Before you start

You need:

1. A **GitHub account with access to the repo** `2403ywsp7z/Civiclink3`.
2. The project on your own laptop with the backend working locally
   (see `HOW_TO_RUN.md`), **including your local database file** `backend/civiclink.db`
   that has the real wards (ward boundaries are not in GitHub, they live only in your local database).
3. Latest code pulled:

   ```powershell
   cd <your project folder>
   git pull origin main
   ```

---

## Step 1 — Create the database on Neon

1. Open **https://neon.tech** → **Sign up** → **Continue with GitHub**.
2. Click **New Project**.
   - Project name: `civiclink`
   - Postgres version: leave the default
   - Region: **AWS Asia Pacific (Singapore)** (closest to India)
   - Click **Create project**.
3. On the project dashboard click **Connect**.
   - Database: `neondb` (default)
   - **Turn OFF "Connection pooling"** (the app needs the direct connection, not the pooled one).
   - Copy the connection string. It looks like:

     ```
     postgresql://neondb_owner:AbC123xyz@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
     ```

4. **Change it into the format the app needs** (very important):
   - Change the start `postgresql://` to `postgresql+asyncpg://`
   - Replace everything after `?` with `ssl=require`

   Result:

   ```
   postgresql+asyncpg://neondb_owner:AbC123xyz@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/neondb?ssl=require
   ```

   Save this line in a safe place (a password manager or a private note). **Never put it in GitHub.**
   Below it is called **YOUR_DATABASE_URL**.

---

## Step 2 — Fill the database (wards, departments, first Admin)

Do this on your laptop, in **PowerShell**, inside the `backend` folder.

1. Open PowerShell in the backend folder and tell the scripts to use Neon for this window only:

   ```powershell
   cd <your project folder>\backend
   $env:DATABASE_URL = "YOUR_DATABASE_URL"
   ```

   (Paste your real line from Step 1 between the quotes.)

2. Copy wards and departments from your local database to Neon:

   ```powershell
   .\venv\Scripts\python.exe -m scripts.copy_reference_data --from civiclink.db
   ```

   You should see a line like `Copied 40 wards and 6 departments` (your numbers may differ).
   If it says `0 wards`, your local `civiclink.db` has no wards yet — import them first with
   `scripts/import_wards.py` (see the notes at the top of that file).
   It copies **only** wards and departments — no users, complaints or photos.
   Safe to run again: rows already there are skipped.

3. Create your Admin login on Neon:

   ```powershell
   .\venv\Scripts\python.exe -m scripts.bootstrap_admin --email youremail@example.com --full-name "Your Name"
   ```

   It asks for a password twice (at least 12 characters; nothing shows while you type).
   You should see `Created ADMIN youremail@example.com.`

4. Close this PowerShell window (so `DATABASE_URL` is forgotten and your local app keeps using the local file).

> **Staff accounts (Nagar Sevak, Officer, Engineer):** each staff member first signs up on the website
> like a citizen. Then the Admin opens **Users** → **Modify Scope** on that person → sets the **Role**,
> the **Ward** (Nagar Sevak) or **Department** (Officer / Engineer) → **Save Role & Scope**.
> Citizens just sign up themselves.
>
> **The complaint flow needs at least one Officer and one Engineer:** a new complaint must be verified
> by an Officer, then the ward's Nagar Sevak assigns an Engineer, the Engineer marks the work done, the
> Officer approves it, and the citizen rates and closes it.

---

## Step 3 — Put the backend on Render

1. Open **https://render.com** → **Get Started** → **GitHub** and sign in.
   When asked, allow Render to see the repo `Civiclink3` (you can pick "Only select repositories").
2. In the Render dashboard click **New +** → **Blueprint**.
3. Choose the repo **Civiclink3**, branch `main`. Render finds `render.yaml` automatically.
4. Blueprint name: `civiclink`. Render now asks for 2 values:
   - **DATABASE_URL** → paste **YOUR_DATABASE_URL** from Step 1.
   - **STORAGE_PUBLIC_BASE_URL** → type `https://civiclink.vercel.app/uploads` for now
     (you will fix it in Step 5 once you know your real Vercel address).
5. Click **Apply** / **Deploy Blueprint**. The first build takes 3–6 minutes.
   - `JWT_SECRET` and `JWT_REFRESH_SECRET` are made automatically by Render. Don't share them.
6. When it says **Live**, open the service **civiclink-api** and copy its address at the top, e.g.:

   ```
   https://civiclink-api.onrender.com
   ```

   If the name was taken, Render adds letters, e.g. `https://civiclink-api-x7k2.onrender.com`.
   This is **YOUR_API_URL**.
7. Test it: open `YOUR_API_URL/health` in the browser. You should see `"status":"healthy"` and `"database":"connected"`.
   Also `YOUR_API_URL/docs` shows the API list.

**If the build fails:** open the service → **Logs**. The most common cause is a wrong DATABASE_URL
(check it starts with `postgresql+asyncpg://` and ends with `?ssl=require`). Fix it in **Environment** → **Save, rebuild and deploy**.

---

## Step 4 — Point the website at your backend

Only needed if YOUR_API_URL is **not exactly** `https://civiclink-api.onrender.com`.

1. Open `frontend/vercel.json`.
2. In the two lines with `civiclink-api.onrender.com`, put your real Render address instead.
3. Save, then push:

   ```powershell
   git add frontend/vercel.json
   git commit -m "Point website to Render backend"
   git push origin main
   ```

---

## Step 5 — Put the website on Vercel

1. Open **https://vercel.com** → **Sign Up** → **Continue with GitHub**. Choose the **Hobby** (free) plan.
2. Click **Add New…** → **Project** → find **Civiclink3** → **Import**
   (if you don't see it, click **Adjust GitHub App Permissions** and allow that repo).
3. On the setup page:
   - **Root Directory** → click **Edit** → choose **`frontend`** → Continue. *(Important.)*
   - Framework Preset: **Vite** (picked automatically).
   - Build command / Output: leave as they are (`npm run build`, `dist`).
   - Environment variables: **none needed**.
4. Click **Deploy**. It takes 1–2 minutes.
5. Copy your website address, e.g. `https://civiclink3.vercel.app`. This is **YOUR_SITE_URL**.
6. Go back to **Render** → service **civiclink-api** → **Environment** →
   set `STORAGE_PUBLIC_BASE_URL` to `YOUR_SITE_URL/uploads`
   (example: `https://civiclink3.vercel.app/uploads`) → **Save, rebuild and deploy**.

---

## Step 6 — Check that everything works

Open **YOUR_SITE_URL** and check:

1. Home page loads. (If it's the first visit in a while, wait ~1 minute for Render to wake up and refresh.)
2. **Sign in** with the Admin email and password from Step 2 → you reach the Admin dashboard.
3. Ward Information page shows your wards and the map shows ward boundaries.
4. Sign out → **Sign up** as a test citizen → report a complaint in a ward → it appears in the citizen dashboard.
5. Sign in as Admin again → the complaint shows up.
6. Make one test Officer and one test Engineer (see the Staff accounts note in Step 2) and move the test
   complaint through: Officer **Verify** → Nagar Sevak **Assign engineer** → Engineer **Start work** →
   **Work completed** → Officer **Approve** → citizen **Rate**.

If a page shows "Couldn't load", open `YOUR_API_URL/health` first — if that is slow or down, Render is waking up.

---

## Every update after this

Just push to `main`:

```powershell
git add .
git commit -m "what you changed"
git push origin main
```

Render and Vercel both rebuild automatically in a few minutes.

---

## Important limits and safety notes

- **Photo uploads are temporary on the free Render plan.** Render wipes its disk on every restart/redeploy,
  so uploaded complaint photos and reels disappear. Everything else (users, complaints, wards) is safe in Neon.
  For permanent photos, set up an S3-compatible bucket (for example Supabase Storage or Cloudflare R2) and set
  on Render: `STORAGE_PROVIDER=s3`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`, `STORAGE_BUCKET`,
  `STORAGE_REGION`, `STORAGE_ENDPOINT`, `STORAGE_PUBLIC_BASE_URL_S3` (see `backend/.env.example`).
- **Free Render sleeps** after 15 minutes. Fine for demos. For a real launch use a paid Render plan (~$7/month).
- **Never put real secrets in GitHub**: the Neon link, JWT secrets, passwords, API keys go only in the Render
  Environment page.
- **Do not run `seed.py` on the hosted database.** It adds fake demo users and data.
- **Emergency numbers / officials**: only add verified official numbers before going public.
- Email (SendGrid) and SMS (Twilio) are switched **off**. Turn them on later by adding their keys in Render
  (see `backend/.env.example`).
- Vercel Hobby is for non-commercial use. If CivicLink becomes a paid product, move to Vercel Pro or another host.
