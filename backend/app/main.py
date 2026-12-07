import os
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from sqlalchemy import text

from app.core.database import engine, Base
from app.services.storage import storage_service
from app.api.v1 import (
    auth, users, roles, wards, departments, complaints,
    evidence, projects, reels, announcements, cleaning,
    emergency, municipal_officials, feedback, analytics,
    audit_logs, notifications, system
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Ensure upload directory exists
    os.makedirs(settings.STORAGE_LOCAL_DIR, exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_LOCAL_DIR, "evidence"), exist_ok=True)
    os.makedirs(os.path.join(settings.STORAGE_LOCAL_DIR, "reels"), exist_ok=True)

    # Initialize tables on startup
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    system.log_integration_status()

    yield

    # Shutdown
    await engine.dispose()


app = FastAPI(
    title="CivicLink API — Unified Smart Municipal Governance Platform",
    description="Production-oriented REST API connecting Citizens, Nagar Sevaks, Officers, Engineers, Contractors, and Administrators.",
    version="1.0.0",
    docs_url="/docs",
    redoc_url="/redoc",
    lifespan=lifespan,
)

# CORS Middleware — GAP 9 FIX: explicit origins (wildcard + credentials is browser-rejected)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite dev server
        "http://127.0.0.1:5173",
        "http://localhost:4173",   # Vite preview
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count"],
)

# Mount uploads static folder for local storage mode. Create it first: on a fresh
# server (e.g. Render) the folder does not exist yet at import time, and skipping
# the mount would make every uploaded photo return 404.
os.makedirs(settings.STORAGE_LOCAL_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=settings.STORAGE_LOCAL_DIR), name="uploads")


# Global Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    if settings.DEBUG:
        import traceback
        traceback.print_exc()
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An internal server error occurred. Please try again later."}
    )


# Health Check
@app.get("/health", tags=["Health"])
async def health_check():
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        db_status = "unavailable"
    return JSONResponse(
        status_code=status.HTTP_200_OK if db_status == "connected" else status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "healthy" if db_status == "connected" else "degraded",
            "platform": "CivicLink Smart Municipal OS",
            "version": "1.0.0",
            "environment": settings.ENVIRONMENT,
            "database": db_status,
            "storage_provider": storage_service.name,
            "maps_provider": settings.MAPS_PROVIDER,
        },
    )


# Include all v1 routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(users.router, prefix=settings.API_V1_STR)
app.include_router(roles.router, prefix=settings.API_V1_STR)
app.include_router(wards.router, prefix=settings.API_V1_STR)
app.include_router(departments.router, prefix=settings.API_V1_STR)
app.include_router(complaints.router, prefix=settings.API_V1_STR)
app.include_router(evidence.router, prefix=settings.API_V1_STR)
app.include_router(projects.router, prefix=settings.API_V1_STR)
app.include_router(reels.router, prefix=settings.API_V1_STR)
app.include_router(announcements.router, prefix=settings.API_V1_STR)
app.include_router(cleaning.router, prefix=settings.API_V1_STR)
app.include_router(emergency.router, prefix=settings.API_V1_STR)
app.include_router(municipal_officials.router, prefix=settings.API_V1_STR)
app.include_router(feedback.router, prefix=settings.API_V1_STR)
app.include_router(analytics.router, prefix=settings.API_V1_STR)
app.include_router(audit_logs.router, prefix=settings.API_V1_STR)
app.include_router(notifications.router, prefix=settings.API_V1_STR)
app.include_router(system.router, prefix=settings.API_V1_STR)
