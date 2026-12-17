"""
Export SQLite fleet operations database to compact static JSON files for GitHub Pages.

Reads data/fleet_operations.db and writes:
  - demo/data/meta.json
  - demo/data/operations.json
  - demo/data/charging.json
  - demo/data/maintenance.json
"""

from __future__ import annotations

import json
import os
import sqlite3


def export_static_json(project_dir: str) -> dict[str, str]:
    db_path = os.path.join(project_dir, "data", "fleet_operations.db")
    out_dir = os.path.join(project_dir, "demo", "data")
    os.makedirs(out_dir, exist_ok=True)

    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    try:
        depots = [dict(r) for r in conn.execute("SELECT depot_id, depot_name, zone FROM depots ORDER BY depot_id")]
        routes = [dict(r) for r in conn.execute("SELECT route_id, route_name, corridor, distance_km FROM routes ORDER BY route_id")]
        buses = [dict(r) for r in conn.execute(
            "SELECT b.bus_id, b.registration_no, b.depot_id, b.assigned_route_id, b.model, r.route_name "
            "FROM buses b JOIN routes r ON b.assigned_route_id = r.route_id ORDER BY b.bus_id"
        )]
        bounds = dict(conn.execute("SELECT MIN(date) AS min_date, MAX(date) AS max_date FROM daily_operations").fetchone())

        meta = {
            "depots": depots,
            "routes": routes,
            "buses": buses,
            "min_date": bounds["min_date"],
            "max_date": bounds["max_date"],
            "is_synthetic": True,
        }

        ops_cols = [
            "date", "bus_id", "depot_id", "route_id", "vehicle_status", "shed_out",
            "scheduled_trips", "completed_trips", "missed_trips", "scheduled_km",
            "actual_km", "energy_consumed_kwh", "kwh_per_km", "start_soc_pct",
            "end_soc_pct", "min_soc_pct", "downtime_hours", "on_time_pct",
        ]
        ops_rows = [
            list(r)
            for r in conn.execute(f"SELECT {', '.join(ops_cols)} FROM daily_operations ORDER BY date, bus_id")
        ]

        chg_cols = [
            "session_id", "date", "bus_id", "depot_id", "route_id", "charger_type",
            "session_window", "start_soc_pct", "end_soc_pct", "energy_delivered_kwh",
            "duration_hours", "energy_cost_inr",
        ]
        chg_rows = [
            list(r)
            for r in conn.execute("""
                SELECT c.session_id, c.date, c.bus_id, c.depot_id, b.assigned_route_id AS route_id,
                       c.charger_type, c.session_window, c.start_soc_pct, c.end_soc_pct,
                       c.energy_delivered_kwh, c.duration_hours, c.energy_cost_inr
                FROM charging_sessions c
                JOIN buses b ON c.bus_id = b.bus_id
                ORDER BY c.date, c.session_id
            """)
        ]

        mnt_cols = [
            "record_id", "date", "bus_id", "depot_id", "route_id", "maintenance_type",
            "component", "severity", "downtime_hours", "repair_cost_inr", "resolved_same_day",
        ]
        mnt_rows = [
            list(r)
            for r in conn.execute("""
                SELECT m.record_id, m.date, m.bus_id, m.depot_id, b.assigned_route_id AS route_id,
                       m.maintenance_type, m.component, m.severity, m.downtime_hours,
                       m.repair_cost_inr, m.resolved_same_day
                FROM maintenance_records m
                JOIN buses b ON m.bus_id = b.bus_id
                ORDER BY m.date DESC, m.downtime_hours DESC
            """)
        ]

        outputs = {
            "meta": os.path.join(out_dir, "meta.json"),
            "operations": os.path.join(out_dir, "operations.json"),
            "charging": os.path.join(out_dir, "charging.json"),
            "maintenance": os.path.join(out_dir, "maintenance.json"),
        }

        with open(outputs["meta"], "w", encoding="utf-8") as f:
            json.dump(meta, f, separators=(",", ":"))
        with open(outputs["operations"], "w", encoding="utf-8") as f:
            json.dump({"columns": ops_cols, "rows": ops_rows}, f, separators=(",", ":"))
        with open(outputs["charging"], "w", encoding="utf-8") as f:
            json.dump({"columns": chg_cols, "rows": chg_rows}, f, separators=(",", ":"))
        with open(outputs["maintenance"], "w", encoding="utf-8") as f:
            json.dump({"columns": mnt_cols, "rows": mnt_rows}, f, separators=(",", ":"))

        return outputs
    finally:
        conn.close()


if __name__ == "__main__":
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    files = export_static_json(root)
    for key, path in files.items():
        size_kb = os.path.getsize(path) / 1024
        print(f"Exported {key}: {path} ({size_kb:.1f} KB)")
