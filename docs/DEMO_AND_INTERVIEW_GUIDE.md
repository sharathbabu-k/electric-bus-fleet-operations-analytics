# Two-Minute Project Demonstration & Interview Guide

> **Skill-Level & Honesty Rule**: Keep explanations clear, practical, and grounded in what you built and understand. Clearly separate your real-world Chennai MTC operational domain knowledge from the **100% synthetic simulation metrics** generated in this project.

---

## 1. Two-Minute Live Demonstration Script

- **0:00 – 0:25 | Context & Problem Statement**:
  - *"Inspired by my hands-on operational exposure to electric bus fleet operations, I built this analytics and MIS dashboard to solve three everyday depot challenges: tracking daily shed-out availability, monitoring battery State of Charge (SoC) and charging costs, and isolating route-level energy intensity (`kWh/km`) and component breakdowns. All data in this repository is 100% synthetic—100 buses over 90 days—generated reproducibly with Python and loaded into SQLite."*
- **0:25 – 0:55 | Executive Overview & Filters**:
  - Point to the 6 KPI cards (`90.02%` availability, `1,488,123` actual km vs `1,706,763` scheduled km, `1.3 kWh/km`, `11,694` missed trips, `8,794 hrs` downtime).
  - Filter by **Depot (`DEP-01`)** and **Route (`R-101`)** to show all KPIs and charts updating live from SQLite parameterized queries, then click **Reset**.
- **0:55 – 1:25 | Battery, Routes & Maintenance**:
  - Switch to **Battery & Charging** (`Avg Start SoC 94%`, `Avg End SoC 42.2%`, `827` `<20%` low-SoC events) and show **Overnight AC vs Opportunity DC Fast Charging**.
  - Switch to **Route Performance** and **Maintenance & Breakdowns** to highlight which corridors consume more `kWh/km` and which components drive downtime.
- **1:25 – 2:00 | Daily MIS, Alerts, Vehicle Drill-Down & Export**:
  - Open **Operational Alerts** (critical breakdowns, charging holds, low SoC `<20%`) and **Vehicle Performance** (30/90-day log for `EB-001`).
  - Toggle **Dark Mode** and click **Export CSV** (Operations / Daily MIS / Maintenance / Charging) to demonstrate practical MIS reporting.

---

## 2. Concise Interview Explanation (Operations / Data Analyst Framing)

### "Walk me through this project."
*"I built an end-to-end electric bus fleet MIS web application using Python, Pandas, SQLite, Flask, and Chart.js. First, I wrote a reproducible synthetic data generator (`data/generate_data.py`) simulating 100 buses across 5 depots and 12 routes for 90 days—9,000 daily operational rows, ~14,700 charging sessions, and ~730 maintenance records. I normalized those tables in SQLite (`sql/schema.sql`), built parameterized Flask REST endpoints (`app.py`) so every filter recalculates KPIs directly from the database, and built an 8-view responsive dashboard with light/dark mode and CSV exports. I also wrote automated `pytest` checks reconciling API KPIs against raw SQLite queries and validating edge cases like invalid dates and mismatched filters."*

### Key Talking Points You Can Defend Confidently
1. **Why SQLite + Flask instead of just static charts?**
   - Allows multi-dimensional filtering (Date × Depot × Route × Vehicle) with parameterized SQL queries and clean CSV report downloads.
2. **How you handled battery & charging realism during QA:**
   - During initial QA, I noticed simulated long routes dropped below 20% SoC on over half of all runs because mid-day opportunity charging wasn't credited to shift SoC, and `Charging Hold` buses had `0` shed-out yet non-zero km. I corrected both in the generator so `shed_out = 0` strictly has `0 km` and opportunity charging brings low-SoC alerts to a realistic ~10% exception rate.
3. **Simulated vs. Real Experience:**
   - *"My domain workflow—tracking shed-out ratios, missed trips, charging holds, and depot MIS—comes from operational familiarity with urban e-bus transit, while all numbers, vehicle IDs, and cost figures in this repo are strictly synthetic."*
