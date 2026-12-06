"""File storage providers.

* ``local`` (default): files are written under STORAGE_LOCAL_DIR and served at
  STORAGE_PUBLIC_BASE_URL.
* ``s3``: real uploads to an S3 (or S3-compatible) bucket with boto3.
  Requires STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY and STORAGE_BUCKET
  (STORAGE_REGION and STORAGE_ENDPOINT are optional). If any required key is
  missing, S3 is reported as *disabled* and uploads fall back to local storage;
  this is logged at startup and visible via GET /api/v1/system/integrations.

Every provider computes the SHA-256 of the bytes it actually stored; there are
no placeholder checksums or sizes.
"""
import asyncio
import hashlib
import logging
import os
import tempfile
import uuid
from abc import ABC, abstractmethod
from typing import Optional, Tuple

from fastapi import HTTPException, UploadFile

from app.core.config import settings

logger = logging.getLogger(__name__)

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "application/pdf": ".pdf",
}

MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB
_CHUNK = 1024 * 1024
_SAFE_SUBFOLDERS = {"evidence", "reels", "thumbnails", "resolution"}


def _validate(file: UploadFile, subfolder: str) -> str:
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{file.content_type}'. Allowed: {list(ALLOWED_MIME_TYPES.keys())}",
        )
    if subfolder not in _SAFE_SUBFOLDERS:
        raise HTTPException(status_code=400, detail=f"Invalid upload folder '{subfolder}'.")
    return ALLOWED_MIME_TYPES[file.content_type]


async def _copy_with_hash(file: UploadFile, out) -> Tuple[str, int]:
    """Stream the upload into ``out`` enforcing the size limit; return (sha256, size)."""
    hasher = hashlib.sha256()
    size = 0
    while chunk := await file.read(_CHUNK):
        size += len(chunk)
        if size > MAX_FILE_SIZE_BYTES:
            raise HTTPException(status_code=400, detail="File exceeds maximum allowed size (50MB).")
        hasher.update(chunk)
        out.write(chunk)
    if size == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    return hasher.hexdigest(), size


class StorageProvider(ABC):
    name: str = "abstract"

    @abstractmethod
    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        """Save a file and return (file_url, sha256_hash, file_size)."""

    @abstractmethod
    async def stored_sha256(self, file_url: str) -> Optional[str]:
        """SHA-256 of the stored object behind ``file_url``; None if it is not ours / not found."""


class LocalStorageProvider(StorageProvider):
    name = "local"

    def __init__(self, upload_dir: str = settings.STORAGE_LOCAL_DIR, base_url: str = settings.STORAGE_PUBLIC_BASE_URL):
        self.upload_dir = upload_dir
        self.base_url = base_url.rstrip("/")
        os.makedirs(self.upload_dir, exist_ok=True)

    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        ext = _validate(file, subfolder)
        target_dir = os.path.join(self.upload_dir, subfolder)
        os.makedirs(target_dir, exist_ok=True)
        unique_name = f"{uuid.uuid4().hex}{ext}"
        target_path = os.path.join(target_dir, unique_name)
        try:
            with open(target_path, "wb") as f:
                sha256_hash, file_size = await _copy_with_hash(file, f)
        except Exception:
            if os.path.exists(target_path):
                os.remove(target_path)
            raise
        return f"{self.base_url}/{subfolder}/{unique_name}", sha256_hash, file_size

    def _path_for(self, file_url: str) -> Optional[str]:
        prefix = self.base_url + "/"
        if not file_url.startswith(prefix):
            return None
        rel = file_url[len(prefix):]
        root = os.path.realpath(self.upload_dir)
        path = os.path.realpath(os.path.join(root, rel))
        if not path.startswith(root + os.sep):
            return None  # path traversal attempt
        return path

    async def stored_sha256(self, file_url: str) -> Optional[str]:
        path = self._path_for(file_url)
        if not path or not os.path.isfile(path):
            return None
        hasher = hashlib.sha256()
        with open(path, "rb") as f:
            for chunk in iter(lambda: f.read(_CHUNK), b""):
                hasher.update(chunk)
        return hasher.hexdigest()


class S3StorageProvider(StorageProvider):
    """Real S3 / S3-compatible uploads via boto3. The SHA-256 is stored as object metadata."""

    name = "s3"

    def __init__(self):
        import boto3  # imported lazily so local-only installs do not need it

        self.bucket = settings.STORAGE_BUCKET
        self.region = settings.STORAGE_REGION or None
        self.endpoint = settings.STORAGE_ENDPOINT or None
        self.client = boto3.client(
            "s3",
            aws_access_key_id=settings.STORAGE_ACCESS_KEY,
            aws_secret_access_key=settings.STORAGE_SECRET_KEY,
            region_name=self.region,
            endpoint_url=self.endpoint,
        )
        if settings.STORAGE_PUBLIC_BASE_URL_S3:
            self.public_base = settings.STORAGE_PUBLIC_BASE_URL_S3.rstrip("/")
        elif self.endpoint:
            self.public_base = f"{self.endpoint.rstrip('/')}/{self.bucket}"
        else:
            region = self.region or "us-east-1"
            self.public_base = f"https://{self.bucket}.s3.{region}.amazonaws.com"

    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        ext = _validate(file, subfolder)
        key = f"{subfolder}/{uuid.uuid4().hex}{ext}"
        with tempfile.TemporaryFile() as tmp:
            sha256_hash, file_size = await _copy_with_hash(file, tmp)
            tmp.seek(0)
            try:
                await asyncio.to_thread(
                    self.client.upload_fileobj,
                    tmp,
                    self.bucket,
                    key,
                    ExtraArgs={"ContentType": file.content_type, "Metadata": {"sha256": sha256_hash}},
                )
            except Exception as exc:  # botocore errors: surface a real failure, never fake success
                logger.error("S3 upload failed for key %s: %s", key, exc)
                raise HTTPException(status_code=502, detail="File storage (S3) upload failed.") from None
        return f"{self.public_base}/{key}", sha256_hash, file_size

    async def stored_sha256(self, file_url: str) -> Optional[str]:
        prefix = self.public_base + "/"
        if not file_url.startswith(prefix):
            return None
        key = file_url[len(prefix):]
        try:
            head = await asyncio.to_thread(self.client.head_object, Bucket=self.bucket, Key=key)
        except Exception:
            return None
        return (head.get("Metadata") or {}).get("sha256")


def s3_missing_settings() -> list:
    required = {
        "STORAGE_ACCESS_KEY": settings.STORAGE_ACCESS_KEY,
        "STORAGE_SECRET_KEY": settings.STORAGE_SECRET_KEY,
        "STORAGE_BUCKET": settings.STORAGE_BUCKET,
    }
    return [k for k, v in required.items() if not v]


def get_storage_provider() -> StorageProvider:
    requested = (settings.STORAGE_PROVIDER or "local").lower()
    if requested in ("s3", "supabase"):
        missing = s3_missing_settings()
        if missing:
            logger.warning(
                "S3 storage DISABLED: STORAGE_PROVIDER=%s but %s not set. Uploads use LOCAL storage.",
                requested, ", ".join(missing),
            )
            return LocalStorageProvider()
        return S3StorageProvider()
    return LocalStorageProvider()


storage_service = get_storage_provider()
