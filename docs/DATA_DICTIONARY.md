# Data Dictionary (100% Synthetic Dataset)

All tables are stored in `data/fleet_operations.db` (SQLite) and exported as CSVs in `data/`.

## 1. `depots` (5 rows)
| Column | Type | Description |
|--------|------|-------------|
| `depot_id` | TEXT (PK) | Unique depot identifier (`DEP-01` to `DEP-05`) |
| `depot_name` | TEXT | Synthetic depot name |
| `zone` | TEXT | Geographic zone (`North`, `South`, `Central`) |
| `chargers_ac` | INTEGER | Number of 60 kW AC depot chargers |
| `chargers_dc` | INTEGER | Number of 180 kW DC fast chargers |

## 2. `routes` (12 rows)
| Column | Type | Description |
|--------|------|-------------|
| `route_id` | TEXT (PK) | Route identifier (`R-101` to `R-112`) |
| `route_name` | TEXT | Origin - Destination |
| `corridor` | TEXT | Major arterial corridor |
| `distance_km` | REAL | One-way route distance in km |
| `avg_trips_day` | INTEGER | Scheduled trips per bus per day |
| `traffic_factor` | REAL | Congestion multiplier affecting energy intensity |

## 3. `buses` (100 rows)
| Column | Type | Description |
|--------|------|-------------|
| `bus_id` | TEXT (PK) | Vehicle ID (`EB-001` to `EB-100`) |
| `registration_no` | TEXT | Synthetic registration (`TN-01-SYN-1001+`) |
| `depot_id` | TEXT (FK) | Home depot |
| `assigned_route_id` | TEXT (FK) | Primary assigned route |
| `model` | TEXT | Synthetic bus model |
| `battery_capacity_kwh` | REAL | Nominal battery capacity (280–340 kWh) |
| `base_eff_kwh_km` | REAL | Baseline energy consumption (kWh/km) |

## 4. `daily_operations` (9,000 rows: 100 buses × 90 days)
| Column | Type | Description |
|--------|------|-------------|
| `date` | TEXT | Operation date (`YYYY-MM-DD`) |
| `bus_id` | TEXT (FK) | Vehicle ID |
| `vehicle_status` | TEXT | `In Service`, `Scheduled Maintenance`, `Breakdown`, `Charging Hold` |
| `shed_out` | INTEGER | `1` if bus rolled out for service, `0` otherwise |
| `scheduled_trips` / `completed_trips` / `missed_trips` | INTEGER | Trip execution metrics |
| `scheduled_km` / `actual_km` | REAL | Planned vs. operated kilometres |
| `energy_consumed_kwh` / `kwh_per_km` | REAL | Traction energy and efficiency |
| `start_soc_pct` / `end_soc_pct` / `min_soc_pct` | REAL | Battery State of Charge (%) |
| `downtime_hours` | REAL | Operational downtime in hours |
| `on_time_pct` | REAL | Schedule adherence (%) |

## 5. `charging_sessions` & `maintenance_records`
- `charging_sessions` (8,455 rows): `session_id`, `date`, `bus_id`, `depot_id`, `charger_type`, `session_window`, `start_soc_pct`, `end_soc_pct`, `energy_delivered_kwh`, `duration_hours`, `energy_cost_inr`.
- `maintenance_records` (784 rows): `record_id`, `date`, `bus_id`, `depot_id`, `maintenance_type`, `component`, `severity`, `downtime_hours`, `repair_cost_inr`, `resolved_same_day`.
