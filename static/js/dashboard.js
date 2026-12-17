const charts = {};
let activeTab = "overview";

function escapeHtml(val) {
  return String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

function buildQuery(params) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v) qs.append(k, v);
  });
  return qs.toString();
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

async function fetchJsonSafe(url) {
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

async function loadOverview() {
  const data = await fetchJsonSafe(`/api/overview?${buildQuery(getFilters())}`);
  const k = data.kpis;

  if (!k.total_buses) {
    showBanner("info", "No operational records match the selected filters (e.g., mismatched depot and vehicle). Try resetting filters.");
  } else {
    showBanner(null, "");
  }

  renderKpis("overview-kpis", [
    { label: "Active Fleet", value: k.total_buses || 0, sub: (k.total_buses === 100 ? "Synthetic 100-bus fleet" : "Filtered synthetic subset") },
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

async function loadAvailability() {
  const data = await fetchJsonSafe(`/api/availability?${buildQuery(getFilters())}`);
  if (data.by_depot.length === 0) {
    showBanner("info", "No availability records match the selected filters.");
  } else {
    showBanner(null, "");
  }

  renderChart("chartDepotAvail", {
    type: "bar",
    data: {
      labels: data.by_depot.map((d) => d.depot_name.replace(" (Synthetic)", "")),
      datasets: [
        { label: "Availability %", data: data.by_depot.map((d) => d.availability_pct), backgroundColor: "#0284c7" },
        { label: "KM Utilisation %", data: data.by_depot.map((d) => d.km_utilisation_pct), backgroundColor: "#16a34a" },
      ],
    },
    options: { responsive: true, scales: { y: { min: 0, max: 100 } } },
  });

  renderChart("chartDailyStatus", {
    type: "line",
    data: {
      labels: data.daily_status.map((d) => d.date),
      datasets: [
        { label: "In Service", data: data.daily_status.map((d) => d.in_service), borderColor: "#16a34a", tension: 0.2 },
        { label: "Breakdown", data: data.daily_status.map((d) => d.breakdown), borderColor: "#dc2626", tension: 0.2 },
        { label: "Scheduled Maint.", data: data.daily_status.map((d) => d.scheduled_maint), borderColor: "#d97706", tension: 0.2 },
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
  ], data.by_depot);
}

async function loadBattery() {
  const data = await fetchJsonSafe(`/api/battery?${buildQuery(getFilters())}`);
  const s = data.soc_summary;
  if (data.energy_trend.length === 0 && data.charging_by_type.length === 0) {
    showBanner("info", "No battery or charging records match the selected filters.");
  } else {
    showBanner(null, "");
  }

  renderKpis("battery-kpis", [
    { label: "Avg Start SoC", value: `${s.avg_start_soc ?? 0}%`, sub: "Morning shed-out" },
    { label: "Avg End SoC", value: `${s.avg_end_soc ?? 0}%`, sub: "End of shift" },
    { label: "Min SoC Observed", value: `${s.min_soc_observed ?? 0}%`, sub: "Lowest recorded" },
    { label: "Low SoC Events (<20%)", value: s.low_soc_events ?? 0, sub: "Requires attention" },
  ]);

  renderChart("chartEnergyTrend", {
    type: "line",
    data: {
      labels: data.energy_trend.map((e) => e.date),
      datasets: [{ label: "Energy (kWh)", data: data.energy_trend.map((e) => e.energy_kwh), borderColor: "#0284c7", fill: true, backgroundColor: "rgba(2,132,199,0.1)" }],
    },
    options: { responsive: true },
  });

  renderChart("chartChargingType", {
    type: "bar",
    data: {
      labels: data.charging_by_type.map((c) => `${c.charger_type} · ${c.session_window}`),
      datasets: [{ label: "Energy Delivered (kWh)", data: data.charging_by_type.map((c) => c.total_kwh), backgroundColor: ["#0284c7", "#38bdf8", "#16a34a", "#d97706"] }],
    },
    options: { responsive: true },
  });
}

async function loadRoutes() {
  const data = await fetchJsonSafe(`/api/routes?${buildQuery(getFilters())}`);
  if (data.routes.length === 0) {
    showBanner("info", "No route operations match the selected filters.");
  } else {
    showBanner(null, "");
  }

  renderChart("chartRouteEff", {
    type: "bar",
    data: {
      labels: data.routes.map((r) => r.route_id),
      datasets: [{ label: "Energy Intensity (kWh/km)", data: data.routes.map((r) => r.kwh_per_km), backgroundColor: "#0284c7" }],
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
  ], data.routes);
}

async function loadMaintenance() {
  const data = await fetchJsonSafe(`/api/maintenance?${buildQuery(getFilters())}`);
  if (data.recent_records.length === 0) {
    showBanner("info", "No maintenance or breakdown records match the selected filters.");
  } else {
    showBanner(null, "");
  }

  renderChart("chartMaintComp", {
    type: "bar",
    data: {
      labels: data.by_component.map((c) => c.component),
      datasets: [{ label: "Incidents", data: data.by_component.map((c) => c.incidents), backgroundColor: "#dc2626" }],
    },
    options: { indexAxis: "y", responsive: true },
  });

  renderChart("chartMaintSev", {
    type: "doughnut",
    data: {
      labels: data.by_severity.map((s) => s.severity),
      datasets: [{ data: data.by_severity.map((s) => s.count), backgroundColor: ["#dc2626", "#d97706", "#0284c7"] }],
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
  ], data.recent_records);
}

async function loadMis() {
  const data = await fetchJsonSafe(`/api/mis?${buildQuery(getFilters())}`);
  if (data.mis_rows.length === 0) {
    showBanner("info", "No MIS rows match the selected filters.");
  } else {
    showBanner(null, "");
  }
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
  ], data.mis_rows);
}

async function loadAlerts() {
  const data = await fetchJsonSafe(`/api/alerts?${buildQuery(getFilters())}`);
  if (data.alerts.length === 0) {
    showBanner("info", "No operational alerts triggered for the selected filters.");
  } else {
    showBanner(null, "");
  }
  renderTable("tableAlerts", [
    { key: "date", label: "Date" },
    { key: "bus_id", label: "Bus" },
    { key: "depot_id", label: "Depot" },
    { key: "route_id", label: "Route" },
    { key: "alert_type", label: "Alert", render: (v) => `<span class="pill pill-danger">${escapeHtml(v)}</span>` },
    { key: "min_soc_pct", label: "Min SoC %" },
    { key: "downtime_hours", label: "Downtime (hrs)" },
    { key: "missed_trips", label: "Missed Trips" },
  ], data.alerts);
}

async function loadVehicle() {
  const filters = getFilters();
  const busSelTop = document.getElementById("busFilter").value;
  const busSelTab = document.getElementById("vehicleTabSelect").value;
  const busId = busSelTop !== "ALL" ? busSelTop : (busSelTab || "EB-001");
  document.getElementById("vehicleTabSelect").value = busId;
  document.getElementById("selectedBusLabel").textContent = busId;

  const qs = buildQuery({ start_date: filters.start_date, end_date: filters.end_date });
  const data = await fetchJsonSafe(`/api/vehicle/${encodeURIComponent(busId)}?${qs}`);
  const s = data.summary;

  if (!s.days_recorded) {
    showBanner("info", `No operational records for ${busId} in the selected date range.`);
  } else {
    showBanner(null, "");
  }

  renderKpis("vehicle-kpis", [
    { label: "Model", value: data.vehicle.model.replace(" (Synthetic)", ""), sub: data.vehicle.registration_no },
    { label: "Depot / Route", value: `${data.vehicle.depot_id} / ${data.vehicle.assigned_route_id}`, sub: data.vehicle.route_name },
    { label: "Availability", value: `${s.availability_pct ?? 0}%`, sub: `Downtime: ${s.downtime_hours ?? 0} hrs` },
    { label: "Total KM", value: Number(s.total_km || 0).toLocaleString(), sub: `Avg: ${s.avg_kwh_per_km ?? 0} kWh/km (${s.days_recorded} days)` },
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
  ], data.history);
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

async function refreshActiveTab() {
  try {
    if (loaders[activeTab]) await loaders[activeTab]();
  } catch (err) {
    showBanner("error", err.message || "Failed to load dashboard data.");
  }
}

async function init() {
  const f = await fetchJsonSafe("/api/filters");

  document.getElementById("startDate").value = f.min_date;
  document.getElementById("endDate").value = f.max_date;

  const depotSel = document.getElementById("depotFilter");
  f.depots.forEach((d) => depotSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(d.depot_id)}">${escapeHtml(d.depot_name)}</option>`));

  const routeSel = document.getElementById("routeFilter");
  f.routes.forEach((r) => routeSel.insertAdjacentHTML("beforeend", `<option value="${escapeHtml(r.route_id)}">${escapeHtml(r.route_id)} — ${escapeHtml(r.route_name)}</option>`));

  const busSel = document.getElementById("busFilter");
  const vehicleTabSel = document.getElementById("vehicleTabSelect");
  f.buses.forEach((b) => {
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
    document.getElementById("startDate").value = f.min_date;
    document.getElementById("endDate").value = f.max_date;
    document.getElementById("depotFilter").value = "ALL";
    document.getElementById("routeFilter").value = "ALL";
    document.getElementById("busFilter").value = "ALL";
    document.getElementById("exportType").value = "operations";
    refreshActiveTab();
  });

  document.getElementById("downloadCsv").addEventListener("click", () => {
    const params = { ...getFilters(), type: document.getElementById("exportType").value };
    window.location.href = `/api/export/csv?${buildQuery(params)}`;
  });

  document.getElementById("themeToggle").addEventListener("click", () => {
    const html = document.documentElement;
    const isDark = html.getAttribute("data-theme") === "dark";
    html.setAttribute("data-theme", isDark ? "light" : "dark");
    document.getElementById("themeToggle").textContent = isDark ? "🌙 Dark Mode" : "☀️ Light Mode";
    refreshActiveTab();
  });

  await refreshActiveTab();
}

init();
