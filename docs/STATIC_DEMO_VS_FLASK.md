# Static GitHub Pages Demo vs. Full Flask Application

This repository ships two ways to explore the dashboard:

| Capability | Full Flask Application (`app.py`) | Static GitHub Pages Demo (`demo/`) |
|---|---|---|
| **Runtime Requirement** | Python 3.13 + Flask + SQLite | Static file hosting / any browser (`GitHub Pages`) |
| **Data Source** | Live SQLite queries (`data/fleet_operations.db`) | Pre-exported JSON snapshots (`demo/data/*.json`) via `db/export_static_json.py` |
| **Dashboard Views (8 Tabs)** | All 8 views supported | All 8 views preserved |
| **Filters (Date, Depot, Route, Bus)** | Parameterized SQL `WHERE` queries | Client-side JavaScript filtering with identical math |
| **KPI & Rounding Parity** | SQL `ROUND(..., 1/2/3)` | JavaScript `roundTo(..., 1/2/3)` verified against Flask API |
| **CSV Exports** | Streaming Flask CSV (`Operations`, `MIS`, `Maintenance`, `Charging`) | Client-side Blob CSV download for all 4 report types |
| **UI & Themes** | Responsive Grid + Chart.js + Light/Dark mode | Identical CSS/Chart.js UI + Light/Dark mode |
| **Best Use Case** | Local production-style analytics, SQL querying, live DB updates | Zero-cost public portfolio demo on GitHub Pages |
