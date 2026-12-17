# System Architecture

## Overview

The application follows a lightweight, three-tier local analytics architecture:

1. **Data Generation Layer (`data/generate_data.py`)**:
   - Uses `numpy` and `pandas` with a fixed random seed (`SEED = 42`) to generate reproducible 90-day synthetic operations for 100 electric buses.
2. **Storage & Analytical Layer (`sql/schema.sql`, `db/build_db.py`, `sql/queries.sql`)**:
   - Normalized SQLite database (`data/fleet_operations.db`) with indexed foreign keys on `date`, `depot_id`, `route_id`, and `bus_id`.
3. **Application & Presentation Layer (`app.py`, `templates/index.html`, `static/`)**:
   - Flask REST API serving parameterized SQLite aggregations and CSV exports.
   - Vanilla JS + Chart.js frontend with responsive CSS Grid, Light/Dark mode, and 8 interactive operational views.
