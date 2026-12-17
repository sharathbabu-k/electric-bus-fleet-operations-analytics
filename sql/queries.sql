-- Analytical SQL Queries for Electric Bus Fleet Operations (Synthetic Data)

-- 1. Executive Fleet Summary KPIs
SELECT
    COUNT(DISTINCT bus_id) AS total_buses,
    ROUND(AVG(CASE WHEN shed_out = 1 THEN 100.0 ELSE 0.0 END), 2) AS fleet_availability_pct,
    ROUND(SUM(actual_km), 1) AS total_actual_km,
    ROUND(SUM(scheduled_km), 1) AS total_scheduled_km,
    ROUND(SUM(energy_consumed_kwh), 1) AS total_energy_kwh,
    ROUND(SUM(energy_consumed_kwh) / NULLIF(SUM(actual_km), 0), 3) AS avg_kwh_per_km,
    SUM(missed_trips) AS total_missed_trips,
    ROUND(AVG(CASE WHEN shed_out = 1 THEN on_time_pct END), 1) AS avg_on_time_pct
FROM daily_operations;

-- 2. Depot-wise Availability and Utilisation
SELECT
    d.depot_id,
    d.depot_name,
    COUNT(DISTINCT o.bus_id) AS fleet_size,
    ROUND(AVG(CASE WHEN o.shed_out = 1 THEN 100.0 ELSE 0.0 END), 2) AS availability_pct,
    ROUND(SUM(o.actual_km), 1) AS actual_km,
    ROUND(SUM(o.scheduled_km), 1) AS scheduled_km,
    ROUND(SUM(o.energy_consumed_kwh) / NULLIF(SUM(o.actual_km), 0), 3) AS kwh_per_km,
    SUM(o.missed_trips) AS missed_trips
FROM daily_operations o
JOIN depots d ON o.depot_id = d.depot_id
GROUP BY d.depot_id, d.depot_name
ORDER BY availability_pct DESC;

-- 3. Route Performance & Energy Intensity
SELECT
    r.route_id,
    r.route_name,
    r.corridor,
    SUM(o.scheduled_trips) AS scheduled_trips,
    SUM(o.completed_trips) AS completed_trips,
    SUM(o.missed_trips) AS missed_trips,
    ROUND(SUM(o.actual_km), 1) AS actual_km,
    ROUND(SUM(o.energy_consumed_kwh) / NULLIF(SUM(o.actual_km), 0), 3) AS kwh_per_km,
    ROUND(AVG(CASE WHEN o.shed_out = 1 THEN o.on_time_pct END), 1) AS on_time_pct
FROM daily_operations o
JOIN routes r ON o.route_id = r.route_id
GROUP BY r.route_id, r.route_name, r.corridor
ORDER BY actual_km DESC;

-- 4. Charging Sessions by Charger Type & Window
SELECT
    charger_type,
    session_window,
    COUNT(*) AS session_count,
    ROUND(SUM(energy_delivered_kwh), 1) AS total_kwh_delivered,
    ROUND(AVG(duration_hours), 2) AS avg_duration_hours,
    ROUND(SUM(energy_cost_inr), 2) AS total_energy_cost_inr
FROM charging_sessions
GROUP BY charger_type, session_window;

-- 5. Maintenance & Breakdown Analysis by Component
SELECT
    component,
    maintenance_type,
    COUNT(*) AS incident_count,
    ROUND(SUM(downtime_hours), 1) AS total_downtime_hours,
    ROUND(SUM(repair_cost_inr), 2) AS total_repair_cost_inr
FROM maintenance_records
GROUP BY component, maintenance_type
ORDER BY incident_count DESC;
