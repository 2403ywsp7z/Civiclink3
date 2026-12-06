import json
from typing import Any, Optional, Dict
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.municipal import AuditLog
from app.models.user import User


class AuditLogger:
    @staticmethod
    async def log_action(
        db: AsyncSession,
        actor: User,
        action: str,
        module: str,
        record_id: Optional[str] = None,
        previous_state: Optional[Dict[str, Any]] = None,
        new_state: Optional[Dict[str, Any]] = None,
        ip_address: Optional[str] = None,
        user_agent: Optional[str] = None,
    ) -> AuditLog:
        """Create and persist an immutable audit trail entry."""
        log_entry = AuditLog(
            actor_id=actor.id if actor else None,
            actor_name=actor.full_name if actor else "System",
            actor_role=actor.role.value if actor else "SYSTEM",
            action=action,
            module=module,
            record_id=str(record_id) if record_id else None,
            previous_state_json=json.dumps(previous_state, default=str) if previous_state else None,
            new_state_json=json.dumps(new_state, default=str) if new_state else None,
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.add(log_entry)
        await db.commit()
        await db.refresh(log_entry)
        return log_entry


audit_logger = AuditLogger()
