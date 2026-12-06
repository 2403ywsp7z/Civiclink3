"""Add development_reels.category and development_reels.status.

The DevelopmentReel model declares both columns as NOT NULL, but databases
created before they were added do not have them, which breaks every query that
eager-loads reels (users, wards, projects, complaints, ...).

Backfill rules (approved 2026-11-10):
  * category: 'Uncategorized' for every existing row. Real categories are NOT
    inferred from titles; they must be set by an authorised person later.
  * status:   derived from is_published -> 1 = 'approved', 0 = 'pending'.

Revision ID: 0002_add_reel_category_status
Revises: 0001_baseline
Create Date: 2026-11-10
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0002_add_reel_category_status"
down_revision: Union[str, None] = "0001_baseline"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

TABLE = "development_reels"
STATUS_INDEX = "ix_development_reels_status"
UNCATEGORIZED = "Uncategorized"


def _columns(bind) -> set:
    return {c["name"] for c in sa.inspect(bind).get_columns(TABLE)}


def _indexes(bind) -> set:
    return {i["name"] for i in sa.inspect(bind).get_indexes(TABLE)}


def upgrade() -> None:
    bind = op.get_bind()
    existing = _columns(bind)

    # Step 1: add the columns as nullable (skipped if they already exist, e.g.
    # on a database created from the current models).
    missing = [name for name in ("category", "status") if name not in existing]
    if missing:
        with op.batch_alter_table(TABLE, recreate="always") as batch:
            if "category" in missing:
                batch.add_column(sa.Column("category", sa.String(length=50), nullable=True))
            if "status" in missing:
                batch.add_column(sa.Column("status", sa.String(length=20), nullable=True))

    # Step 2: backfill existing rows only where values are missing.
    op.execute(
        sa.text(f"UPDATE {TABLE} SET category = :category WHERE category IS NULL")
        .bindparams(category=UNCATEGORIZED)
    )
    op.execute(
        sa.text(
            f"UPDATE {TABLE} SET status = CASE WHEN is_published = 1 "
            "THEN 'approved' ELSE 'pending' END WHERE status IS NULL"
        )
    )

    # Step 3: refuse to continue if anything is still unfilled.
    remaining = bind.execute(
        sa.text(f"SELECT COUNT(*) FROM {TABLE} WHERE category IS NULL OR status IS NULL")
    ).scalar()
    if remaining:
        raise RuntimeError(f"{remaining} development_reels rows still have NULL category/status")

    # Step 4: enforce NOT NULL (matching the model) and add the status index.
    with op.batch_alter_table(TABLE, recreate="always") as batch:
        batch.alter_column("category", existing_type=sa.String(length=50), nullable=False)
        batch.alter_column("status", existing_type=sa.String(length=20), nullable=False)
        if STATUS_INDEX not in _indexes(bind):
            batch.create_index(STATUS_INDEX, ["status"], unique=False)


def downgrade() -> None:
    bind = op.get_bind()
    with op.batch_alter_table(TABLE, recreate="always") as batch:
        if STATUS_INDEX in _indexes(bind):
            batch.drop_index(STATUS_INDEX)
        existing = _columns(bind)
        if "status" in existing:
            batch.drop_column("status")
        if "category" in existing:
            batch.drop_column("category")
