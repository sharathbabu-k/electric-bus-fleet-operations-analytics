<p align="center">
  <img src="assets/banner.svg" alt="Electric Bus Fleet Operations Analytics Banner" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Python-3.13-3776AB?logo=python&logoColor=white" alt="Python 3.13" />
  <img src="https://img.shields.io/badge/Pandas-3.1-150458?logo=pandas&logoColor=white" alt="Pandas" />
  <img src="https://img.shields.io/badge/SQLite-3-003B57?logo=sqlite&logoColor=white" alt="SQLite" />
  <img src="https://img.shields.io/badge/Flask-3.1-000000?logo=flask&logoColor=white" alt="Flask" />
  <img src="https://img.shields.io/badge/Chart.js-4.4-FF6384?logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/Pytest-Verified-0A9EDC?logo=pytest&logoColor=white" alt="Pytest" />
  <img src="https://img.shields.io/badge/Data-100%25%20Synthetic-D97706" alt="100% Synthetic Data" />
  <img src="https://img.shields.io/badge/License-MIT-16A34A" alt="MIT License" />
</p>

> **Portfolio & Synthetic Data Notice**: This is a personal portfolio project inspired by my operational experience with urban electric bus fleets, developed using **100% synthetic data** ([`data/generate_data.py`](data/generate_data.py)) and **AI-assisted development**. All metrics, depot names, routes, and costs are simulated for demonstration—not actual employer data or achievements.

---

## Project Overview & Business Problem

Urban public transit operators adopting electric bus fleets face interconnected operational challenges across depot dispatch, charging infrastructure, and corridor energy efficiency:

1. **Shed-Out & Fleet Availability**: Tracking which buses successfully roll out daily versus those held for scheduled preventive maintenance, breakdowns, or charger delays.
2. **Range & Charging Cost Optimization**: Preventing mid-route low State of Charge (`<20%` SoC) alerts while balancing overnight off-peak AC depot charging against higher-tariff daytime DC fast charging.
3. **Route Energy Intensity & Reliability**: Isolating high-`kWh/km` congested corridors, missed trips, and recurring component failures driving operational downtime.

This repository delivers both a **full-stack Python/SQLite/Flask MIS application** and a **zero-backend static browser demonstration** (`demo/`) ready for free GitHub Pages hosting.

> **Live Interactive Demo (GitHub Pages)**: **[Launch Static Dashboard](https://sharathbabu-k.github.io/electric-bus-fleet-operations-analytics/)** — runs directly in your browser from pre-exported synthetic JSON snapshots with zero backend setup.

---

## Dashboard Screenshots

| Executive Overview (Light Mode) | Executive Overview (Dark Mode) |
|---|---|
| ![Executive Overview Light](screenshots/01_executive_overview.png) | ![Executive Overview Dark](screenshots/09_executive_overview_dark.png) |

| Availability & Utilisation | Battery & Charging Analytics |
|---|---|
| ![Availability and Utilisation](screenshots/02_availability_utilisation.png) | ![Battery and Charging](screenshots/03_battery_charging.png) |

All 8 dashboard views (plus dark mode and static demo previews) are stored in [`screenshots/`](screenshots/).

---

## Key Features

- **8 Interactive Operational Views**:
  1. **Executive Operations Overview**: Fleet availability, actual vs. scheduled km, energy intensity, missed trips, on-time %, and downtime hours.
  2. **Fleet Availability & Utilisation**: Depot-level shed-out %, km utilisation %, and daily fleet status mix.
  3. **Battery & Charging Analytics**: Start/End/Min SoC tracking, `<20%` low-SoC event counts, and AC Depot vs. DC Fast charging breakdown.
  4. **Route Performance**: Corridor-level trip completion, energy intensity (`kWh/km`), and on-time adherence.
  5. **Maintenance & Breakdown Analysis**: Component failure counts, severity mix, downtime hours, and repair costs.
  6. **Daily MIS Reporting**: Depot-level daily operational summary table.
  7. **Operational Alerts**: Exception table for critical breakdowns, depot charging holds, `<20%` SoC, `>=4h` downtime, and missed-trip spikes.
  8. **Individual Vehicle Performance**: Bus-level KPI summary and filtered daily operational log.
- **Global Filters & Exports**: Date range (`From`/`To`), `Depot`, `Route`, `Vehicle`, `Reset`, Light/Dark mode toggle, and CSV report downloads (`Operations Log`, `Daily MIS`, `Maintenance`, `Charging Sessions`).
- **Dual Deployment Modes**: Run the full Flask + SQLite backend locally, or open the static client-side demo (`demo/`) on GitHub Pages with identical KPI math.

---

## System Architecture

```mermaid
flowchart LR
    A["data/generate_data.py<br/>(100 Buses x 90 Days, Seed=42)"] --> B["data/*.csv<br/>(6 Synthetic CSVs)"]
    B --> C["db/build_db.py + sql/schema.sql<br/>(SQLite fleet_operations.db)"]
    C --> D["app.py<br/>(Flask Parameterized SQL API)"]
    D --> E["templates/ + static/<br/>(8-Tab Interactive Dashboard)"]
    C --> F["db/export_static_json.py<br/>(Compact JSON Snapshots)"]
    F --> G["demo/<br/>(GitHub Pages Client-Side Demo)"]
```

---

## Dataset Summary (100% Synthetic)

| Table / File | Rows | Description |
|---|---:|---|
| `depots` | 5 | Synthetic urban depots (`DEP-01` to `DEP-05`) with AC/DC charger counts |
| `routes` | 12 | Urban/suburban transit corridors (`R-101` to `R-112`) with traffic factors |
| `buses` | 100 | Electric bus master (`EB-001` to `EB-100`, 280–340 kWh battery packs) |
| `daily_operations` | 9,000 | 90 days × 100 buses: status, trips, km, energy, SoC, downtime, on-time % |
| `charging_sessions` | 14,737 | Overnight AC/DC depot charges and mid-day opportunity DC fast charges |
| `maintenance_records` | 731 | Breakdown and scheduled maintenance logs by component, severity, and cost |

See [`docs/DATA_DICTIONARY.md`](docs/DATA_DICTIONARY.md) for column-level specifications.

---

## KPI Definitions

| KPI | Formula | Scope |
|---|---|---|
| **Fleet Availability (%)** | `(Count of shed_out = 1 / Total bus-days) × 100` | All filtered bus-days |
| **KM Utilisation (%)** | `(Sum of actual_km / Sum of scheduled_km) × 100` | All filtered bus-days |
| **Energy Intensity (kWh/km)** | `Sum of energy_consumed_kwh / Sum of actual_km` | Filtered bus-days with `actual_km > 0` |
| **On-Time Performance (%)** | `Average of on_time_pct` | Active shed-out runs (`shed_out = 1`) |
| **Low SoC Events** | `Count where min_soc_pct < 20.0` | Active shed-out runs (`shed_out = 1`) |

---

## Installation & Execution

### Option A: Full Flask + SQLite Application

```bash
# 1. Navigate to the project directory
cd project1-electric-bus-fleet-operations

# 2. Create and activate a Python virtual environment
python -m venv .venv
.venv\Scripts\activate        # Windows PowerShell
# source .venv/bin/activate   # macOS / Linux

# 3. Install dependencies
pip install -r requirements.txt

# 4. Generate synthetic dataset, build SQLite DB, and refresh static JSON
python data/generate_data.py
python db/build_db.py
python db/export_static_json.py

# 5. Run automated tests
pytest tests/ -v

# 6. Launch the Flask dashboard
python app.py
```

Open `http://127.0.0.1:5050` in your browser.

### Option B: Local Static Demo Preview (GitHub Pages Equivalent)

```bash
python -m http.server 8080 -d demo
```

Open `http://127.0.0.1:8080` in your browser. See [`docs/STATIC_DEMO_VS_FLASK.md`](docs/STATIC_DEMO_VS_FLASK.md) for a detailed comparison between the static demo and the Flask app.

---

## Automated Test Results

Executed locally with `pytest tests/test_fleet_analytics.py -v`:

- **Database Integrity & Consistency**: Verifies row counts (`5` depots, `12` routes, `100` buses, `9,000` daily operations), `is_synthetic = 1` flags, zero negative energy, `shed_out = 0` having `0 km`, and trip arithmetic (`scheduled = completed + missed`).
- **SQLite-to-API Reconciliation**: Confirms `/api/overview` and `/api/availability` match raw SQLite aggregate queries.
- **Filters, Vehicle Drill-Down & CSV Exports**: Validates individual/combined filters (including `route_id` on charging & maintenance), date-filtered vehicle history, and all 4 CSV export types.
- **Security & Edge Cases**: Verifies empty filter combinations, HTTP 400 on malformed/inverted dates, HTTP 404 on unknown buses, and SQL injection resilience.
- **Static JSON Parity**: Confirms `demo/data/*.json` aggregates match Flask API KPIs.

---

## Limitations & Future Improvements

- **Synthetic Data Scope**: Metrics represent simulated urban operations rather than live telematics or OEM CAN-bus feeds.
- **Development Server**: `app.py` uses Flask's built-in development server locally; production hosting should use `gunicorn` or `waitress` (see [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)).
- **Offline Chart.js**: Chart.js 4.4.3 is loaded via jsDelivr CDN; bundling it locally in `static/` and `demo/js/` would support completely air-gapped environments.
- **Future Enhancements**: Predictive component failure scoring, charger bay queue scheduling, and GTFS real-time feed ingestion.

---

## Additional Documentation

- [`QA_REPORT.md`](QA_REPORT.md) — Independent Phase 3A QA audit, defect log, and verification evidence
- [`PUBLICATION_CHECKLIST.md`](PUBLICATION_CHECKLIST.md) — Pre-publication security, hygiene, and demo verification checklist
- [`docs/CASE_STUDY.md`](docs/CASE_STUDY.md) — Business case study separating simulated findings from real-world experience
- [`docs/DEMO_AND_INTERVIEW_GUIDE.md`](docs/DEMO_AND_INTERVIEW_GUIDE.md) — 2-minute live walkthrough and interview Q&A framing
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Zero-cost hosting options
