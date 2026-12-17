"""
Synthetic Electric Bus Fleet Operations Dataset Generator.

Generates 90 days of realistic operational, charging, and maintenance records
for 100 electric buses across 5 depots and 12 routes.
All data is 100% synthetic and clearly labeled as such.
"""

from __future__ import annotations

import os
from datetime import datetime, timedelta
import numpy as np
import pandas as pd

SEED = 42
NUM_BUSES = 100
NUM_DAYS = 90
END_DATE = datetime(2026, 12, 16)
START_DATE = END_DATE - timedelta(days=NUM_DAYS - 1)

DEPOTS = [
    {"depot_id": "DEP-01", "depot_name": "Perambur Depot (Synthetic)", "zone": "North", "chargers_ac": 12, "chargers_dc": 4},
    {"depot_id": "DEP-02", "depot_name": "Vyasarpadi Depot (Synthetic)", "zone": "North", "chargers_ac": 10, "chargers_dc": 4},
    {"depot_id": "DEP-03", "depot_name": "Adyar Depot (Synthetic)", "zone": "South", "chargers_ac": 12, "chargers_dc": 5},
    {"depot_id": "DEP-04", "depot_name": "Tambaram Depot (Synthetic)", "zone": "South", "chargers_ac": 14, "chargers_dc": 5},
    {"depot_id": "DEP-05", "depot_name": "Chromepet Depot (Synthetic)", "zone": "Central", "chargers_ac": 10, "chargers_dc": 4},
]

ROUTES = [
    {"route_id": "R-101", "route_name": "Broadway - Tambaram", "corridor": "GST Road", "distance_km": 28.5, "avg_trips_day": 8, "traffic_factor": 1.18},
    {"route_id": "R-102", "route_name": "Central - Adyar", "corridor": "OMR/ECR", "distance_km": 16.0, "avg_trips_day": 12, "traffic_factor": 1.12},
    {"route_id": "R-103", "route_name": "Perambur - Anna Nagar", "corridor": "Inner Ring", "distance_km": 12.5, "avg_trips_day": 14, "traffic_factor": 1.08},
    {"route_id": "R-104", "route_name": "Vyasarpadi - Guindy", "corridor": "Central-South", "distance_km": 21.0, "avg_trips_day": 10, "traffic_factor": 1.22},
    {"route_id": "R-105", "route_name": "Chromepet - T. Nagar", "corridor": "Mount Road", "distance_km": 19.5, "avg_trips_day": 10, "traffic_factor": 1.15},
    {"route_id": "R-106", "route_name": "Tambaram - Velachery", "corridor": "Velachery Main", "distance_km": 15.0, "avg_trips_day": 12, "traffic_factor": 1.10},
    {"route_id": "R-107", "route_name": "Adyar - Sholinganallur", "corridor": "OMR IT Corridor", "distance_km": 18.0, "avg_trips_day": 11, "traffic_factor": 1.06},
    {"route_id": "R-108", "route_name": "Perambur - Koyambedu", "corridor": "North-West", "distance_km": 14.5, "avg_trips_day": 12, "traffic_factor": 1.14},
    {"route_id": "R-109", "route_name": "Guindy - Poonamallee", "corridor": "West Trunk", "distance_km": 22.0, "avg_trips_day": 9, "traffic_factor": 1.16},
    {"route_id": "R-110", "route_name": "T. Nagar - Thiruvanmiyur", "corridor": "South Urban", "distance_km": 11.5, "avg_trips_day": 14, "traffic_factor": 1.09},
    {"route_id": "R-111", "route_name": "Central - Ennore", "corridor": "North Coastal", "distance_km": 24.0, "avg_trips_day": 8, "traffic_factor": 1.13},
    {"route_id": "R-112", "route_name": "Tambaram - Kelambakkam", "corridor": "Suburban", "distance_km": 26.5, "avg_trips_day": 8, "traffic_factor": 1.05},
]

BUS_MODELS = [
    {"model": "Switch EiV 12 (Synthetic)", "battery_kwh": 320.0, "base_eff_kwh_km": 1.15},
    {"model": "PMI Urban 12m (Synthetic)", "battery_kwh": 280.0, "base_eff_kwh_km": 1.10},
    {"model": "Olectra K9 (Synthetic)", "battery_kwh": 340.0, "base_eff_kwh_km": 1.22},
]

COMPONENTS = [
    "HV Battery Thermal System",
    "Traction Inverter",
    "DC-DC Converter",
    "Air Compressor / Brakes",
    "Door Actuation System",
    "HVAC / Saloon AC",
    "Charging Gun / CCS2 Port",
    "Suspension & Steering",
]


def generate_fleet_data(output_dir: str) -> dict[str, pd.DataFrame]:
    """Generate synthetic fleet, operations, charging, and maintenance datasets."""
    rng = np.random.default_rng(SEED)
    os.makedirs(output_dir, exist_ok=True)

    depots_df = pd.DataFrame(DEPOTS)
    routes_df = pd.DataFrame(ROUTES)

    # 1. Generate 100 buses
    buses = []
    for i in range(1, NUM_BUSES + 1):
        depot = DEPOTS[(i - 1) % len(DEPOTS)]
        model_info = BUS_MODELS[i % len(BUS_MODELS)]
        route = ROUTES[(i - 1) % len(ROUTES)]
        buses.append({
            "bus_id": f"EB-{i:03d}",
            "registration_no": f"TN-01-SYN-{1000 + i}",
            "depot_id": depot["depot_id"],
            "assigned_route_id": route["route_id"],
            "model": model_info["model"],
            "battery_capacity_kwh": model_info["battery_kwh"],
            "base_eff_kwh_km": model_info["base_eff_kwh_km"],
            "commission_date": (datetime(2024, 1, 1) + timedelta(days=int(rng.integers(0, 365)))).strftime("%Y-%m-%d"),
            "is_synthetic": True,
        })
    buses_df = pd.DataFrame(buses)

    # 2. Generate 90 days of daily operations, charging sessions, and maintenance records
    daily_ops = []
    charging_sessions = []
    maintenance_records = []
    charge_counter = 1
    maint_counter = 1

    dates = [START_DATE + timedelta(days=d) for d in range(NUM_DAYS)]
    route_map = {r["route_id"]: r for r in ROUTES}

    for dt in dates:
        date_str = dt.strftime("%Y-%m-%d")
        is_weekend = dt.weekday() >= 5
        # Slight seasonal/weather factor
        ambient_factor = 1.0 + 0.05 * np.sin(2 * np.pi * dt.timetuple().tm_yday / 90.0)

        for bus in buses:
            route = route_map[bus["assigned_route_id"]]
            scheduled_trips = route["avg_trips_day"] - (1 if is_weekend and route["avg_trips_day"] > 8 else 0)
            scheduled_km = round(scheduled_trips * route["distance_km"], 2)

            # Determine vehicle status
            roll = rng.random()
            if roll < 0.035:
                status = "Breakdown"
            elif roll < 0.085:
                status = "Scheduled Maintenance"
            elif roll < 0.105:
                status = "Charging Hold"
            else:
                status = "In Service"

            shed_out = status == "In Service"

            if status == "In Service":
                # 92% to 101% of scheduled km
                completion_ratio = float(np.clip(rng.normal(0.97, 0.035), 0.78, 1.02))
                actual_km = round(scheduled_km * completion_ratio, 2)
                completed_trips = int(min(scheduled_trips, max(1, round(scheduled_trips * completion_ratio))))
                missed_trips = max(0, scheduled_trips - completed_trips)
                downtime_hours = round(float(rng.uniform(0.0, 0.5)) if missed_trips > 0 else 0.0, 2)
                on_time_pct = round(float(np.clip(rng.normal(93.5, 4.5), 75.0, 100.0)), 1)
            elif status == "Charging Hold":
                # Held at depot due to charger fault / grid curtailment — did not shed out
                actual_km = 0.0
                completed_trips = 0
                missed_trips = scheduled_trips
                downtime_hours = round(float(rng.uniform(3.0, 6.0)), 2)
                on_time_pct = 0.0
            else:
                actual_km = 0.0
                completed_trips = 0
                missed_trips = scheduled_trips
                downtime_hours = round(float(rng.uniform(6.0, 14.0)), 2)
                on_time_pct = 0.0

            # Energy & SoC (with mid-day opportunity fast-charging for long/high-consumption shifts)
            eff_kwh_km = bus["base_eff_kwh_km"] * route["traffic_factor"] * ambient_factor * float(rng.normal(1.0, 0.04))
            energy_consumed_kwh = round(actual_km * eff_kwh_km, 2) if actual_km > 0 else 0.0

            start_soc = round(float(np.clip(rng.normal(94.0, 3.0), 85.0, 100.0)), 1)
            soc_drop_pct = (energy_consumed_kwh / bus["battery_capacity_kwh"]) * 100.0

            # Opportunity DC charging mid-day when shift demand exceeds ~55% of battery capacity
            opp_charge_kwh = 0.0
            opp_soc_gain = 0.0
            if status == "In Service" and (start_soc - soc_drop_pct) < 32.0:
                # 90% of high-demand runs receive scheduled mid-day opportunity charge; 10% miss it and trigger low-SoC alerts
                if rng.random() < 0.90:
                    opp_soc_gain = float(rng.uniform(24.0, 36.0))
                    opp_charge_kwh = round((opp_soc_gain / 100.0) * bus["battery_capacity_kwh"], 2)

            end_soc = round(float(np.clip(start_soc - soc_drop_pct + opp_soc_gain, 12.0, 88.0)), 1)
            # Lowest intra-day SoC occurs prior to opportunity charge (if any) or at end of shift
            if opp_soc_gain > 0:
                pre_opp_soc = start_soc - soc_drop_pct * float(rng.uniform(0.55, 0.72))
                min_soc = round(float(np.clip(min(end_soc, pre_opp_soc), 14.0, end_soc)), 1)
            else:
                min_soc = round(max(10.0, end_soc - float(rng.uniform(0.0, 3.0))), 1)

            daily_ops.append({
                "date": date_str,
                "bus_id": bus["bus_id"],
                "depot_id": bus["depot_id"],
                "route_id": bus["assigned_route_id"],
                "vehicle_status": status,
                "shed_out": shed_out,
                "scheduled_trips": scheduled_trips,
                "completed_trips": completed_trips,
                "missed_trips": missed_trips,
                "scheduled_km": scheduled_km,
                "actual_km": actual_km,
                "energy_consumed_kwh": energy_consumed_kwh,
                "kwh_per_km": round(energy_consumed_kwh / actual_km, 3) if actual_km > 0 else 0.0,
                "start_soc_pct": start_soc,
                "end_soc_pct": end_soc,
                "min_soc_pct": min_soc,
                "downtime_hours": downtime_hours,
                "on_time_pct": on_time_pct,
                "is_synthetic": True,
            })

            # Charging sessions: mid-day opportunity DC charge (if taken) + overnight depot recharge
            if opp_charge_kwh > 0:
                opp_delivered = round(opp_charge_kwh * 1.05, 2)
                opp_start_soc = round(max(18.0, min_soc), 1)
                opp_end_soc = round(min(92.0, opp_start_soc + opp_soc_gain), 1)
                charging_sessions.append({
                    "session_id": f"CHG-{charge_counter:06d}",
                    "date": date_str,
                    "bus_id": bus["bus_id"],
                    "depot_id": bus["depot_id"],
                    "charger_type": "DC Fast (180kW)",
                    "session_window": "Opportunity (Day)",
                    "start_soc_pct": opp_start_soc,
                    "end_soc_pct": opp_end_soc,
                    "energy_delivered_kwh": opp_delivered,
                    "duration_hours": round(opp_delivered / (180.0 * 0.88), 2),
                    "energy_cost_inr": round(opp_delivered * 9.2, 2),
                    "is_synthetic": True,
                })
                charge_counter += 1

            if energy_consumed_kwh > 0:
                overnight_net = max(15.0, energy_consumed_kwh - opp_charge_kwh)
                kwh_delivered = round(overnight_net * float(rng.uniform(1.03, 1.07)), 2)
                charger_type = "DC Fast (180kW)" if rng.random() < 0.20 else "AC Depot (60kW)"
                power_kw = 180.0 if "DC" in charger_type else 60.0
                duration_hrs = round(kwh_delivered / (power_kw * 0.88), 2)
                charging_sessions.append({
                    "session_id": f"CHG-{charge_counter:06d}",
                    "date": date_str,
                    "bus_id": bus["bus_id"],
                    "depot_id": bus["depot_id"],
                    "charger_type": charger_type,
                    "session_window": "Overnight (Off-Peak)",
                    "start_soc_pct": end_soc,
                    "end_soc_pct": round(min(100.0, end_soc + (kwh_delivered / bus["battery_capacity_kwh"]) * 100.0), 1),
                    "energy_delivered_kwh": kwh_delivered,
                    "duration_hours": duration_hrs,
                    "energy_cost_inr": round(kwh_delivered * (9.2 if "DC" in charger_type else 6.8), 2),
                    "is_synthetic": True,
                })
                charge_counter += 1

            # Maintenance & Breakdown records
            if status in ("Breakdown", "Scheduled Maintenance"):
                severity = "Critical" if status == "Breakdown" and rng.random() < 0.4 else ("Major" if status == "Breakdown" else "Routine")
                component = str(rng.choice(COMPONENTS))
                cost_inr = round(float(rng.uniform(8500, 45000) if status == "Breakdown" else rng.uniform(2500, 9000)), 2)
                maintenance_records.append({
                    "record_id": f"MNT-{maint_counter:05d}",
                    "date": date_str,
                    "bus_id": bus["bus_id"],
                    "depot_id": bus["depot_id"],
                    "maintenance_type": status,
                    "component": component,
                    "severity": severity,
                    "downtime_hours": downtime_hours,
                    "repair_cost_inr": cost_inr,
                    "resolved_same_day": bool(downtime_hours <= 10.0),
                    "is_synthetic": True,
                })
                maint_counter += 1

    daily_ops_df = pd.DataFrame(daily_ops)
    charging_df = pd.DataFrame(charging_sessions)
    maintenance_df = pd.DataFrame(maintenance_records)

    depots_df.to_csv(os.path.join(output_dir, "depots.csv"), index=False)
    routes_df.to_csv(os.path.join(output_dir, "routes.csv"), index=False)
    buses_df.to_csv(os.path.join(output_dir, "buses.csv"), index=False)
    daily_ops_df.to_csv(os.path.join(output_dir, "daily_operations.csv"), index=False)
    charging_df.to_csv(os.path.join(output_dir, "charging_sessions.csv"), index=False)
    maintenance_df.to_csv(os.path.join(output_dir, "maintenance_records.csv"), index=False)

    return {
        "depots": depots_df,
        "routes": routes_df,
        "buses": buses_df,
        "daily_operations": daily_ops_df,
        "charging_sessions": charging_df,
        "maintenance_records": maintenance_df,
    }


if __name__ == "__main__":
    base_dir = os.path.dirname(os.path.abspath(__file__))
    datasets = generate_fleet_data(base_dir)
    for name, df in datasets.items():
        print(f"Generated {name}: {len(df):,} rows")
