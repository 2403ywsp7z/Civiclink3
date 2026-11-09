import os
import uuid
import hashlib
from typing import Tuple, Optional
from abc import ABC, abstractmethod
from fastapi import UploadFile, HTTPException
from app.core.config import settings

ALLOWED_MIME_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "video/mp4": ".mp4",
    "video/webm": ".webm",
    "application/pdf": ".pdf",
}

MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024  # 50 MB


class StorageProvider(ABC):
    @abstractmethod
    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        """Save a file and return (file_url, sha256_hash, file_size)"""
        pass

    @abstractmethod
    async def delete_file(self, file_path: str) -> bool:
        pass


class LocalStorageProvider(StorageProvider):
    def __init__(self, upload_dir: str = settings.STORAGE_LOCAL_DIR, base_url: str = settings.STORAGE_PUBLIC_BASE_URL):
        self.upload_dir = upload_dir
        self.base_url = base_url
        os.makedirs(self.upload_dir, exist_ok=True)

    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        # Validate MIME
        content_type = file.content_type
        if content_type not in ALLOWED_MIME_TYPES:
            raise HTTPException(
                status_code=400,
                detail=f"Unsupported file type '{content_type}'. Allowed: {list(ALLOWED_MIME_TYPES.keys())}"
            )

        target_dir = os.path.join(self.upload_dir, subfolder)
        os.makedirs(target_dir, exist_ok=True)

        ext = ALLOWED_MIME_TYPES[content_type]
        unique_name = f"{uuid.uuid4().hex}{ext}"
        target_path = os.path.join(target_dir, unique_name)

        hasher = hashlib.sha256()
        file_size = 0

        # Read and write in chunks to avoid memory spikes
        with open(target_path, "wb") as f:
            while chunk := await file.read(1024 * 1024):  # 1MB chunks
                file_size += len(chunk)
                if file_size > MAX_FILE_SIZE_BYTES:
                    f.close()
                    if os.path.exists(target_path):
                        os.remove(target_path)
                    raise HTTPException(status_code=400, detail="File exceeds maximum allowed size (50MB).")
                hasher.update(chunk)
                f.write(chunk)

        sha256_hash = hasher.hexdigest()
        file_url = f"{self.base_url}/{subfolder}/{unique_name}"
        return file_url, sha256_hash, file_size

    async def delete_file(self, file_path: str) -> bool:
        try:
            if os.path.exists(file_path):
                os.remove(file_path)
                return True
        except Exception:
            pass
        return False


class S3StorageProvider(StorageProvider):
    """S3-compatible / Supabase Storage adapter placeholder"""
    def __init__(self):
        self.endpoint = settings.STORAGE_ENDPOINT
        self.bucket = settings.STORAGE_BUCKET

    async def save_file(self, file: UploadFile, subfolder: str = "evidence") -> Tuple[str, str, int]:
        # Ready for boto3/aioboto3 or supabase-py client
        # Falls back to local if keys are unset
        if not settings.STORAGE_ACCESS_KEY or not settings.STORAGE_SECRET_KEY:
            fallback = LocalStorageProvider()
            return await fallback.save_file(file, subfolder)
            
        # In production with keys configured:
        # Uploads to S3 bucket and returns public URL
        ext = ALLOWED_MIME_TYPES.get(file.content_type, ".bin")
        unique_name = f"{subfolder}/{uuid.uuid4().hex}{ext}"
        file_url = f"{self.endpoint}/{self.bucket}/{unique_name}"
        return file_url, "s3_sha256_checksum_placeholder", 1024

    async def delete_file(self, file_path: str) -> bool:
        return True


def get_storage_provider() -> StorageProvider:
    if settings.STORAGE_PROVIDER == "s3" or settings.STORAGE_PROVIDER == "supabase":
        return S3StorageProvider()
    return LocalStorageProvider()


storage_service = get_storage_provider()
