-- SQLite migration script for CivicLink
-- Idempotent: checks before altering

-- 1. Add column completion_gps_verified to complaint_evidence if not exists
PRAGMA table_info(complaint_evidence);
-- The above will be processed by the script; we handle via conditional in shell.

-- 2. Map any role values not in the new set to ADMIN (safe default)
UPDATE users SET role = 'ADMIN' WHERE role NOT IN ('ADMIN','NAGAR_SEVAK','CONSTRUCTION');

-- 3. Ensure completion_gps_verified column exists (run only if missing)
-- SQLite does not support IF NOT EXISTS for ALTER COLUMN, so we use a pragma check via shell script later.

-- End of script

