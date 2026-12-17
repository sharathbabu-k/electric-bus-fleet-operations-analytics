# Independent Quality Assurance Report (Phase 3A)

**Project**: Electric Bus Fleet Operations Analytics (`project1-electric-bus-fleet-operations`)  
**Audit Date**: 2026-12-16  
**Environment**: Windows 11, Python 3.13.14 (`.venv`), SQLite 3, Flask 3.1.3, Pandas 3.1.2, Pytest 9.2.0  

---

## 1. Executive Summary

An independent end-to-end QA audit was conducted across data realism, SQLite-to-API KPI reconciliation, all 8 dashboard views, single/combined filter behavior, CSV exports, edge cases, security/exclusions, responsive layouts, Light/Dark themes, and README reproducibility.

- **Automated Test Suite**: **8/8 tests passed** (`pytest tests/test_fleet_analytics.py -v`) after final fixes.
- **Browser QA (`http://127.0.0.1:5050`)**: **0 console errors**, **0 unexpected network failures**, all 8 views + Light/Dark modes verified, Desktop (`1440×900`), Tablet (`768×1024`), and Mobile (`375×812`) layouts passed with **0 horizontal overflow**.
- **Defects Identified & Resolved**: 6 verified defects (2 data realism/consistency defects, 2 backend API filter/validation defects, 2 UI/UX responsive/theming defects) were fixed without unnecessary rewrites.

---

## 2. Audit Checklist & Verified Results

| # | Audit Area | Status | Evidence / Result |
|---|------------|--------|-------------------|
| 1 | All 8 dashboard views | ✅ Pass | All 8 tabs rendered KPIs, charts, and tables with 0 console errors; 9 screenshots saved in `screenshots/`. |
| 2 | Individual & combined filters | ✅ Pass | Verified `start_date`, `end_date`, `depot_id`, `route_id`, `bus_id`, combined `DEP-01 + R-101`, and `Reset` restoring 100 buses. |
| 3 | KPI reconciliation vs SQLite | ✅ Pass | Automated test verified exact equality between `/api/overview` and SQLite aggregates (`100` buses, `90.02%` availability, `1,488,123.0` actual km, `1,933,897.7` kWh, `1.3` kWh/km, `11,694` missed trips, `8,794.0` downtime hrs). |
| 4 | Charging, downtime, availability & utilisation | ✅ Pass | Verified `/api/availability` (`DEP-02` availability & km utilisation match SQLite) and energy balance (`1,933,897.7` kWh consumed vs `2,030,679.5` kWh delivered = ~95.2% efficiency). |
| 5 | CSV exports vs filters | ✅ Pass | Verified `/api/export/csv` for all 4 report types (`operations`, `mis`, `maintenance`, `charging`); `DEP-01` × 5 days returned exact 100 rows. |
| 6 | Empty results, invalid inputs & edge cases | ✅ Pass | `DEP-01 + EB-002` returns 0 buses cleanly with info banner; inverted/malformed dates return HTTP 400 + error banner; `EB-999` returns HTTP 404; invalid export type returns HTTP 400. |
| 7 | Desktop, tablet & mobile layouts | ✅ Pass | `1440×900`, `768×1024`, and `375×812` checked in browser with 0 overflowing elements (`scrollWidth <= innerWidth`). |
| 8 | Light & Dark mode | ✅ Pass | Both themes render cleanly; Chart.js axes, ticks, gridlines, and legends adapt dynamically on toggle. |
| 9 | Console errors & API failures | ✅ Pass | 0 console errors and 0 unintended failed API calls during full walkthrough. |
| 10 | Data consistency & synthetic realism | ✅ Pass | `shed_out=0` strictly has `0 km` and `0` completed trips; `scheduled = completed + missed`; `827/8,102` (~10.2%) low-SoC exceptions; `is_synthetic=1` across all rows. |
| 11 | Security, dependencies & `.gitignore` | ✅ Pass | 100% parameterized SQL (`?` placeholders), HTML escaping (`escapeHtml`) in JS, no secrets/credentials, `.gitignore` excludes `.venv/`, `.env`, `*.key`, `__pycache__/`, `.pytest_cache/`. |
| 12 | README reproducibility | ✅ Pass | Verified `generate_data.py` → `build_db.py` → `pytest` → `app.py` sequence works cleanly. |
| 13 | Automated test coverage | ✅ Pass | Expanded from 7 basic tests to 8 comprehensive QA tests covering DB invariants, KPI reconciliation, combined filters, date-filtered vehicle history, 4 CSV types, and SQLi/edge cases. |
| 14 | Screenshots in repository | ✅ Pass | 9 screenshots captured (`01_executive_overview.png` through `09_executive_overview_dark.png`) in `screenshots/`. |
| 15 | 2-minute demo & interview guide | ✅ Pass | Added `docs/DEMO_AND_INTERVIEW_GUIDE.md` tailored to practical skill level. |

---

## 3. Defects Found & Corrections Made

1. **`Charging Hold` status KPI contradiction (`data/generate_data.py`)**:
   - *Defect*: Previously `Charging Hold` had `shed_out = False` while still logging `72.60–154.57 km`, causing `availability_pct`, `km_utilisation_pct`, and `on_time_pct` to disagree.
   - *Fix*: Modeled `Charging Hold` as depot-held (`shed_out = False`, `actual_km = 0.0`, `completed_trips = 0`), ensuring `shed_out = 0` strictly means `0 km` operated.
2. **Unrealistic Low-SoC rate (`58.6%` of trips `<20%` SoC) (`data/generate_data.py`)**:
   - *Defect*: Long routes consumed ~250–320 kWh/day without crediting mid-day DC opportunity charging to shift SoC, producing 4,707 low-SoC events out of 8,033 runs.
   - *Fix*: Added mid-day DC opportunity charging top-ups (+24–36% SoC) on 90% of high-demand shifts, resulting in realistic `42.24%` avg end SoC and `827` (`10.2%`) low-SoC exception events.
3. **`route_id` filter silently ignored on `/api/battery` & `/api/maintenance` (`app.py`)**:
   - *Defect*: `build_where_clause()` skipped `route_id` when `table_alias != "o"`.
   - *Fix*: Added `EXISTS (SELECT 1 FROM buses b WHERE b.bus_id = {table_alias}.bus_id AND b.assigned_route_id = ?)` so route filters accurately scope charging and maintenance data.
4. **Vehicle endpoint ignored date filters & missing validation (`app.py`, `dashboard.js`)**:
   - *Defect*: `/api/vehicle/<bus_id>` ignored `start_date`/`end_date` and capped history at 30 rows; invalid date ranges (`start_date > end_date`) were not validated.
   - *Fix*: Added `validate_date_params()` returning HTTP 400 on malformed/inverted dates, added date filtering up to 90 days on `/api/vehicle/<bus_id>`, added `COALESCE` null guards for empty queries, and added a `#statusBanner` + dedicated Vehicle tab selector in UI.
5. **Dark Mode Chart.js contrast & mobile overflow (`static/css/style.css`, `static/js/dashboard.js`)**:
   - *Defect*: Chart.js ticks/gridlines stayed dark in Dark Mode; `minmax(380px, 1fr)` risked overflow on 375px screens; KPI 6-card grid rendered 5+1 on 1440px.
   - *Fix*: Added `applyChartTheme()` + chart re-render on theme toggle, fixed responsive CSS (`minmax(min(100%, 320px), 1fr)` and compact mobile nav grid), balanced `#overview-kpis` as 3×2 on desktop, and escaped table/KPI strings via `escapeHtml()`.
6. **CSV Export scope (`app.py`, `templates/index.html`)**:
   - *Defect*: CSV export only supported `daily_operations`.
   - *Fix*: Added optional `type` selector (`operations`, `mis`, `maintenance`, `charging`) with allowlist validation.

---

## 4. Remaining Limitations

1. **Simulated Data Only**: All 100 buses, depot names, routes, energy rates, and repair costs are synthetic; results demonstrate analytical methodology rather than live MTC telemetry.
2. **Development WSGI Server**: `app.py` runs Flask's built-in server locally; production hosting should use `gunicorn` or `waitress` (documented in `docs/DEPLOYMENT.md`).
3. **Static Chart.js CDN**: Frontend loads Chart.js 4.4.3 from `cdn.jsdelivr.net`; an offline deployment would require bundling `chart.umd.min.js` inside `static/js/`.
4. **Filter Dropdown Independence**: Top filter dropdowns (`Depot`, `Route`, `Vehicle`) list all options rather than dynamically hiding non-matching vehicles, though mismatched selections now display a clear empty-state banner instead of errors.
