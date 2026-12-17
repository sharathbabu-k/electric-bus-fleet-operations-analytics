"""Comprehensive QA & regression test suite for Electric Bus Fleet Operations Analytics."""

from __future__ import annotations

import io
import os
import sqlite3
import sys

import pandas as pd
import pytest

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from app import create_app

DB_PATH = os.path.join(PROJECT_ROOT, "data", "fleet_operations.db")


@pytest.fixture(scope="module")
def client():
    app = create_app(db_path=DB_PATH)
    app.config["TESTING"] = True
    with app.test_client() as test_client:
        yield test_client


@pytest.fixture(scope="module")
def db_conn():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    yield conn
    conn.close()


def test_database_integrity_and_consistency(db_conn):
    assert os.path.exists(DB_PATH)
    assert db_conn.execute("SELECT COUNT(*) FROM depots").fetchone()[0] == 5
    assert db_conn.execute("SELECT COUNT(*) FROM routes").fetchone()[0] == 12
    assert db_conn.execute("SELECT COUNT(*) FROM buses").fetchone()[0] == 100
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations").fetchone()[0] == 9000

    # Synthetic flags
    assert db_conn.execute("SELECT COUNT(*) FROM buses WHERE is_synthetic != 1").fetchone()[0] == 0
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE is_synthetic != 1").fetchone()[0] == 0

    # Energy, SoC, trip math & shed-out consistency
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE energy_consumed_kwh < 0").fetchone()[0] == 0
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE shed_out = 0 AND (actual_km != 0 OR completed_trips != 0)").fetchone()[0] == 0
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE shed_out = 1 AND actual_km <= 0").fetchone()[0] == 0
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE scheduled_trips != completed_trips + missed_trips").fetchone()[0] == 0
    assert db_conn.execute("SELECT COUNT(*) FROM daily_operations WHERE min_soc_pct < 0 OR start_soc_pct > 100 OR end_soc_pct > 100").fetchone()[0] == 0


def test_index_page_and_synthetic_labeling(client):
    res = client.get("/")
    assert res.status_code == 200
    assert b"E-Bus Ops" in res.data
    assert b"100% SYNTHETIC DATA" in res.data
    assert b"Synthetic Simulation Environment" in res.data


def test_kpi_reconciliation_against_sqlite(client, db_conn):
    res = client.get("/api/overview")
    assert res.status_code == 200
    kpis = res.get_json()["kpis"]

    row = db_conn.execute("""
        SELECT
            COUNT(DISTINCT bus_id) AS total_buses,
            ROUND(AVG(CASE WHEN shed_out = 1 THEN 100.0 ELSE 0.0 END), 2) AS availability_pct,
            ROUND(SUM(actual_km), 1) AS total_actual_km,
            ROUND(SUM(scheduled_km), 1) AS total_scheduled_km,
            ROUND(SUM(energy_consumed_kwh), 1) AS total_energy_kwh,
            ROUND(SUM(energy_consumed_kwh) / NULLIF(SUM(actual_km), 0), 3) AS avg_kwh_per_km,
            SUM(missed_trips) AS total_missed_trips,
            ROUND(SUM(downtime_hours), 1) AS total_downtime_hours
        FROM daily_operations
    """).fetchone()

    for key in ["total_buses", "availability_pct", "total_actual_km", "total_scheduled_km",
                "total_energy_kwh", "avg_kwh_per_km", "total_missed_trips", "total_downtime_hours"]:
        assert kpis[key] == row[key], f"Mismatch on {key}"


def test_availability_and_utilisation_reconciliation(client, db_conn):
    res = client.get("/api/availability")
    assert res.status_code == 200
    by_depot = {d["depot_id"]: d for d in res.get_json()["by_depot"]}
    assert len(by_depot) == 5

    db_row = db_conn.execute("""
        SELECT
            ROUND(AVG(CASE WHEN shed_out = 1 THEN 100.0 ELSE 0.0 END), 2) AS avail,
            ROUND(SUM(actual_km) / NULLIF(SUM(scheduled_km), 0) * 100.0, 2) AS util
        FROM daily_operations WHERE depot_id = 'DEP-02'
    """).fetchone()
    assert by_depot["DEP-02"]["availability_pct"] == db_row["avail"]
    assert by_depot["DEP-02"]["km_utilisation_pct"] == db_row["util"]


def test_individual_and_combined_filters(client):
    # Date filter
    res_date = client.get("/api/overview?start_date=2026-12-01&end_date=2026-12-10")
    assert res_date.status_code == 200
    assert len(res_date.get_json()["trends"]) == 10

    # Depot filter
    res_dep = client.get("/api/overview?depot_id=DEP-01")
    assert res_dep.status_code == 200
    assert res_dep.get_json()["kpis"]["total_buses"] == 20

    # Route filter across overview, battery, and maintenance
    res_route = client.get("/api/overview?route_id=R-101")
    assert res_route.status_code == 200
    assert 0 < res_route.get_json()["kpis"]["total_buses"] < 100

    res_bat_all = client.get("/api/battery").get_json()["charging_by_type"]
    res_bat_r = client.get("/api/battery?route_id=R-101").get_json()["charging_by_type"]
    assert sum(c["sessions"] for c in res_bat_r) < sum(c["sessions"] for c in res_bat_all)

    res_mnt_all = client.get("/api/maintenance").get_json()["by_component"]
    res_mnt_r = client.get("/api/maintenance?route_id=R-101").get_json()["by_component"]
    assert sum(c["incidents"] for c in res_mnt_r) < sum(c["incidents"] for c in res_mnt_all)

    # Combined filters: depot + route + date
    res_combo = client.get("/api/mis?start_date=2026-12-01&end_date=2026-12-05&depot_id=DEP-01&route_id=R-101")
    assert res_combo.status_code == 200
    assert len(res_combo.get_json()["mis_rows"]) == 5


def test_vehicle_endpoint_with_dates_and_404(client):
    res_full = client.get("/api/vehicle/EB-001")
    assert res_full.status_code == 200
    assert res_full.get_json()["summary"]["days_recorded"] == 90

    res_sub = client.get("/api/vehicle/EB-001?start_date=2026-12-01&end_date=2026-12-10")
    assert res_sub.status_code == 200
    assert res_sub.get_json()["summary"]["days_recorded"] == 10
    assert len(res_sub.get_json()["history"]) == 10

    assert client.get("/api/vehicle/EB-999").status_code == 404


def test_csv_exports_match_filters(client):
    res_ops = client.get("/api/export/csv?depot_id=DEP-01&start_date=2026-12-01&end_date=2026-12-05")
    assert res_ops.status_code == 200
    df_ops = pd.read_csv(io.StringIO(res_ops.data.decode("utf-8")))
    assert len(df_ops) == 100  # 20 buses * 5 days
    assert set(df_ops["depot_id"].unique()) == {"DEP-01"}

    for rtype in ["mis", "maintenance", "charging"]:
        res = client.get(f"/api/export/csv?type={rtype}&depot_id=DEP-01")
        assert res.status_code == 200
        assert "text/csv" in res.content_type

    assert client.get("/api/export/csv?type=unknown").status_code == 400


def test_empty_results_invalid_inputs_and_security(client):
    # Mismatched depot + bus yields 0 rows cleanly without crashing
    res_empty = client.get("/api/overview?depot_id=DEP-01&bus_id=EB-002")
    assert res_empty.status_code == 200
    kpis = res_empty.get_json()["kpis"]
    assert kpis["total_buses"] == 0
    assert kpis["total_actual_km"] == 0.0

    # Invalid date format and inverted range
    assert client.get("/api/overview?start_date=12-01-2026").status_code == 400
    assert client.get("/api/overview?start_date=2026-12-15&end_date=2026-12-01").status_code == 400

    # SQL injection resilience
    res_sqli = client.get("/api/overview?depot_id=DEP-01' OR '1'='1")
    assert res_sqli.status_code == 200
    assert res_sqli.get_json()["kpis"]["total_buses"] == 0


def test_static_json_matches_flask_overview(client):
    import json

    demo_dir = os.path.join(PROJECT_ROOT, "demo", "data")
    with open(os.path.join(demo_dir, "operations.json"), "r", encoding="utf-8") as f:
        ops_payload = json.load(f)

    cols = ops_payload["columns"]
    idx = {c: i for i, c in enumerate(cols)}
    rows = ops_payload["rows"]

    shed_count = sum(1 for r in rows if r[idx["shed_out"]] == 1)
    actual_km = round(sum(r[idx["actual_km"]] for r in rows), 1)
    energy_kwh = round(sum(r[idx["energy_consumed_kwh"]] for r in rows), 1)
    downtime_hrs = round(sum(r[idx["downtime_hours"]] for r in rows), 1)
    missed_trips = sum(r[idx["missed_trips"]] for r in rows)

    api_kpis = client.get("/api/overview").get_json()["kpis"]
    assert len(rows) == 9000
    assert round((shed_count / len(rows)) * 100.0, 2) == api_kpis["availability_pct"]
    assert actual_km == api_kpis["total_actual_km"]
    assert energy_kwh == api_kpis["total_energy_kwh"]
    assert downtime_hrs == api_kpis["total_downtime_hours"]
    assert missed_trips == api_kpis["total_missed_trips"]
