-- Electric Bus Fleet Operations Analytics - SQLite Schema (Synthetic Dataset)

PRAGMA foreign_keys = ON;

DROP TABLE IF EXISTS maintenance_records;
DROP TABLE IF EXISTS charging_sessions;
DROP TABLE IF EXISTS daily_operations;
DROP TABLE IF EXISTS buses;
DROP TABLE IF EXISTS routes;
DROP TABLE IF EXISTS depots;

CREATE TABLE depots (
    depot_id TEXT PRIMARY KEY,
    depot_name TEXT NOT NULL,
    zone TEXT NOT NULL,
    chargers_ac INTEGER NOT NULL,
    chargers_dc INTEGER NOT NULL
);

CREATE TABLE routes (
    route_id TEXT PRIMARY KEY,
    route_name TEXT NOT NULL,
    corridor TEXT NOT NULL,
    distance_km REAL NOT NULL,
    avg_trips_day INTEGER NOT NULL,
    traffic_factor REAL NOT NULL
);

CREATE TABLE buses (
    bus_id TEXT PRIMARY KEY,
    registration_no TEXT NOT NULL UNIQUE,
    depot_id TEXT NOT NULL REFERENCES depots(depot_id),
    assigned_route_id TEXT NOT NULL REFERENCES routes(route_id),
    model TEXT NOT NULL,
    battery_capacity_kwh REAL NOT NULL,
    base_eff_kwh_km REAL NOT NULL,
    commission_date TEXT NOT NULL,
    is_synthetic INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE daily_operations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    bus_id TEXT NOT NULL REFERENCES buses(bus_id),
    depot_id TEXT NOT NULL REFERENCES depots(depot_id),
    route_id TEXT NOT NULL REFERENCES routes(route_id),
    vehicle_status TEXT NOT NULL,
    shed_out INTEGER NOT NULL,
    scheduled_trips INTEGER NOT NULL,
    completed_trips INTEGER NOT NULL,
    missed_trips INTEGER NOT NULL,
    scheduled_km REAL NOT NULL,
    actual_km REAL NOT NULL,
    energy_consumed_kwh REAL NOT NULL,
    kwh_per_km REAL NOT NULL,
    start_soc_pct REAL NOT NULL,
    end_soc_pct REAL NOT NULL,
    min_soc_pct REAL NOT NULL,
    downtime_hours REAL NOT NULL,
    on_time_pct REAL NOT NULL,
    is_synthetic INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE charging_sessions (
    session_id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    bus_id TEXT NOT NULL REFERENCES buses(bus_id),
    depot_id TEXT NOT NULL REFERENCES depots(depot_id),
    charger_type TEXT NOT NULL,
    session_window TEXT NOT NULL,
    start_soc_pct REAL NOT NULL,
    end_soc_pct REAL NOT NULL,
    energy_delivered_kwh REAL NOT NULL,
    duration_hours REAL NOT NULL,
    energy_cost_inr REAL NOT NULL,
    is_synthetic INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE maintenance_records (
    record_id TEXT PRIMARY KEY,
    date TEXT NOT NULL,
    bus_id TEXT NOT NULL REFERENCES buses(bus_id),
    depot_id TEXT NOT NULL REFERENCES depots(depot_id),
    maintenance_type TEXT NOT NULL,
    component TEXT NOT NULL,
    severity TEXT NOT NULL,
    downtime_hours REAL NOT NULL,
    repair_cost_inr REAL NOT NULL,
    resolved_same_day INTEGER NOT NULL,
    is_synthetic INTEGER NOT NULL DEFAULT 1
);

CREATE INDEX idx_daily_ops_date ON daily_operations(date);
CREATE INDEX idx_daily_ops_depot ON daily_operations(depot_id);
CREATE INDEX idx_daily_ops_route ON daily_operations(route_id);
CREATE INDEX idx_daily_ops_bus ON daily_operations(bus_id);
CREATE INDEX idx_charging_date ON charging_sessions(date);
CREATE INDEX idx_maint_date ON maintenance_records(date);
