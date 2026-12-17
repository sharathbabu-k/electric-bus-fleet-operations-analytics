# Business Case Study: Urban Electric Bus Fleet Operations Analytics

> **Distinction Notice**: This case study is inspired by real-world urban electric bus operations, but all numbers, findings, and metrics below are **simulated results from the 100-bus / 90-day synthetic dataset** created for this portfolio project.

## 1. Problem Statement
Urban transit operators transitioning to electric buses face three core operational challenges:
1. **Shed-Out & Availability**: Maximizing daily fleet availability while balancing preventive maintenance and unscheduled breakdowns.
2. **Range & Charging Management**: Preventing mid-route low-SoC (<20%) events and minimizing expensive daytime DC fast-charging holds.
3. **Route-Level Energy Intensity**: Identifying high-consumption corridors (`kWh/km`) driven by traffic congestion and route length.

## 2. Simulated Analytical Findings (Synthetic Dataset)
- **Fleet Availability**: Across 9,000 bus-days, simulated fleet availability averages ~89.5%, with `Scheduled Maintenance` (~5%) and `Breakdown` (~3.5%) accounting for the majority of non-shed-out days.
- **Energy Intensity**: High-congestion corridors (e.g., `R-104` Vyasarpadi–Guindy) exhibit ~15–20% higher `kWh/km` than suburban corridors, directly impacting end-of-shift SoC.
- **Charging Mix**: Shifting opportunity DC fast-charging sessions to overnight AC depot charging reduces per-kWh energy cost from ₹9.20/kWh to ₹6.80/kWh in the simulation.

## 3. Operational Recommendations
1. **Prioritize Preventive Thermal & Inverter Checks**: Target the top breakdown components to reduce unscheduled downtime.
2. **Dynamic Route-to-Bus Allocation**: Assign higher-capacity (340 kWh) buses to high-`kWh/km` corridors to eliminate low-SoC alerts.
3. **Daily MIS Exception Workflow**: Use the Operational Alerts tab to flag buses with `<20%` SoC or `>=4h` downtime for immediate depot supervisor review.
