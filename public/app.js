const API_BASE = "/api";

const stationFilter = document.getElementById("stationFilter");
const stepsSelect = document.getElementById("stepsSelect");
const trendBadge = document.getElementById("trendBadge");
const trendPill = document.getElementById("trendPill");
const latestDepthKpi = document.getElementById("latestDepthKpi");
const latestDateKpi = document.getElementById("latestDateKpi");
const nextPredKpi = document.getElementById("nextPredKpi");
const totalCountKpi = document.getElementById("totalCountKpi");
const readingForm = document.getElementById("readingForm");
const readingsTableBody = document.getElementById("readingsTableBody");
const ctx = document.getElementById("waterChart").getContext("2d");

let chartInstance = null;

const MONTH_NAMES = [
  "", "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

function formatLabel(year, month) {
  return `${MONTH_NAMES[month] || month} ${year}`;
}

function getNextLabel(lastYear, lastMonth, step) {
  const totalMonths = lastYear * 12 + (lastMonth - 1) + step;
  const y = Math.floor(totalMonths / 12);
  const m = (totalMonths % 12) + 1;
  return `${MONTH_NAMES[m]} ${y} (Pred)`;
}

async function refreshDashboard() {
  const selectedStation = stationFilter.value;
  const steps = stepsSelect.value;

  const queryStation = selectedStation ? `?station=${encodeURIComponent(selectedStation)}` : "";
  const queryPredict = `?steps=${steps}${selectedStation ? `&station=${encodeURIComponent(selectedStation)}` : ""}`;

  const [readingsRes, predictRes] = await Promise.all([
    fetch(`${API_BASE}/readings${queryStation}`),
    fetch(`${API_BASE}/predict${queryPredict}`)
  ]);

  const readings = await readingsRes.json();
  const predictionData = await predictRes.json();

  updateStatusAndKpis(readings, predictionData);
  populateStationDropdown(selectedStation);
  renderTable(readings);
  renderChart(readings, predictionData.predictions || []);
}

function updateStatusAndKpis(readings, predictionData) {
  const trendText = predictionData.trend || "Stable";
  trendBadge.textContent = trendText;

  trendPill.classList.remove("depleting", "recharging");
  if (trendText.toLowerCase().includes("depleting")) {
    trendPill.classList.add("depleting");
  } else if (trendText.toLowerCase().includes("recharging")) {
    trendPill.classList.add("recharging");
  }

  totalCountKpi.textContent = readings.length;

  if (readings.length > 0) {
    const latest = readings[readings.length - 1];
    latestDepthKpi.textContent = `${Number(latest.depthMeters).toFixed(2)} m`;
    latestDateKpi.textContent = `${latest.station} • ${formatLabel(latest.year, latest.month)}`;
  } else {
    latestDepthKpi.textContent = "-- m";
    latestDateKpi.textContent = "No records yet";
  }

  const preds = predictionData.predictions || [];
  nextPredKpi.textContent = preds.length > 0 ? `${Number(preds[0].predictedDepth).toFixed(2)} m` : "-- m";
}

function populateStationDropdown(previouslySelected) {
  fetch(`${API_BASE}/readings`)
    .then((r) => r.json())
    .then((allRows) => {
      const stations = [...new Set(allRows.map((row) => row.station))];
      stationFilter.innerHTML = `<option value="">All Stations</option>`;
      stations.forEach((st) => {
        const opt = document.createElement("option");
        opt.value = st;
        opt.textContent = st;
        if (st === previouslySelected) opt.selected = true;
        stationFilter.appendChild(opt);
      });
    });
}

function renderTable(readings) {
  readingsTableBody.innerHTML = "";
  if (readings.length === 0) {
    readingsTableBody.innerHTML = `<tr><td colspan="4">No readings available. Add one on the left!</td></tr>`;
    return;
  }

  readings.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><strong>${r.station}</strong></td>
      <td>${formatLabel(r.year, r.month)}</td>
      <td><span class="depth-chip">${Number(r.depthMeters).toFixed(2)} m</span></td>
      <td><button class="btn-delete" onclick="deleteReading('${r._id}')">Delete</button></td>
    `;
    readingsTableBody.appendChild(tr);
  });
}

function renderChart(readings, predictions) {
  const histLabels = readings.map((r) => formatLabel(r.year, r.month));
  const histValues = readings.map((r) => Number(r.depthMeters));

  const lastRow = readings[readings.length - 1] || { year: 2026, month: 1 };
  const predLabels = predictions.map((p) => getNextLabel(lastRow.year, lastRow.month, p.step));
  const predValues = predictions.map((p) => Number(p.predictedDepth));

  const labels = [...histLabels, ...predLabels];
  const historicalSeries = [...histValues, ...Array(predValues.length).fill(null)];

  const lastHistVal = histValues.length ? histValues[histValues.length - 1] : null;
  const predictedSeries = [
    ...Array(Math.max(histValues.length - 1, 0)).fill(null),
    ...(lastHistVal !== null ? [lastHistVal] : []),
    ...predValues
  ];

  // Smooth gradient fill under historical line
  const gradient = ctx.createLinearGradient(0, 0, 0, 300);
  gradient.addColorStop(0, "rgba(2, 132, 199, 0.28)");
  gradient.addColorStop(1, "rgba(2, 132, 199, 0.0)");

  if (chartInstance) {
    chartInstance.destroy();
  }

  chartInstance = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Historical Depth (m)",
          data: historicalSeries,
          borderColor: "#0284c7",
          backgroundColor: gradient,
          fill: true,
          pointBackgroundColor: "#0284c7",
          pointRadius: 4,
          pointHoverRadius: 6,
          borderWidth: 2.8,
          tension: 0.3,
          spanGaps: false
        },
        {
          label: "Predicted Depth (m)",
          data: predictedSeries,
          borderColor: "#ea580c",
          backgroundColor: "rgba(234, 88, 12, 0.1)",
          pointBackgroundColor: "#ea580c",
          pointRadius: 4,
          pointHoverRadius: 6,
          borderDash: [6, 6],
          borderWidth: 2.8,
          tension: 0.25,
          spanGaps: false
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: "top",
          labels: { usePointStyle: true, padding: 18 }
        }
      },
      scales: {
        x: {
          grid: { display: false }
        },
        y: {
          title: {
            display: true,
            text: "Depth Below Ground (meters)"
          },
          grid: { color: "#f1f5f9" }
        }
      }
    }
  });
}

async function deleteReading(id) {
  await fetch(`${API_BASE}/readings/${id}`, { method: "DELETE" });
  refreshDashboard();
}

readingForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    station: document.getElementById("stationInput").value,
    year: document.getElementById("yearInput").value,
    month: document.getElementById("monthInput").value,
    depthMeters: document.getElementById("depthInput").value
  };

  await fetch(`${API_BASE}/readings`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  readingForm.reset();
  refreshDashboard();
});

stationFilter.addEventListener("change", refreshDashboard);
stepsSelect.addEventListener("change", refreshDashboard);

refreshDashboard();