/* GitHub Pages Static Demo — Client-side Analytics Engine (100% Synthetic Data) */

const charts = {};
let activeTab = "overview";
let store = null;

function roundTo(val, decimals) {
  const factor = Math.pow(10, decimals);
  const scaled = val * factor;
  const floor = Math.floor(scaled);
  const frac = scaled - floor;
  if (Math.abs(frac - 0.5) < 1e-6) {
    return (floor % 2 === 0 ? floor : floor + 1) / factor;
  }
  return Math.round(scaled) / factor;
}

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function unpackRows(payload) {
  const cols = payload.columns;
  return payload.rows.map((r) => {
    const obj = {};
    for (let i = 0; i < cols.length; i++) obj[cols[i]] = r[i];
    return obj;
  });
}

function getFilters() {
  return {
    start_date: document.getElementById("startDate").value,
    end_date: document.getElementById("endDate").value,
    depot_id: document.getElementById("depotFilter").value,
    route_id: document.getElementById("routeFilter").value,
    bus_id: document.getElementById("busFilter").value,
  };
}

function validateFilters(f) {
  if (f.start_date && f.end_date && f.start_date > f.end_date) {
    return "start_date cannot be after end_date.";
  }
  return null;
}

function filterRows(rows, f) {
  return rows.filter((r) => {
    if (f.start_date && r.date < f.start_date) return false;
    if (f.end_date && r.date > f.end_date) return false;
    if (f.depot_id && f.depot_id !== "ALL" && r.depot_id !== f.depot_id) return false;
    if (f.route_id && f.route_id !== "ALL" && r.route_id !== f.route_id) return false;
    if (f.bus_id && f.bus_id !== "ALL" && r.bus_id !== f.bus_id) return false;
    return true;
  });
}

function showBanner(type, message) {
  const banner = document.getElementById("statusBanner");
  if (!message) {
    banner.className = "status-banner hidden";
    banner.textContent = "";
    return;
  }
  banner.className = `status-banner ${type}`;
  banner.textContent = message;
}

function getChartTheme() {
  const isDark = document.documentElement.getAttribute("data-theme") === "dark";
  return {
    textColor: isDark ? "#cbd5e1" : "#475569",
    gridColor: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)",
  };
}

function applyChartTheme(config) {
  const theme = getChartTheme();
  const options = config.options || {};
  options.plugins = options.plugins || {};
  options.plugins.legend = options.plugins.legend || {};
  options.plugins.legend.labels = {
    ...(options.plugins.legend.labels || {}),
    color: theme.textColor,
  };
  if (config.type !== "doughnut" && config.type !== "pie") {
    options.scales = options.scales || {};
    options.scales.x = {
      ...(options.scales.x || {}),
      ticks: { ...(options.scales.x?.ticks || {}), color: theme.textColor },
      grid: { ...(options.scales.x?.grid || {}), color: theme.gridColor },
    };
    options.scales.y = {
      ...(options.scales.y || {}),
      ticks: { ...(options.scales.y?.ticks || {}), color: theme.textColor },
      grid: { ...(options.scales.y?.grid || {}), color: theme.gridColor },
    };
  }
  config.options = options;
  return config;
}

function renderChart(id, config) {
  const ctx = document.getElementById(id);
  if (!ctx) return;
  if (charts[id]) charts[id].destroy();
  charts[id] = new Chart(ctx, applyChartTheme(config));
}

function renderKpis(containerId, items) {
  const el = document.getElementById(containerId);
  el.innerHTML = items
    .map(
      (i) => `
    <div class="kpi-card">
      <div class="kpi-label">${escapeHtml(i.label)}</div>
      <div class="kpi-value">${escapeHtml(i.value)}</div>
      <div class="kpi-sub">${escapeHtml(i.sub || "")}</div>
    </div>`
    )
    .join("");
}

function renderTable(tableId, columns, rows) {
  const table = document.getElementById(tableId);
  if (!rows || rows.length === 0) {
    table.innerHTML = "<thead><tr><th>No records match the selected filters</th></tr></thead><tbody></tbody>";
    return;
  }
  const thead = `<thead><tr>${columns.map((c) => `<th>${escapeHtml(c.label)}</th>`).join("")}</tr></thead>`;
  const tbody = `<tbody>${rows
    .map(
      (r) =>
        `<tr>${columns
          .map((c) => `<td>${c.render ? c.render(r[c.key], r) : escapeHtml(r[c.key] ?? "")}</td>`)
          .join("")}</tr>`
    )
    .join("")}</tbody>`;
  table.innerHTML = thead + tbody;
}

function computeOverview(ops) {
  const buses = new Set();
  let shedCount = 0;
  let actualKm = 0;
  let schedKm = 0;
  let energyKwh = 0;
  let missedTrips = 0;
  let downtimeHrs = 0;
  let onTimeSum = 0;

  const byDate = {};
  const byStatus = {};

  for (const r of ops) {
    buses.add(r.bus_id);
    if (r.shed_out === 1) {
      shedCount += 1;
      onTimeSum += r.on_time_pct;
    }
    actualKm += r.actual_km;
    schedKm += r.scheduled_km;
    energyKwh += r.energy_consumed_kwh;
    missedTrips += r.missed_trips;
    downtimeHrs += r.downtime_hours;

    byStatus[r.vehicle_status] = (byStatus[r.vehicle_status] || 0) + 1;

    if (!byDate[r.date]) {
      byDate[r.date] = { date: r.date, scheduled_km: 0, actual_km: 0, energy_kwh: 0, shed: 0, total: 0 };
    }
    byDate[r.date].scheduled_km += r.scheduled_km;
    byDate[r.date].actual_km += r.actual_km;
    byDate[r.date].energy_kwh += r.energy_consumed_kwh;
    byDate[r.date].shed += r.shed_out === 1 ? 1 : 0;
    byDate[r.date].total += 1;
  }

  const n = ops.length;
  return {
    kpis: {
      total_buses: buses.size,
      availability_pct: n ? roundTo((shedCount / n) * 100.0, 2) : 0.0,
      total_actual_km: roundTo(actualKm, 1),
      total_scheduled_km: roundTo(schedKm, 1),
      total_energy_kwh: roundTo(energyKwh, 1),
      avg_kwh_per_km: actualKm > 0 ? roundTo(energyKwh / actualKm, 3) : 0.0,
      total_missed_trips: missedTrips,
      avg_on_time_pct: shedCount > 0 ? roundTo(onTimeSum / shedCount, 1) : 0.0,
      total_downtime_hours: roundTo(downtimeHrs, 1),
    },
    trends: Object.values(byDate)
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({
        date: d.date,
        scheduled_km: roundTo(d.scheduled_km, 1),
        actual_km: roundTo(d.actual_km, 1),
        availability_pct: roundTo((d.shed / d.total) * 100.0, 1),
        energy_kwh: roundTo(d.energy_kwh, 1),
      })),
    status_distribution: Object.entries(byStatus)
      .map(([vehicle_status, count]) => ({ vehicle_status, count }))
      .sort((a, b) => b.count - a.count),
  };
}

function loadOverview(f) {
  const ops = filterRows(store.operations, f);
  const data = computeOverview(ops);
  const k = data.kpis;

  if (!k.total_buses) {
    showBanner("info", "No operational records match the selected filters (e.g., mismatched depot and vehicle). Try resetting filters.");
  } else {
    showBanner(null, "");
  }

  renderKpis("overview-kpis", [
    { label: "Active Fleet", value: k.total_buses || 0, sub: k.total_buses === 100 ? "Synthetic 100-bus fleet" : "Filtered synthetic subset" },
    { label: "Fleet Availability", value: `${k.availability_pct ?? 0}%`, sub: "Shed-out ratio" },
    { label: "Actual Kilometres", value: Number(k.total_actual_km || 0).toLocaleString(), sub: `Scheduled: ${Number(k.total_scheduled_km || 0).toLocaleString()} km` },
    { label: "Energy Consumed", value: `${Number(k.total_energy_kwh || 0).toLocaleString()} kWh`, sub: `Avg: ${k.avg_kwh_per_km ?? 0} kWh/km` },
    { label: "Missed Trips", value: Number(k.total_missed_trips || 0).toLocaleString(), sub: `On-Time: ${k.avg_on_time_pct ?? 0}%` },
    { label: "Total Downtime", value: `${Number(k.total_downtime_hours || 0).toLocaleString()} hrs`, sub: "Maintenance & holds" },
  ]);

  renderChart("chartKmTrend", {
    type: "line",
    data: {
      labels: data.trends.map((t) => t.date),
      datasets: [
        { label: "Scheduled KM", data: data.trends.map((t) => t.scheduled_km), borderColor: "#94a3b8", borderDash: [5, 5], tension: 0.25 },
        { label: "Actual KM", data: data.trends.map((t) => t.actual_km), borderColor: "#0284c7", backgroundColor: "rgba(2,132,199,0.12)", fill: true, tension: 0.25 },
      ],
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } },
  });

  renderChart("chartStatusDist", {
    type: "doughnut",
    data: {
      labels: data.status_distribution.map((s) => s.vehicle_status),
      datasets: [{ data: data.status_distribution.map((s) => s.count), backgroundColor: ["#16a34a", "#0284c7", "#dc2626", "#d97706"] }],
    },
    options: { responsive: true, aspectRatio: 1.8, plugins: { legend: { position: "bottom" } } },
  });
}

function loadAvailability(f) {
  const ops = filterRows(store.operations, f);
  const depMap = {};
  const dayMap = {};

  for (const r of ops) {
    if (!depMap[r.depot_id]) {
      depMap[r.depot_id] = {
        depot_id: r.depot_id,
        depot_name: store.depotNames[r.depot_id],
        buses: new Set(),
        shed: 0,
        total: 0,
        actual_km: 0,
        scheduled_km: 0,
        downtime_hours: 0,
      };
    }
    const d = depMap[r.depot_id];
    d.buses.add(r.bus_id);
    d.shed += r.shed_out === 1 ? 1 : 0;
    d.total += 1;
    d.actual_km += r.actual_km;
    d.scheduled_km += r.scheduled_km;
    d.downtime_hours += r.downtime_hours;

    if (!dayMap[r.date]) {
      dayMap[r.date] = { date: r.date, in_service: 0, scheduled_maint: 0, breakdown: 0, charging_hold: 0 };
    }
    if (r.vehicle_status === "In Service") dayMap[r.date].in_service += 1;
    else if (r.vehicle_status === "Scheduled Maintenance") dayMap[r.date].scheduled_maint += 1;
    else if (r.vehicle_status === "Breakdown") dayMap[r.date].breakdown += 1;
    else if (r.vehicle_status === "Charging Hold") dayMap[r.date].charging_hold += 1;
  }

  const byDepot = Object.values(depMap)
    .map((d) => ({
      depot_id: d.depot_id,
      depot_name: d.depot_name,
      fleet_size: d.buses.size,
      availability_pct: roundTo((d.shed / d.total) * 100.0, 2),
      km_utilisation_pct: d.scheduled_km > 0 ? roundTo((d.actual_km / d.scheduled_km) * 100.0, 2) : 0.0,
      actual_km: roundTo(d.actual_km, 1),
      downtime_hours: roundTo(d.downtime_hours, 1),
    }))
    .sort((a, b) => b.availability_pct - a.availability_pct);

  const dailyStatus = Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date));

  showBanner(byDepot.length === 0 ? "info" : null, byDepot.length === 0 ? "No availability records match the selected filters." : "");

  renderChart("chartDepotAvail", {
    type: "bar",
    data: {
      labels: byDepot.map((d) => d.depot_name.replace(" (Synthetic)", "")),
      datasets: [
        { label: "Availability %", data: byDepot.map((d) => d.availability_pct), backgroundColor: "#0284c7" },
        { label: "KM Utilisation %", data: byDepot.map((d) => d.km_utilisation_pct), backgroundColor: "#16a34a" },
      ],
    },
    options: { responsive: true, scales: { y: { min: 0, max: 100 } } },
  });

  renderChart("chartDailyStatus", {
    type: "line",
    data: {
      labels: dailyStatus.map((d) => d.date),
      datasets: [
        { label: "In Service", data: dailyStatus.map((d) => d.in_service), borderColor: "#16a34a", tension: 0.2 },
        { label: "Breakdown", data: dailyStatus.map((d) => d.breakdown), borderColor: "#dc2626", tension: 0.2 },
        { label: "Scheduled Maint.", data: dailyStatus.map((d) => d.scheduled_maint), borderColor: "#d97706", tension: 0.2 },
      ],
    },
    options: { responsive: true, plugins: { legend: { position: "bottom" } } },
  });

  renderTable("tableDepotAvail", [
    { key: "depot_id", label: "Depot ID" },
    { key: "depot_name", label: "Depot Name" },
    { key: "fleet_size", label: "Fleet" },
    { key: "availability_pct", label: "Availability %" },
    { key: "km_utilisation_pct", label: "KM Util %" },
    { key: "actual_km", label: "Actual KM" },
    { key: "downtime_hours", label: "Downtime (hrs)" },
  ], byDepot);
}

function loadBattery(f) {
  const ops = filterRows(store.operations, f);
  const chg = filterRows(store.charging, f);

  let shedCnt = 0;
  let startSum = 0;
  let endSum = 0;
  let minObserved = null;
  let lowSoc = 0;
  const energyByDate = {};

  for (const r of ops) {
    if (r.shed_out === 1) {
      shedCnt += 1;
      startSum += r.start_soc_pct;
      endSum += r.end_soc_pct;
      if (minObserved === null || r.min_soc_pct < minObserved) minObserved = r.min_soc_pct;
      if (r.min_soc_pct < 20.0) lowSoc += 1;
    }
    if (!energyByDate[r.date]) energyByDate[r.date] = { date: r.date, energy_kwh: 0 };
    energyByDate[r.date].energy_kwh += r.energy_consumed_kwh;
  }

  const chgMap = {};
  for (const c of chg) {
    const key = `${c.charger_type}|||${c.session_window}`;
    if (!chgMap[key]) chgMap[key] = { charger_type: c.charger_type, session_window: c.session_window, total_kwh: 0 };
    chgMap[key].total_kwh += c.energy_delivered_kwh;
  }
  const chargingByType = Object.values(chgMap)
    .map((c) => ({ ...c, total_kwh: roundTo(c.total_kwh, 1) }))
    .sort((a, b) => b.total_kwh - a.total_kwh);

  const energyTrend = Object.values(energyByDate)
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((e) => ({ date: e.date, energy_kwh: roundTo(e.energy_kwh, 1) }));

  showBanner(energyTrend.length === 0 && chargingByType.length === 0 ? "info" : null,
    energyTrend.length === 0 && chargingByType.length === 0 ? "No battery or charging records match the selected filters." : "");

  renderKpis("battery-kpis", [
    { label: "Avg Start SoC", value: `${shedCnt ? roundTo(startSum / shedCnt, 1) : 0}%`, sub: "Morning shed-out" },
    { label: "Avg End SoC", value: `${shedCnt ? roundTo(endSum / shedCnt, 1) : 0}%`, sub: "End of shift" },
    { label: "Min SoC Observed", value: `${minObserved ?? 0}%`, sub: "Lowest recorded" },
    { label: "Low SoC Events (<20%)", value: lowSoc, sub: "Requires attention" },
  ]);

  renderChart("chartEnergyTrend", {
    type: "line",
    data: {
      labels: energyTrend.map((e) => e.date),
      datasets: [{ label: "Energy (kWh)", data: energyTrend.map((e) => e.energy_kwh), borderColor: "#0284c7", fill: true, backgroundColor: "rgba(2,132,199,0.1)" }],
    },
    options: { responsive: true },
  });

  renderChart("chartChargingType", {
    type: "bar",
    data: {
      labels: chargingByType.map((c) => `${c.charger_type} · ${c.session_window}`),
      datasets: [{ label: "Energy Delivered (kWh)", data: chargingByType.map((c) => c.total_kwh), backgroundColor: ["#0284c7", "#38bdf8", "#16a34a", "#d97706"] }],
    },
    options: { responsive: true },
  });
}

function loadRoutes(f) {
  const ops = filterRows(store.operations, f);
  const rMap = {};
  for (const r of ops) {
    if (!rMap[r.route_id]) {
      const meta = store.routeMeta[r.route_id];
      rMap[r.route_id] = {
        route_id: r.route_id,
        route_name: meta.route_name,
        corridor: meta.corridor,
        scheduled_trips: 0,
        completed_trips: 0,
        missed_trips: 0,
        actual_km: 0,
        energy_kwh: 0,
        on_time_sum: 0,
        shed: 0,
      };
    }
    const g = rMap[r.route_id];
    g.scheduled_trips += r.scheduled_trips;
    g.completed_trips += r.completed_trips;
    g.missed_trips += r.missed_trips;
    g.actual_km += r.actual_km;
    g.energy_kwh += r.energy_consumed_kwh;
    if (r.shed_out === 1) {
      g.on_time_sum += r.on_time_pct;
      g.shed += 1;
    }
  }

  const routes = Object.values(rMap)
    .map((g) => ({
      route_id: g.route_id,
      route_name: g.route_name,
      corridor: g.corridor,
      scheduled_trips: g.scheduled_trips,
      completed_trips: g.completed_trips,
      missed_trips: g.missed_trips,
      actual_km: roundTo(g.actual_km, 1),
      kwh_per_km: g.actual_km > 0 ? roundTo(g.energy_kwh / g.actual_km, 3) : 0.0,
      on_time_pct: g.shed > 0 ? roundTo(g.on_time_sum / g.shed, 1) : 0.0,
    }))
    .sort((a, b) => b.actual_km - a.actual_km);

  showBanner(routes.length === 0 ? "info" : null, routes.length === 0 ? "No route operations match the selected filters." : "");

  renderChart("chartRouteEff", {
    type: "bar",
    data: {
      labels: routes.map((r) => r.route_id),
      datasets: [{ label: "Energy Intensity (kWh/km)", data: routes.map((r) => r.kwh_per_km), backgroundColor: "#0284c7" }],
    },
    options: { responsive: true },
  });

  renderTable("tableRoutes", [
    { key: "route_id", label: "Route" },
    { key: "route_name", label: "Name" },
    { key: "corridor", label: "Corridor" },
    { key: "scheduled_trips", label: "Sched. Trips" },
    { key: "completed_trips", label: "Completed" },
    { key: "missed_trips", label: "Missed" },
    { key: "actual_km", label: "Actual KM" },
    { key: "kwh_per_km", label: "kWh/km" },
    { key: "on_time_pct", label: "On-Time %" },
  ], routes);
}

function loadMaintenance(f) {
  const mnt = filterRows(store.maintenance, f);
  const compMap = {};
  const sevMap = {};

  for (const m of mnt) {
    compMap[m.component] = (compMap[m.component] || 0) + 1;
    sevMap[m.severity] = (sevMap[m.severity] || 0) + 1;
  }

  const byComp = Object.entries(compMap)
    .map(([component, incidents]) => ({ component, incidents }))
    .sort((a, b) => b.incidents - a.incidents);
  const bySev = Object.entries(sevMap).map(([severity, count]) => ({ severity, count }));
  const recent = [...mnt]
    .sort((a, b) => b.date.localeCompare(a.date) || b.downtime_hours - a.downtime_hours)
    .slice(0, 50);

  showBanner(recent.length === 0 ? "info" : null, recent.length === 0 ? "No maintenance or breakdown records match the selected filters." : "");

  renderChart("chartMaintComp", {
    type: "bar",
    data: {
      labels: byComp.map((c) => c.component),
      datasets: [{ label: "Incidents", data: byComp.map((c) => c.incidents), backgroundColor: "#dc2626" }],
    },
    options: { indexAxis: "y", responsive: true },
  });

  renderChart("chartMaintSev", {
    type: "doughnut",
    data: {
      labels: bySev.map((s) => s.severity),
      datasets: [{ data: bySev.map((s) => s.count), backgroundColor: ["#dc2626", "#d97706", "#0284c7"] }],
    },
    options: { responsive: true, aspectRatio: 1.8, plugins: { legend: { position: "bottom" } } },
  });

  renderTable("tableMaint", [
    { key: "record_id", label: "ID" },
    { key: "date", label: "Date" },
    { key: "bus_id", label: "Bus" },
    { key: "depot_id", label: "Depot" },
    { key: "maintenance_type", label: "Type" },
    { key: "component", label: "Component" },
    { key: "severity", label: "Severity", render: (v) => `<span class="pill ${v === "Critical" ? "pill-danger" : v === "Major" ? "pill-warning" : "pill-success"}">${escapeHtml(v)}</span>` },
    { key: "downtime_hours", label: "Downtime (hrs)" },
    { key: "repair_cost_inr", label: "Cost (INR)" },
  ], recent);
}

function buildMisRows(ops) {
  const map = {};
  for (const r of ops) {
    const key = `${r.date}|||${r.depot_id}`;
    if (!map[key]) {
      map[key] = {
        date: r.date,
        depot_id: r.depot_id,
        depot_name: store.depotNames[r.depot_id],
        buses: new Set(),
        shed: 0,
        total: 0,
        scheduled_km: 0,
        actual_km: 0,
        energy_kwh: 0,
        missed_trips: 0,
        on_time_sum: 0,
      };
    }
    const g = map[key];
    g.buses.add(r.bus_id);
    g.shed += r.shed_out === 1 ? 1 : 0;
    g.total += 1;
    g.scheduled_km += r.scheduled_km;
    g.actual_km += r.actual_km;
    g.energy_kwh += r.energy_consumed_kwh;
    g.missed_trips += r.missed_trips;
    if (r.shed_out === 1) g.on_time_sum += r.on_time_pct;
  }

  return Object.values(map)
    .map((g) => ({
      date: g.date,
      depot_id: g.depot_id,
      depot_name: g.depot_name,
      fleet_count: g.buses.size,
      shed_out_count: g.shed,
      availability_pct: roundTo((g.shed / g.total) * 100.0, 1),
      scheduled_km: roundTo(g.scheduled_km, 1),
      actual_km: roundTo(g.actual_km, 1),
      energy_kwh: roundTo(g.energy_kwh, 1),
      missed_trips: g.missed_trips,
      on_time_pct: g.shed > 0 ? roundTo(g.on_time_sum / g.shed, 1) : 0.0,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.depot_name.localeCompare(b.depot_name));
}

function loadMis(f) {
  const misRows = buildMisRows(filterRows(store.operations, f)).slice(0, 200);
  showBanner(misRows.length === 0 ? "info" : null, misRows.length === 0 ? "No MIS rows match the selected filters." : "");
  renderTable("tableMis", [
    { key: "date", label: "Date" },
    { key: "depot_name", label: "Depot" },
    { key: "fleet_count", label: "Fleet" },
    { key: "shed_out_count", label: "Shed-Out" },
    { key: "availability_pct", label: "Avail %" },
    { key: "scheduled_km", label: "Sched. KM" },
    { key: "actual_km", label: "Actual KM" },
    { key: "energy_kwh", label: "Energy (kWh)" },
    { key: "missed_trips", label: "Missed Trips" },
    { key: "on_time_pct", label: "On-Time %" },
  ], misRows);
}

function loadAlerts(f) {
  const alerts = filterRows(store.operations, f)
    .filter((o) => o.vehicle_status === "Breakdown" || o.vehicle_status === "Charging Hold" || o.min_soc_pct < 20.0 || o.downtime_hours >= 4.0 || o.missed_trips >= 4)
    .map((o) => ({
      ...o,
      alert_type:
        o.vehicle_status === "Breakdown" ? "Critical Breakdown" :
        o.vehicle_status === "Charging Hold" ? "Depot Charging Hold" :
        o.min_soc_pct < 20.0 ? "Low Battery SoC (<20%)" :
        o.downtime_hours >= 4.0 ? "High Operational Downtime" : "Missed Trips Alert",
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.downtime_hours - a.downtime_hours)
    .slice(0, 100);

  showBanner(alerts.length === 0 ? "info" : null, alerts.length === 0 ? "No operational alerts triggered for the selected filters." : "");
  renderTable("tableAlerts", [
    { key: "date", label: "Date" },
    { key: "bus_id", label: "Bus" },
    { key: "depot_id", label: "Depot" },
    { key: "route_id", label: "Route" },
    { key: "alert_type", label: "Alert", render: (v) => `<span class="pill pill-danger">${escapeHtml(v)}</span>` },
    { key: "min_soc_pct", label: "Min SoC %" },
    { key: "downtime_hours", label: "Downtime (hrs)" },
    { key: "missed_trips", label: "Missed Trips" },
  ], alerts);
}

function loadVehicle(f) {
  const busSelTop = document.getElementById("busFilter").value;
  const busSelTab = document.getElementById("vehicleTabSelect").value;
  const busId = busSelTop !== "ALL" ? busSelTop : (busSelTab || "EB-001");
  document.getElementById("vehicleTabSelect").value = busId;
  document.getElementById("selectedBusLabel").textContent = busId;

  const busMeta = store.busMeta[busId];
  const history = store.operations
    .filter((o) => o.bus_id === busId && (!f.start_date || o.date >= f.start_date) && (!f.end_date || o.date <= f.end_date))
    .sort((a, b) => b.date.localeCompare(a.date));

  const n = history.length;
  let shed = 0;
  let km = 0;
  let energy = 0;
  let downtime = 0;
  for (const r of history) {
    if (r.shed_out === 1) shed += 1;
    km += r.actual_km;
    energy += r.energy_consumed_kwh;
    downtime += r.downtime_hours;
  }

  showBanner(n === 0 ? "info" : null, n === 0 ? `No operational records for ${busId} in the selected date range.` : "");

  renderKpis("vehicle-kpis", [
    { label: "Model", value: busMeta.model.replace(" (Synthetic)", ""), sub: busMeta.registration_no },
    { label: "Depot / Route", value: `${busMeta.depot_id} / ${busMeta.assigned_route_id}`, sub: busMeta.route_name },
    { label: "Availability", value: `${n ? roundTo((shed / n) * 100.0, 1) : 0}%`, sub: `Downtime: ${roundTo(downtime, 1)} hrs` },
    { label: "Total KM", value: Number(roundTo(km, 1)).toLocaleString(), sub: `Avg: ${km > 0 ? roundTo(energy / km, 3) : 0} kWh/km (${n} days)` },
  ]);

  renderTable("tableVehicle", [
    { key: "date", label: "Date" },
    { key: "vehicle_status", label: "Status" },
    { key: "actual_km", label: "Actual KM" },
    { key: "energy_consumed_kwh", label: "Energy (kWh)" },
    { key: "start_soc_pct", label: "Start SoC %" },
    { key: "end_soc_pct", label: "End SoC %" },
    { key: "min_soc_pct", label: "Min SoC %" },
    { key: "missed_trips", label: "Missed Trips" },
    { key: "downtime_hours", label: "Downtime (hrs)" },
  ], history);
}

function downloadCsvReport() {
  const f = getFilters();
  const err = validateFilters(f);
  if (err) {
    showBanner("error", err);
    return;
  }
  const type = document.getElementById("exportType").value;
  let cols;
  let rows;
  let filename;

  if (type === "maintenance") {
    cols = ["record_id", "date", "bus_id", "depot_id", "maintenance_type", "component", "severity", "downtime_hours", "repair_cost_inr", "resolved_same_day"];
    rows = filterRows(store.maintenance, f).sort((a, b) => b.date.localeCompare(a.date));
    filename = "ebus_maintenance_synthetic.csv";
  } else if (type === "charging") {
    cols = ["session_id", "date", "bus_id", "depot_id", "charger_type", "session_window", "start_soc_pct", "end_soc_pct", "energy_delivered_kwh", "duration_hours", "energy_cost_inr"];
    rows = filterRows(store.charging, f).sort((a, b) => b.date.localeCompare(a.date));
    filename = "ebus_charging_sessions_synthetic.csv";
  } else if (type === "mis") {
    cols = ["date", "depot_id", "depot_name", "fleet_count", "shed_out_count", "availability_pct", "scheduled_km", "actual_km", "energy_kwh", "missed_trips", "on_time_pct"];
    rows = buildMisRows(filterRows(store.operations, f));
    filename = "ebus_daily_mis_synthetic.csv";
  } else {
    cols = ["date", "bus_id", "depot_id", "route_id", "vehicle_status", "shed_out", "scheduled_trips", "completed_trips", "missed_trips", "scheduled_km", "actual_km", "energy_consumed_kwh", "kwh_per_km", "start_soc_pct", "end_soc_pct", "min_soc_pct", "downtime_hours", "on_time_pct"];
    rows = filterRows(store.operations, f).sort((a, b) => b.date.localeCompare(a.date) || a.bus_id.localeCompare(b.bus_id));
    filename = "ebus_fleet_operations_synthetic.csv";
  }

  const csvCell = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = [cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const loaders = {
  overview: loadOverview,
  availability: loadAvailability,
  battery: loadBattery,
  routes: loadRoutes,
  maintenance: loadMaintenance,
  mis: loadMis,
  alerts: loadAlerts,
  vehicle: loadVehicle,
};

function refreshActiveTab() {
  const f = getFilters();
  const err = validateFilters(f);
  if (err) {
    showBanner("error", err);
    return;
  }
  if (loaders[activeTab]) loaders[activeTab](f);
}

async function init() {
  try {
    const [metaRes, opsRes, chgRes, mntRes] = await Promise.all([
      fetch("data/meta.json"),
      fetch("data/operations.json"),
      fetch("data/charging.json"),
      fetch("data/maintenance.json"),
    ]);
    if (!metaRes.ok || !opsRes.ok || !chgRes.ok || !mntRes.ok) {
      throw new Error("Failed to load static synthetic JSON datasets.");
    }
    const [meta, opsJson, chgJson, mntJson] = await Promise.all([
      metaRes.json(),
      opsRes.json(),
      chgRes.json(),
      mntRes.json(),
    ]);

    const depotNames = {};
    meta.depots.forEach((d) => { depotNames[d.depot_id] = d.depot_name; });
    const routeMeta = {};
    meta.routes.forEach((r) => { routeMeta[r.route_id] = r; });
    const busMeta = {};
    meta.buses.forEach((b) => { busMeta[b.bus_id] = b; });

    store = {
      meta,
      depotNames,
      routeMeta,
      busMeta,
      operations: unpackRows(opsJson),
      charging: unpackRows(chgJson),
      maintenance: unpackRows(mntJson),
    };

    document.getElementById("startDate").value = meta.min_date;
    document.getElementById("endDate").value = meta.max_date;

    const depotSel = document.getElementById("depotFilter");
    meta.depots.forEach((d) => depotSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(d.depot_id)}">${escapeHtml(d.depot_name)}</option>`));

    const routeSel = document.getElementById("routeFilter");
    meta.routes.forEach((r) => routeSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(r.route_id)}">${escapeHtml(r.route_id)} — ${escapeHtml(r.route_name)}</option>`));

    const busSel = document.getElementById("busFilter");
    const vehicleTabSel = document.getElementById("vehicleTabSelect");
    meta.buses.forEach((b) => {
      const opt = `<option value="${escapeHtml(b.bus_id)}">${escapeHtml(b.bus_id)} (${escapeHtml(b.depot_id)})</option>`;
      busSel.insertAdjacentHTML("beforeend", opt);
      vehicleTabSel.insertAdjacentHTML("beforeend", opt);
    });

    vehicleTabSel.addEventListener("change", () => {
      busSel.value = vehicleTabSel.value;
      refreshActiveTab();
    });

    document.querySelectorAll(".nav-item").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
        btn.classList.add("active");
        activeTab = btn.dataset.tab;
        document.getElementById(`tab-${activeTab}`).classList.add("active");
        refreshActiveTab();
      });
    });

    ["startDate", "endDate", "depotFilter", "routeFilter", "busFilter"].forEach((id) => {
      document.getElementById(id).addEventListener("change", refreshActiveTab);
    });

    document.getElementById("resetFilters").addEventListener("click", () => {
      document.getElementById("startDate").value = meta.min_date;
      document.getElementById("endDate").value = meta.max_date;
      document.getElementById("depotFilter").value = "ALL";
      document.getElementById("routeFilter").value = "ALL";
      document.getElementById("busFilter").value = "ALL";
      document.getElementById("exportType").value = "operations";
      refreshActiveTab();
    });

    document.getElementById("downloadCsv").addEventListener("click", downloadCsvReport);

    document.getElementById("themeToggle").addEventListener("click", () => {
      const html = document.documentElement;
      const isDark = html.getAttribute("data-theme") === "dark";
      html.setAttribute("data-theme", isDark ? "light" : "dark");
      document.getElementById("themeToggle").textContent = isDark ? "🌙 Dark Mode" : "☀️ Light Mode";
      refreshActiveTab();
    });

    refreshActiveTab();
  } catch (err) {
    showBanner("error", err.message || "Failed to initialize static demo.");
  }
}

init();
