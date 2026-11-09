# JWT signing secrets

CivicLink signs tokens with two separate HMAC secrets:

| Setting | Used for | Code |
|---|---|---|
| `JWT_SECRET` | Signing and verifying **access** tokens | `create_access_token`, `decode_token(is_refresh=False)` in `backend/app/core/security.py` |
| `JWT_REFRESH_SECRET` | Signing and verifying **refresh** tokens | `create_refresh_token`, `decode_token(is_refresh=True)` |

## Configuration

- Both values are **required** and must be set in the process environment or in
  `backend/.env`. `backend/.env` is loaded by absolute path, so it is found
  no matter which directory the server is started from.
- There are **no fallback defaults in source code**. Startup fails with a
  `ConfigurationError` if a secret is missing, shorter than 32 characters,
  looks like a placeholder (`CHANGE_ME`, `change-in-production`, …), or if both
  secrets are identical. The error message never prints secret values.
- `backend/.env` is excluded from Git by the root `.gitignore`. Only
  `backend/.env.example` (placeholders only) is tracked.

Generate each secret separately:

```bash
python -c "import secrets; print(secrets.token_urlsafe(64))"
```

## Rotation history

| Date | Reason |
|---|---|
| 2026-11-10 | Previous values were hardcoded as defaults in `config.py` and duplicated in `.env`. Both secrets were replaced with fresh random values and the defaults were removed. |

## Impact of rotation

Rotating either secret **invalidates every existing token signed with the old
value**:

- Rotating `JWT_SECRET` → all access tokens are rejected (401).
- Rotating `JWT_REFRESH_SECRET` → all refresh tokens are rejected, so sessions
  cannot be silently renewed.

All users (citizens, officers, engineers, contractors, Nagar Sevaks, admins)
must **log in again** after a rotation. Clients holding stale tokens in local
storage will receive 401 responses until they re-authenticate.

## Production

Do not reuse development secrets in production. Supply them through the
hosting platform's secret store or environment variables, not a committed file.
