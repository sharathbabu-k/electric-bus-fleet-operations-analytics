"""
Electric Bus Fleet Operations Analytics — Flask Application.

Serves the interactive enterprise dashboard and REST API backed by SQLite.
All data is 100% synthetic.
"""

from __future__ import annotations

import io
import os
import sqlite3
from datetime import datetime
from typing import Any

import pandas as pd
from flask import Flask, Response, jsonify, render_template, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "data", "fleet_operations.db")


def get_db_connection(db_path: str = DB_PATH) -> sqlite3.Connection:
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    return conn


def validate_date_params(args: dict[str, Any]) -> str | None:
    """Validate optional start_date and end_date query parameters."""
    start_date = args.get("start_date") or ""
    end_date = args.get("end_date") or ""

    parsed_start = None
    parsed_end = None

    if start_date:
        try:
            parsed_start = datetime.strptime(start_date, "%Y-%m-%d").date()
        except ValueError:
            return "Invalid start_date format. Expected YYYY-MM-DD."

    if end_date:
        try:
            parsed_end = datetime.strptime(end_date, "%Y-%m-%d").date()
        except ValueError:
            return "Invalid end_date format. Expected YYYY-MM-DD."

    if parsed_start and parsed_end and parsed_start > parsed_end:
        return "start_date cannot be after end_date."

    return None


def build_where_clause(args: dict[str, Any], table_alias: str = "o") -> tuple[str, list[Any]]:
    """Build parameterized SQL WHERE clause from request query parameters."""
    clauses = ["1=1"]
    params: list[Any] = []

    start_date = args.get("start_date")
    end_date = args.get("end_date")
    depot_id = args.get("depot_id")
    route_id = args.get("route_id")
    bus_id = args.get("bus_id")

    if start_date:
        clauses.append(f"{table_alias}.date >= ?")
        params.append(start_date)
    if end_date:
        clauses.append(f"{table_alias}.date <= ?")
        params.append(end_date)
    if depot_id and depot_id != "ALL":
        clauses.append(f"{table_alias}.depot_id = ?")
        params.append(depot_id)
    if route_id and route_id != "ALL":
        if table_alias == "o":
            clauses.append(f"{table_alias}.route_id = ?")
            params.append(route_id)
        else:
            clauses.append(
                f"EXISTS (SELECT 1 FROM buses b WHERE b.bus_id = {table_alias}.bus_id AND b.assigned_route_id = ?)"
            )
            params.append(route_id)
    if bus_id and bus_id != "ALL":
        clauses.append(f"{table_alias}.bus_id = ?")
        params.append(bus_id)

    return " AND ".join(clauses), params


def create_app(db_path: str = DB_PATH) -> Flask:
    app = Flask(__name__)
    app.config["DB_PATH"] = db_path

    @app.route("/")
    def index():
        return render_template("index.html")

    @app.route("/api/filters")
    def api_filters():
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            depots = [dict(r) for r in conn.execute("SELECT depot_id, depot_name, zone FROM depots ORDER BY depot_id")]
            routes = [dict(r) for r in conn.execute("SELECT route_id, route_name, corridor FROM routes ORDER BY route_id")]
            buses = [dict(r) for r in conn.execute("SELECT bus_id, registration_no, depot_id, assigned_route_id, model FROM buses ORDER BY bus_id")]
            date_bounds = dict(conn.execute("SELECT MIN(date) AS min_date, MAX(date) AS max_date FROM daily_operations").fetchone())
            return jsonify({
                "depots": depots,
                "routes": routes,
                "buses": buses,
                "min_date": date_bounds["min_date"],
                "max_date": date_bounds["max_date"],
                "is_synthetic": True,
            })
        finally:
            conn.close()

    @app.route("/api/overview")
    def api_overview():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "o")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            kpis = dict(conn.execute(f"""
                SELECT
                    COUNT(DISTINCT o.bus_id) AS total_buses,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 2), 0.0) AS availability_pct,
                    COALESCE(ROUND(SUM(o.actual_km), 1), 0.0) AS total_actual_km,
                    COALESCE(ROUND(SUM(o.scheduled_km), 1), 0.0) AS total_scheduled_km,
                    COALESCE(ROUND(SUM(o.energy_consumed_kwh), 1), 0.0) AS total_energy_kwh,
                    COALESCE(ROUND(SUM(o.energy_consumed_kwh) / NULLIF(SUM(o.actual_km), 0), 3), 0.0) AS avg_kwh_per_km,
                    COALESCE(SUM(o.missed_trips), 0) AS total_missed_trips,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN o.on_time_pct END), 1), 0.0) AS avg_on_time_pct,
                    COALESCE(ROUND(SUM(o.downtime_hours), 1), 0.0) AS total_downtime_hours
                FROM daily_operations o
                WHERE {where_sql}
            """, params).fetchone())

            trends = [dict(r) for r in conn.execute(f"""
                SELECT
                    o.date,
                    ROUND(SUM(o.scheduled_km), 1) AS scheduled_km,
                    ROUND(SUM(o.actual_km), 1) AS actual_km,
                    ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 1) AS availability_pct,
                    ROUND(SUM(o.energy_consumed_kwh), 1) AS energy_kwh
                FROM daily_operations o
                WHERE {where_sql}
                GROUP BY o.date
                ORDER BY o.date
            """, params)]

            status_dist = [dict(r) for r in conn.execute(f"""
                SELECT o.vehicle_status, COUNT(*) AS count
                FROM daily_operations o
                WHERE {where_sql}
                GROUP BY o.vehicle_status
                ORDER BY count DESC
            """, params)]

            return jsonify({
                "kpis": kpis,
                "trends": trends,
                "status_distribution": status_dist,
            })
        finally:
            conn.close()

    @app.route("/api/availability")
    def api_availability():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "o")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            by_depot = [dict(r) for r in conn.execute(f"""
                SELECT
                    d.depot_id,
                    d.depot_name,
                    COUNT(DISTINCT o.bus_id) AS fleet_size,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 2), 0.0) AS availability_pct,
                    COALESCE(ROUND(SUM(o.actual_km) / NULLIF(SUM(o.scheduled_km), 0) * 100.0, 2), 0.0) AS km_utilisation_pct,
                    COALESCE(ROUND(SUM(o.actual_km), 1), 0.0) AS actual_km,
                    COALESCE(ROUND(SUM(o.downtime_hours), 1), 0.0) AS downtime_hours
                FROM daily_operations o
                JOIN depots d ON o.depot_id = d.depot_id
                WHERE {where_sql}
                GROUP BY d.depot_id, d.depot_name
                ORDER BY availability_pct DESC
            """, params)]

            daily_status = [dict(r) for r in conn.execute(f"""
                SELECT
                    o.date,
                    SUM(CASE WHEN o.vehicle_status = 'In Service' THEN 1 ELSE 0 END) AS in_service,
                    SUM(CASE WHEN o.vehicle_status = 'Scheduled Maintenance' THEN 1 ELSE 0 END) AS scheduled_maint,
                    SUM(CASE WHEN o.vehicle_status = 'Breakdown' THEN 1 ELSE 0 END) AS breakdown,
                    SUM(CASE WHEN o.vehicle_status = 'Charging Hold' THEN 1 ELSE 0 END) AS charging_hold
                FROM daily_operations o
                WHERE {where_sql}
                GROUP BY o.date
                ORDER BY o.date
            """, params)]

            return jsonify({"by_depot": by_depot, "daily_status": daily_status})
        finally:
            conn.close()

    @app.route("/api/battery")
    def api_battery():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_ops, params_ops = build_where_clause(request.args, "o")
        where_chg, params_chg = build_where_clause(request.args, "c")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            soc_summary = dict(conn.execute(f"""
                SELECT
                    COALESCE(ROUND(AVG(o.start_soc_pct), 1), 0.0) AS avg_start_soc,
                    COALESCE(ROUND(AVG(o.end_soc_pct), 1), 0.0) AS avg_end_soc,
                    COALESCE(ROUND(MIN(o.min_soc_pct), 1), 0.0) AS min_soc_observed,
                    COALESCE(SUM(CASE WHEN o.min_soc_pct < 20.0 THEN 1 ELSE 0 END), 0) AS low_soc_events
                FROM daily_operations o
                WHERE {where_ops} AND o.shed_out = 1
            """, params_ops).fetchone())

            charging_by_type = [dict(r) for r in conn.execute(f"""
                SELECT
                    c.charger_type,
                    c.session_window,
                    COUNT(*) AS sessions,
                    COALESCE(ROUND(SUM(c.energy_delivered_kwh), 1), 0.0) AS total_kwh,
                    COALESCE(ROUND(AVG(c.duration_hours), 2), 0.0) AS avg_duration_hrs,
                    COALESCE(ROUND(SUM(c.energy_cost_inr), 2), 0.0) AS total_cost_inr
                FROM charging_sessions c
                WHERE {where_chg}
                GROUP BY c.charger_type, c.session_window
                ORDER BY total_kwh DESC
            """, params_chg)]

            energy_trend = [dict(r) for r in conn.execute(f"""
                SELECT
                    o.date,
                    ROUND(SUM(o.energy_consumed_kwh), 1) AS energy_kwh,
                    COALESCE(ROUND(SUM(o.energy_consumed_kwh) / NULLIF(SUM(o.actual_km), 0), 3), 0.0) AS kwh_per_km
                FROM daily_operations o
                WHERE {where_ops}
                GROUP BY o.date
                ORDER BY o.date
            """, params_ops)]

            return jsonify({
                "soc_summary": soc_summary,
                "charging_by_type": charging_by_type,
                "energy_trend": energy_trend,
            })
        finally:
            conn.close()

    @app.route("/api/routes")
    def api_routes():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "o")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            routes = [dict(r) for r in conn.execute(f"""
                SELECT
                    r.route_id,
                    r.route_name,
                    r.corridor,
                    r.distance_km,
                    COALESCE(SUM(o.scheduled_trips), 0) AS scheduled_trips,
                    COALESCE(SUM(o.completed_trips), 0) AS completed_trips,
                    COALESCE(SUM(o.missed_trips), 0) AS missed_trips,
                    COALESCE(ROUND(SUM(o.actual_km), 1), 0.0) AS actual_km,
                    COALESCE(ROUND(SUM(o.scheduled_km), 1), 0.0) AS scheduled_km,
                    COALESCE(ROUND(SUM(o.energy_consumed_kwh) / NULLIF(SUM(o.actual_km), 0), 3), 0.0) AS kwh_per_km,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN o.on_time_pct END), 1), 0.0) AS on_time_pct
                FROM daily_operations o
                JOIN routes r ON o.route_id = r.route_id
                WHERE {where_sql}
                GROUP BY r.route_id, r.route_name, r.corridor, r.distance_km
                ORDER BY actual_km DESC
            """, params)]
            return jsonify({"routes": routes})
        finally:
            conn.close()

    @app.route("/api/maintenance")
    def api_maintenance():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "m")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            by_component = [dict(r) for r in conn.execute(f"""
                SELECT
                    m.component,
                    COUNT(*) AS incidents,
                    ROUND(SUM(m.downtime_hours), 1) AS downtime_hours,
                    ROUND(SUM(m.repair_cost_inr), 2) AS repair_cost_inr
                FROM maintenance_records m
                WHERE {where_sql}
                GROUP BY m.component
                ORDER BY incidents DESC
            """, params)]

            by_severity = [dict(r) for r in conn.execute(f"""
                SELECT m.severity, COUNT(*) AS count, ROUND(SUM(m.repair_cost_inr), 2) AS cost_inr
                FROM maintenance_records m
                WHERE {where_sql}
                GROUP BY m.severity
            """, params)]

            recent_records = [dict(r) for r in conn.execute(f"""
                SELECT m.record_id, m.date, m.bus_id, m.depot_id, m.maintenance_type,
                       m.component, m.severity, m.downtime_hours, m.repair_cost_inr
                FROM maintenance_records m
                WHERE {where_sql}
                ORDER BY m.date DESC, m.downtime_hours DESC
                LIMIT 50
            """, params)]

            return jsonify({
                "by_component": by_component,
                "by_severity": by_severity,
                "recent_records": recent_records,
            })
        finally:
            conn.close()

    @app.route("/api/mis")
    def api_mis():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "o")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            rows = [dict(r) for r in conn.execute(f"""
                SELECT
                    o.date,
                    d.depot_name,
                    COUNT(DISTINCT o.bus_id) AS fleet_count,
                    SUM(CASE WHEN o.shed_out = 1 THEN 1 ELSE 0 END) AS shed_out_count,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 1), 0.0) AS availability_pct,
                    COALESCE(ROUND(SUM(o.scheduled_km), 1), 0.0) AS scheduled_km,
                    COALESCE(ROUND(SUM(o.actual_km), 1), 0.0) AS actual_km,
                    COALESCE(ROUND(SUM(o.energy_consumed_kwh), 1), 0.0) AS energy_kwh,
                    COALESCE(SUM(o.missed_trips), 0) AS missed_trips,
                    COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN o.on_time_pct END), 1), 0.0) AS on_time_pct
                FROM daily_operations o
                JOIN depots d ON o.depot_id = d.depot_id
                WHERE {where_sql}
                GROUP BY o.date, d.depot_name
                ORDER BY o.date DESC, d.depot_name
                LIMIT 200
            """, params)]
            return jsonify({"mis_rows": rows})
        finally:
            conn.close()

    @app.route("/api/alerts")
    def api_alerts():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400
        where_sql, params = build_where_clause(request.args, "o")
        conn = get_db_connection(app.config["DB_PATH"])
        try:
            alerts = [dict(r) for r in conn.execute(f"""
                SELECT
                    o.date,
                    o.bus_id,
                    o.depot_id,
                    o.route_id,
                    o.vehicle_status,
                    o.min_soc_pct,
                    o.downtime_hours,
                    o.missed_trips,
                    CASE
                        WHEN o.vehicle_status = 'Breakdown' THEN 'Critical Breakdown'
                        WHEN o.vehicle_status = 'Charging Hold' THEN 'Depot Charging Hold'
                        WHEN o.min_soc_pct < 20.0 THEN 'Low Battery SoC (<20%)'
                        WHEN o.downtime_hours >= 4.0 THEN 'High Operational Downtime'
                        ELSE 'Missed Trips Alert'
                    END AS alert_type
                FROM daily_operations o
                WHERE {where_sql}
                  AND (o.vehicle_status IN ('Breakdown', 'Charging Hold') OR o.min_soc_pct < 20.0 OR o.downtime_hours >= 4.0 OR o.missed_trips >= 4)
                ORDER BY o.date DESC, o.downtime_hours DESC
                LIMIT 100
            """, params)]
            return jsonify({"alerts": alerts})
        finally:
            conn.close()

    @app.route("/api/vehicle/<bus_id>")
    def api_vehicle(bus_id: str):
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400

        conn = get_db_connection(app.config["DB_PATH"])
        try:
            bus_row = conn.execute("""
                SELECT b.*, d.depot_name, r.route_name
                FROM buses b
                JOIN depots d ON b.depot_id = d.depot_id
                JOIN routes r ON b.assigned_route_id = r.route_id
                WHERE b.bus_id = ?
            """, (bus_id,)).fetchone()

            if not bus_row:
                return jsonify({"error": "Bus not found"}), 404

            clauses = ["bus_id = ?"]
            params: list[Any] = [bus_id]
            if request.args.get("start_date"):
                clauses.append("date >= ?")
                params.append(request.args.get("start_date"))
            if request.args.get("end_date"):
                clauses.append("date <= ?")
                params.append(request.args.get("end_date"))
            where_sql = " AND ".join(clauses)

            summary = dict(conn.execute(f"""
                SELECT
                    COUNT(*) AS days_recorded,
                    COALESCE(ROUND(AVG(CASE WHEN shed_out = 1 THEN 100.0 ELSE 0.0 END), 1), 0.0) AS availability_pct,
                    COALESCE(ROUND(SUM(actual_km), 1), 0.0) AS total_km,
                    COALESCE(ROUND(SUM(energy_consumed_kwh), 1), 0.0) AS total_energy_kwh,
                    COALESCE(ROUND(SUM(energy_consumed_kwh) / NULLIF(SUM(actual_km), 0), 3), 0.0) AS avg_kwh_per_km,
                    COALESCE(SUM(missed_trips), 0) AS missed_trips,
                    COALESCE(ROUND(SUM(downtime_hours), 1), 0.0) AS downtime_hours
                FROM daily_operations
                WHERE {where_sql}
            """, params).fetchone())

            history = [dict(r) for r in conn.execute(f"""
                SELECT date, vehicle_status, actual_km, energy_consumed_kwh, start_soc_pct, end_soc_pct, min_soc_pct, missed_trips, downtime_hours
                FROM daily_operations
                WHERE {where_sql}
                ORDER BY date DESC
                LIMIT 90
            """, params)]

            return jsonify({
                "vehicle": dict(bus_row),
                "summary": summary,
                "history": history,
            })
        finally:
            conn.close()

    @app.route("/api/export/csv")
    def api_export_csv():
        err = validate_date_params(request.args)
        if err:
            return jsonify({"error": err}), 400

        report_type = request.args.get("type", "operations")
        allowed_types = {"operations", "mis", "maintenance", "charging"}
        if report_type not in allowed_types:
            return jsonify({"error": f"Invalid export type '{report_type}'"}), 400

        conn = get_db_connection(app.config["DB_PATH"])
        try:
            if report_type == "maintenance":
                where_sql, params = build_where_clause(request.args, "m")
                df = pd.read_sql_query(f"""
                    SELECT m.record_id, m.date, m.bus_id, m.depot_id, m.maintenance_type,
                           m.component, m.severity, m.downtime_hours, m.repair_cost_inr,
                           m.resolved_same_day, m.is_synthetic
                    FROM maintenance_records m
                    WHERE {where_sql}
                    ORDER BY m.date DESC, m.record_id
                """, conn, params=params)
                filename = "ebus_maintenance_synthetic.csv"
            elif report_type == "charging":
                where_sql, params = build_where_clause(request.args, "c")
                df = pd.read_sql_query(f"""
                    SELECT c.session_id, c.date, c.bus_id, c.depot_id, c.charger_type,
                           c.session_window, c.start_soc_pct, c.end_soc_pct,
                           c.energy_delivered_kwh, c.duration_hours, c.energy_cost_inr,
                           c.is_synthetic
                    FROM charging_sessions c
                    WHERE {where_sql}
                    ORDER BY c.date DESC, c.session_id
                """, conn, params=params)
                filename = "ebus_charging_sessions_synthetic.csv"
            elif report_type == "mis":
                where_sql, params = build_where_clause(request.args, "o")
                df = pd.read_sql_query(f"""
                    SELECT o.date, d.depot_id, d.depot_name,
                           COUNT(DISTINCT o.bus_id) AS fleet_count,
                           SUM(CASE WHEN o.shed_out = 1 THEN 1 ELSE 0 END) AS shed_out_count,
                           COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 1), 0.0) AS availability_pct,
                           COALESCE(ROUND(SUM(o.scheduled_km), 1), 0.0) AS scheduled_km,
                           COALESCE(ROUND(SUM(o.actual_km), 1), 0.0) AS actual_km,
                           COALESCE(ROUND(SUM(o.energy_consumed_kwh), 1), 0.0) AS energy_kwh,
                           COALESCE(SUM(o.missed_trips), 0) AS missed_trips,
                           COALESCE(ROUND(AVG(CASE WHEN o.shed_out = 1 THEN o.on_time_pct END), 1), 0.0) AS on_time_pct
                    FROM daily_operations o
                    JOIN depots d ON o.depot_id = d.depot_id
                    WHERE {where_sql}
                    GROUP BY o.date, d.depot_id, d.depot_name
                    ORDER BY o.date DESC, d.depot_id
                """, conn, params=params)
                filename = "ebus_daily_mis_synthetic.csv"
            else:
                where_sql, params = build_where_clause(request.args, "o")
                df = pd.read_sql_query(f"""
                    SELECT
                        o.date, o.bus_id, o.depot_id, o.route_id, o.vehicle_status,
                        o.shed_out, o.scheduled_trips, o.completed_trips, o.missed_trips,
                        o.scheduled_km, o.actual_km, o.energy_consumed_kwh, o.kwh_per_km,
                        o.start_soc_pct, o.end_soc_pct, o.min_soc_pct,
                        o.downtime_hours, o.on_time_pct, o.is_synthetic
                    FROM daily_operations o
                    WHERE {where_sql}
                    ORDER BY o.date DESC, o.bus_id
                """, conn, params=params)
                filename = "ebus_fleet_operations_synthetic.csv"

            buf = io.StringIO()
            df.to_csv(buf, index=False)
            return Response(
                buf.getvalue(),
                mimetype="text/csv",
                headers={"Content-Disposition": f"attachment; filename={filename}"},
            )
        finally:
            conn.close()

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host="127.0.0.1", port=5050, debug=False)
