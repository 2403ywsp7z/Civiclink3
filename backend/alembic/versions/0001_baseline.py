"""Baseline: schema as it existed before Alembic was introduced.

This revision intentionally performs no operations. Existing databases that
were created by `Base.metadata.create_all` before Alembic (e.g. civiclink.db,
which lacks development_reels.category/status) are marked with
`alembic stamp 0001_baseline` and then upgraded.

Revision ID: 0001_baseline
Revises:
Create Date: 2026-11-10
"""
from typing import Sequence, Union

revision: str = "0001_baseline"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    pass


def downgrade() -> None:
    pass
