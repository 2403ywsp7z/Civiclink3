"""Offset/limit pagination for list endpoints.

The response body stays a plain JSON list (backward-compatible); the total
number of matching rows is returned in the ``X-Total-Count`` header.
"""
from dataclasses import dataclass
from typing import Callable

from fastapi import Query, Response
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.sql import Select

TOTAL_COUNT_HEADER = "X-Total-Count"


@dataclass
class Page:
    limit: int
    offset: int


def page_params(default_limit: int, max_limit: int) -> Callable[..., Page]:
    """FastAPI dependency factory: ``?limit=&offset=`` with a hard upper bound."""

    def _dep(
        limit: int = Query(default_limit, ge=1, le=max_limit, description=f"Max {max_limit}"),
        offset: int = Query(0, ge=0),
    ) -> Page:
        return Page(limit=limit, offset=offset)

    return _dep


async def paginate(db: AsyncSession, stmt: Select, page: Page, response: Response) -> list:
    """Run ``stmt`` for one page and set X-Total-Count. ``stmt`` must be fully
    filtered and ordered (include a unique tie-breaker so offsets are stable)."""
    total = await db.scalar(select(func.count()).select_from(stmt.order_by(None).subquery()))
    response.headers[TOTAL_COUNT_HEADER] = str(total or 0)
    result = await db.execute(stmt.limit(page.limit).offset(page.offset))
    return list(result.scalars().all())
