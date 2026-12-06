import os
from pathlib import Path
from typing import List, Union
from pydantic import AnyHttpUrl, Field, ValidationError, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/.env, resolved independently of the current working directory.
BACKEND_DIR = Path(__file__).resolve().parents[2]
ENV_FILE_PATH = BACKEND_DIR / ".env"

# JWT secrets have no defaults: they must come from the environment or backend/.env.
JWT_SECRET_MIN_LENGTH = 32
_INSECURE_SECRET_MARKERS = ("change_me", "changeme", "change-in-production", "your-secret", "placeholder")


class ConfigurationError(RuntimeError):
    """Raised at startup when required configuration is missing or insecure."""


class Settings(BaseSettings):
    ENVIRONMENT: str = "development"
    DEBUG: bool = True
    APP_NAME: str = "CivicLink"
    API_V1_STR: str = "/api/v1"

    # Security & Auth — required, no fallback values (repr=False keeps them out of logs/reprs)
    JWT_SECRET: str = Field(..., repr=False)
    JWT_REFRESH_SECRET: str = Field(..., repr=False)
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 120
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ALGORITHM: str = "HS256"

    # Database
    DATABASE_URL: str = "sqlite+aiosqlite:///./civiclink.db"
    DATABASE_SYNC_URL: str = "sqlite:///./civiclink.db"

    # Storage
    STORAGE_PROVIDER: str = "local"  # local, s3, supabase
    STORAGE_LOCAL_DIR: str = "./uploads"
    STORAGE_ENDPOINT: str = ""
    STORAGE_ACCESS_KEY: str = Field("", repr=False)
    STORAGE_SECRET_KEY: str = Field("", repr=False)
    STORAGE_BUCKET: str = ""
    STORAGE_REGION: str = ""
    STORAGE_PUBLIC_BASE_URL: str = "http://127.0.0.1:8000/uploads"
    STORAGE_PUBLIC_BASE_URL_S3: str = ""  # optional CDN/public URL prefix for the S3 bucket

    # Maps (OpenStreetMap tiles via Leaflet; no key required)
    MAPS_PROVIDER: str = "osm"
    MAPS_API_KEY: str = ""

    # Email (SendGrid) & SMS (Twilio). Anything other than a fully configured
    # provider means the channel is DISABLED: nothing is sent and the result
    # says so; there is never a simulated success.
    EMAIL_PROVIDER: str = "disabled"  # sendgrid | disabled
    EMAIL_API_KEY: str = Field("", repr=False)  # SendGrid API key
    EMAIL_FROM: str = ""  # must be a SendGrid-verified sender address
    SMS_PROVIDER: str = "disabled"  # twilio | disabled
    SMS_API_KEY: str = Field("", repr=False)  # legacy, unused
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = Field("", repr=False)
    TWILIO_FROM_NUMBER: str = ""  # E.164, e.g. +1XXXXXXXXXX

    # AI Verification
    AI_VERIFICATION_PROVIDER: str = "heuristic"
    AI_VERIFICATION_API_KEY: str = ""
    AI_VERIFICATION_ENDPOINT: str = ""

    # CORS
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ]

    model_config = SettingsConfigDict(
        env_file=str(ENV_FILE_PATH),
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="allow",
    )

    @field_validator("JWT_SECRET", "JWT_REFRESH_SECRET")
    @classmethod
    def _validate_jwt_secret(cls, value: str) -> str:
        value = value.strip()
        if len(value) < JWT_SECRET_MIN_LENGTH:
            raise ValueError(f"must be at least {JWT_SECRET_MIN_LENGTH} characters long")
        lowered = value.lower()
        if any(marker in lowered for marker in _INSECURE_SECRET_MARKERS):
            raise ValueError("is a placeholder/insecure value; generate a new random secret")
        return value

    @model_validator(mode="after")
    def _validate_distinct_jwt_secrets(self) -> "Settings":
        if self.JWT_SECRET == self.JWT_REFRESH_SECRET:
            raise ValueError("JWT_SECRET and JWT_REFRESH_SECRET must be different values")
        return self


def _load_settings() -> Settings:
    """Load settings, failing fast with a clear message that never echoes secret values."""
    try:
        return Settings()
    except ValidationError as exc:
        problems = []
        for err in exc.errors():
            field = ".".join(str(part) for part in err.get("loc", ())) or "settings"
            if err.get("type") == "missing":
                message = "is not set (define it in the environment or in backend/.env)"
            else:
                message = err.get("msg", "is invalid")
            problems.append(f"  - {field}: {message}")
        raise ConfigurationError(
            "CivicLink configuration error - refusing to start.\n"
            + "\n".join(problems)
            + f"\nExpected env file: {ENV_FILE_PATH}"
            + "\nGenerate a secret with: python -c \"import secrets; print(secrets.token_urlsafe(64))\""
        ) from None


settings = _load_settings()
