"""Import VVCMC electoral wards (2022 ward formation) from local source files.

Sources (kept in backend/data/, not committed):
  * wards.geojson  - ArcGIS feature layer "Vasai_Virar_Ward_Boundary"
                     (layers.json serviceItemId d339242a27f144baac4962ed5c13d12e),
                     WGS84 polygons + Census 2011 / LGD attributes.
  * wards_review.csv - manual review status per feature (VERIFIED_NAME_PRESENT,
                     NEEDS_OFFICIAL_VERIFICATION, EXCLUDED_AREA).
  * final_ward_map.pdf - "Final Ward Formation For General Election 2022 -
                     Vasai Virar Municipal Corporation", ward population table.
                     Published at https://vvcmc.in/wp-content/uploads/2022/05/final_ward_map.pdf
                     (listed on https://vvcmc.in/en/ward-formation-2022/).

Rules:
  * EXCLUDED_AREA features are skipped (listed in the output).
  * Population / SC / ST must match the official PDF table exactly, otherwise
    the import aborts; nothing is guessed.
  * Unknown fields (zone, health score, councillor) stay NULL.
  * area_sq_km and the centre point are computed from the boundary polygon.
  * Idempotent: rows are matched on ward_number. A pre-existing ward that was
    not created by this importer (source_object_id IS NULL) is never
    overwritten; it is reported as a conflict.

Usage:
  python -m scripts.import_wards --db civiclink.db --dry-run
  python -m scripts.import_wards --db civiclink.db
"""
import csv
import json
import math
import re
import sys
from typing import Dict, List, Optional, Tuple

from scripts._common import DATA_DIR, base_parser, resolve_db, sync_session

GEOJSON = DATA_DIR / "wards.geojson"
REVIEW_CSV = DATA_DIR / "wards_review.csv"
WARD_MAP_PDF = DATA_DIR / "final_ward_map.pdf"
DATA_SOURCE = (
    "VVCMC Ward Formation 2022: wards.geojson (ArcGIS item d339242a27f144baac4962ed5c13d12e); "
    "population verified against https://vvcmc.in/wp-content/uploads/2022/05/final_ward_map.pdf"
)
EARTH_RADIUS_M = 6378137.0
EXPECTED_WARD_COUNT = 42  # "Total Wards 42" on the official map


# ---------------------------------------------------------------- geometry --
def _ring_area_m2(ring: List[List[float]]) -> float:
    """Signed spherical ring area (same approximation as turf.js / d3-geo)."""
    if len(ring) < 4:
        return 0.0
    if ring[0][:2] != ring[-1][:2]:
        ring = ring + [ring[0]]
    total = 0.0
    for (lon1, lat1, *_), (lon2, lat2, *_) in zip(ring, ring[1:]):
        total += math.radians(lon2 - lon1) * (2 + math.sin(math.radians(lat1)) + math.sin(math.radians(lat2)))
    return total * EARTH_RADIUS_M ** 2 / 2.0


def _polygons(geometry: Dict) -> List[List[List[List[float]]]]:
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"]]
    if geometry["type"] == "MultiPolygon":
        return geometry["coordinates"]
    raise ValueError(f"Unsupported geometry type {geometry['type']}")


def area_sq_km(geometry: Dict) -> float:
    area = 0.0
    for rings in _polygons(geometry):
        outer, holes = rings[0], rings[1:]
        area += abs(_ring_area_m2(outer)) - sum(abs(_ring_area_m2(h)) for h in holes)
    return area / 1e6


def centroid(geometry: Dict) -> Tuple[float, float]:
    """Area-weighted planar centroid in lon/lat (adequate at ward scale)."""
    sx = sy = sa = 0.0
    for rings in _polygons(geometry):
        for idx, ring in enumerate(rings):
            sign = 1.0 if idx == 0 else -1.0
            a = cx = cy = 0.0
            for (x1, y1, *_), (x2, y2, *_) in zip(ring, ring[1:]):
                cross = x1 * y2 - x2 * y1
                a += cross
                cx += (x1 + x2) * cross
                cy += (y1 + y2) * cross
            if a == 0:
                continue
            a /= 2.0
            sx += sign * abs(a) * (cx / (6 * a))
            sy += sign * abs(a) * (cy / (6 * a))
            sa += sign * abs(a)
    return sy / sa, sx / sa  # (lat, lon)


# ----------------------------------------------------------------- sources --
def load_pdf_population() -> Dict[int, Tuple[int, int, int]]:
    from pypdf import PdfReader

    text = PdfReader(str(WARD_MAP_PDF)).pages[0].extract_text() or ""
    start = text.find("Ward Total Population SC Population ST Population")
    end = text.find("Total ", start + 10)
    if start < 0 or end < 0:
        sys.exit("Could not locate the ward population table in final_ward_map.pdf; aborting.")
    table: Dict[int, Tuple[int, int, int]] = {}
    for line in text[start:end].splitlines()[1:]:
        m = re.fullmatch(r"\s*(\d{1,2})\s+(\d+)\s+(\d+)\s+(\d+)\s*", line)
        if m:
            ward, total, sc, st = map(int, m.groups())
            table[ward] = (total, sc, st)
    if sorted(table) != list(range(1, EXPECTED_WARD_COUNT + 1)):
        sys.exit(f"PDF population table parsed {len(table)} wards (expected {EXPECTED_WARD_COUNT}); aborting.")
    return table


def load_review() -> Dict[int, Dict[str, str]]:
    with open(REVIEW_CSV, newline="", encoding="utf-8") as f:
        return {int(r["objectid"]): r for r in csv.DictReader(f)}


def build_records() -> Tuple[List[Dict], List[Dict]]:
    features = json.loads(GEOJSON.read_text(encoding="utf-8"))["features"]
    review = load_review()
    pdf_pop = load_pdf_population()
    if len(features) != len(review):
        sys.exit(f"wards.geojson has {len(features)} features but wards_review.csv has {len(review)} rows.")

    records, excluded = [], []
    for feat in features:
        props = feat["properties"]
        oid = int(props["objectid"])
        row = review.get(oid)
        if row is None:
            sys.exit(f"objectid {oid} missing from wards_review.csv")
        status = row["status"]
        if status == "EXCLUDED_AREA":
            excluded.append({"objectid": oid, "geojson_ward_code": props.get("sourcewardcode")})
            continue
        if status not in ("VERIFIED_NAME_PRESENT", "NEEDS_OFFICIAL_VERIFICATION"):
            sys.exit(f"objectid {oid}: unknown review status {status!r}")
        ward_no = int(props["sourcewardcode"])
        if str(ward_no) != row["sourcewardcode"]:
            sys.exit(f"objectid {oid}: ward code mismatch between GeoJSON and review CSV")

        pop = (props.get("population"), props.get("popsc"), props.get("popst"))
        if pdf_pop.get(ward_no) != pop:
            sys.exit(f"Ward {ward_no}: GeoJSON population {pop} != official PDF {pdf_pop.get(ward_no)}; aborting.")

        lgd_name: Optional[str] = props.get("ward_lgd_name") if status == "VERIFIED_NAME_PRESENT" else None
        lgd_code: Optional[int] = props.get("ward_lgd_code") if status == "VERIFIED_NAME_PRESENT" else None
        geometry = feat["geometry"]
        lat, lon = centroid(geometry)
        records.append({
            "ward_number": ward_no,
            # Official name where the LGD directory has one; otherwise the official ward number only.
            "name": lgd_name or f"Ward No.{ward_no}",
            "population": pop[0],
            "population_sc": pop[1],
            "population_st": pop[2],
            "area_sq_km": round(area_sq_km(geometry), 3),
            "center_latitude": round(lat, 6),
            "center_longitude": round(lon, 6),
            "boundary_geojson": json.dumps(geometry, separators=(",", ":")),
            "lgd_ward_code": lgd_code,
            "census_town_code": props.get("towncensuscode2011"),
            "source_object_id": oid,
            "verification_status": status,
            "data_source": DATA_SOURCE,
        })

    numbers = sorted(r["ward_number"] for r in records)
    if numbers != list(range(1, EXPECTED_WARD_COUNT + 1)):
        sys.exit(f"Expected wards 1..{EXPECTED_WARD_COUNT} after exclusions, got {numbers}")
    return records, excluded


# -------------------------------------------------------------------- main --
def main() -> None:
    parser = base_parser("Import VVCMC wards from wards.geojson")
    parser.add_argument("--dry-run", action="store_true", help="Show what would change without writing")
    args = parser.parse_args()
    db_path = resolve_db(args.db)

    records, excluded = build_records()
    print(f"Source: {len(records)} wards to import, {len(excluded)} EXCLUDED_AREA features skipped:")
    for e in excluded:
        print(f"  - objectid {e['objectid']} (no ward code)")

    from app.models.ward import Ward

    session, engine = sync_session(db_path)
    created = updated = unchanged = 0
    conflicts = []
    try:
        existing = {w.ward_number: w for w in session.query(Ward).all()}
        for rec in records:
            ward = existing.get(rec["ward_number"])
            if ward is None:
                session.add(Ward(**rec))
                created += 1
                continue
            if ward.source_object_id is None:
                conflicts.append((rec["ward_number"], ward.name))
                continue
            changes = {k: v for k, v in rec.items() if getattr(ward, k) != v}
            if changes:
                for k, v in changes.items():
                    setattr(ward, k, v)
                updated += 1
            else:
                unchanged += 1
        pending = sum(r["verification_status"] == "NEEDS_OFFICIAL_VERIFICATION" for r in records)
        print(f"Result: created={created} updated={updated} unchanged={unchanged} conflicts={len(conflicts)} "
              f"(of which pending official verification in source: {pending})")
        for number, name in conflicts:
            print(f"  CONFLICT: ward_number {number} already exists as non-imported record {name!r}; left untouched")
        if args.dry_run:
            session.rollback()
            print("Dry run: no changes written.")
        else:
            session.commit()
            print("Committed.")
    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()
