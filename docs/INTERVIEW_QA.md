# Interview Questions & Answers

1. **How do you calculate energy intensity (`kWh/km`) and why does it matter?**
   - `kWh/km = Total Energy Consumed (kWh) / Total Actual Kilometres`. It normalizes energy usage across routes of different lengths, helping identify traffic-heavy corridors, HVAC load spikes, or driver efficiency gaps.

2. **How do you distinguish fleet availability from kilometre utilisation?**
   - **Availability (%)** measures the percentage of buses that successfully shed out for service (`shed_out = 1`). **Kilometre Utilisation (%)** measures `Actual KM / Scheduled KM`, capturing partial-day breakdowns or charging holds.

3. **How would you handle a SQLite bottleneck if this scaled to 5,000 buses?**
   - Partition or migrate to PostgreSQL/TimescaleDB, pre-aggregate daily depot rollups into materialized views, and add composite indexes on `(date, depot_id)`.

4. **Why use parameterized SQL queries in Flask?**
   - Prevents SQL injection when filtering by `start_date`, `end_date`, `depot_id`, `route_id`, and `bus_id` at the API boundary.
