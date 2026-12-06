"""Allow unknown values to be NULL and record ward/department provenance.

Previously several columns had invented defaults (ward health score 85,
population 50000, area 4.5 km2, Mumbai centre coordinates, a 48 h department
SLA, "24x7" emergency hours, a 12 min response time, ...). Unknown values must
be stored as NULL so the UI can show "Data unavailable" instead.

Existing values are NOT modified by this migration; it only relaxes NOT NULL
constraints and adds new nullable columns.

New columns:
  wards.lgd_ward_code, wards.census_town_code, wards.population_sc,
  wards.population_st, wards.verification_status, wards.data_source,
  wards.source_object_id
  departments.data_source
  complaints.location_source  ('GPS' | 'MANUAL'; NULL = unknown/legacy)

Revision ID: 0003_genuine_data_nullable_fields
Revises: 0002_add_reel_category_status
Create Date: 2026-11-10
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "0003_genuine_data_nullable_fields"
down_revision: Union[str, None] = "0002_add_reel_category_status"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _columns(table: str) -> set:
    return {c["name"] for c in sa.inspect(op.get_bind()).get_columns(table)}


def _indexes(table: str) -> set:
    return {i["name"] for i in sa.inspect(op.get_bind()).get_indexes(table)}


# (table, column, type) made nullable
_RELAX = [
    ("wards", "zone", sa.String(100)),
    ("wards", "health_score", sa.Float()),
    ("wards", "population", sa.Integer()),
    ("wards", "area_sq_km", sa.Float()),
    ("wards", "center_latitude", sa.Float()),
    ("wards", "center_longitude", sa.Float()),
    ("departments", "sla_hours_default", sa.Integer()),
    ("complaints", "latitude", sa.Float()),
    ("complaints", "longitude", sa.Float()),
    ("development_reels", "duration_seconds", sa.Integer()),
    ("emergency_services", "average_response_mins", sa.Integer()),
    ("emergency_services", "operational_hours", sa.String(100)),
    ("municipal_officials", "office_hours", sa.String(255)),
]

_ADD = {
    "wards": [
        sa.Column("lgd_ward_code", sa.Integer(), nullable=True),
        sa.Column("census_town_code", sa.String(20), nullable=True),
        sa.Column("population_sc", sa.Integer(), nullable=True),
        sa.Column("population_st", sa.Integer(), nullable=True),
        sa.Column("verification_status", sa.String(40), nullable=True),
        sa.Column("data_source", sa.String(255), nullable=True),
        sa.Column("source_object_id", sa.Integer(), nullable=True),
    ],
    "departments": [sa.Column("data_source", sa.String(255), nullable=True)],
    "complaints": [sa.Column("location_source", sa.String(20), nullable=True)],
}

_NEW_INDEXES = [("wards", "ix_wards_lgd_ward_code", ["lgd_ward_code"])]


def upgrade() -> None:
    tables = sorted({t for t, _, _ in _RELAX} | set(_ADD))
    for table in tables:
        existing = _columns(table)
        with op.batch_alter_table(table, recreate="always") as batch:
            for col in _ADD.get(table, []):
                if col.name not in existing:
                    batch.add_column(col.copy())
            for t, name, type_ in _RELAX:
                if t == table and name in existing:
                    batch.alter_column(name, existing_type=type_, nullable=True)
    for table, name, cols in _NEW_INDEXES:
        if name not in _indexes(table):
            op.create_index(name, table, cols, unique=False)


def downgrade() -> None:
    # Re-imposing NOT NULL would fail on rows that legitimately hold NULL, so
    # only the added columns/indexes are removed.
    for table, name, _ in _NEW_INDEXES:
        if name in _indexes(table):
            op.drop_index(name, table_name=table)
    for table, cols in _ADD.items():
        existing = _columns(table)
        with op.batch_alter_table(table, recreate="always") as batch:
            for col in cols:
                if col.name in existing:
                    batch.drop_column(col.name)
