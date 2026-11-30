require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

// --- Mongoose Schema & Model ---
const readingSchema = new mongoose.Schema({
  station: { type: String, required: true, trim: true },
  year: { type: Number, required: true },
  month: { type: Number, required: true, min: 1, max: 12 }, // 1 = Jan, 12 = Dec
  depthMeters: { type: Number, required: true }, // Depth below ground level (mbgl)
  createdAt: { type: Date, default: Date.now }
});

const Reading = mongoose.model("Reading", readingSchema);

// --- Fallback Sample Data (used if MongoDB is offline) ---
let useFallback = false;
let fallbackData = [
  { _id: "1", station: "North Block Well", year: 2023, month: 1, depthMeters: 10.2 },
  { _id: "2", station: "North Block Well", year: 2023, month: 4, depthMeters: 11.4 },
  { _id: "3", station: "North Block Well", year: 2023, month: 7, depthMeters: 12.6 },
  { _id: "4", station: "North Block Well", year: 2023, month: 10, depthMeters: 11.1 },
  { _id: "5", station: "North Block Well", year: 2024, month: 1, depthMeters: 11.5 },
  { _id: "6", station: "North Block Well", year: 2024, month: 4, depthMeters: 12.8 },
  { _id: "7", station: "North Block Well", year: 2024, month: 7, depthMeters: 14.0 },
  { _id: "8", station: "North Block Well", year: 2024, month: 10, depthMeters: 12.3 },
  { _id: "9", station: "North Block Well", year: 2025, month: 1, depthMeters: 12.9 },
  { _id: "10", station: "North Block Well", year: 2025, month: 4, depthMeters: 14.2 },
  { _id: "11", station: "North Block Well", year: 2025, month: 7, depthMeters: 15.1 },
  { _id: "12", station: "North Block Well", year: 2025, month: 10, depthMeters: 13.5 }
];

// --- Connect to MongoDB ---
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/groundwater_db";

mongoose
  .connect(MONGO_URI, { serverSelectionTimeoutMS: 2500 })
  .then(async () => {
    console.log("Connected to MongoDB");
    const count = await Reading.countDocuments();
    if (count === 0) {
      await Reading.insertMany(fallbackData.map(({ _id, ...rest }) => rest));
      console.log("Seeded initial groundwater records");
    }
  })
  .catch(() => {
    useFallback = true;
    console.log("MongoDB not detected — running with in-memory sample dataset");
  });

// --- Helper: Linear Regression (y = m*x + b) ---
function predictFutureLevels(sortedReadings, monthsAhead = 6) {
  const n = sortedReadings.length;
  if (n < 2) {
    const lastVal = n === 1 ? sortedReadings[0].depthMeters : 12.0;
    return {
      slopePerStep: 0,
      trend: "Insufficient Data",
      predictions: Array.from({ length: monthsAhead }, (_, i) => ({
        step: i + 1,
        predictedDepth: Number(lastVal.toFixed(2))
      }))
    };
  }

  // x = index (0, 1, 2, ... n-1), y = depthMeters
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    const x = i;
    const y = sortedReadings[i].depthMeters;
    sumX += x;
    sumY += y;
    sumXY += x * y;
    sumXX += x * x;
  }

  const denominator = n * sumXX - sumX * sumX;
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;

  const predictions = [];
  for (let k = 1; k <= monthsAhead; k++) {
    const futureX = n - 1 + k;
    const rawPred = slope * futureX + intercept;
    // Prevent negative depth values
    const clamped = Math.max(0.5, rawPred);
    predictions.push({
      step: k,
      predictedDepth: Number(clamped.toFixed(2))
    });
  }

  let trend = "Stable";
  if (slope > 0.05) trend = "Depleting (Water table getting deeper)";
  else if (slope < -0.05) trend = "Recharging (Water table rising)";

  return {
    slopePerStep: Number(slope.toFixed(4)),
    trend,
    predictions
  };
}

// --- Routes ---

// GET all readings (optional ?station= filter)
app.get("/api/readings", async (req, res) => {
  try {
    const { station } = req.query;
    let rows;

    if (useFallback) {
      rows = station
        ? fallbackData.filter((r) => r.station.toLowerCase() === station.toLowerCase())
        : [...fallbackData];
    } else {
      const filter = station ? { station: new RegExp(`^${station}$`, "i") } : {};
      rows = await Reading.find(filter).lean();
    }

    rows.sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch readings" });
  }
});

// POST a new historical reading
app.post("/api/readings", async (req, res) => {
  try {
    const { station, year, month, depthMeters } = req.body;
    if (!station || !year || !month || depthMeters === undefined) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const parsed = {
      station: String(station).trim(),
      year: Number(year),
      month: Number(month),
      depthMeters: Number(depthMeters)
    };

    if (useFallback) {
      const newDoc = { _id: String(Date.now()), ...parsed };
      fallbackData.push(newDoc);
      return res.status(201).json(newDoc);
    }

    const created = await Reading.create(parsed);
    res.status(201).json(created);
  } catch (err) {
    res.status(500).json({ error: "Failed to save reading" });
  }
});

// DELETE a reading by ID
app.delete("/api/readings/:id", async (req, res) => {
  try {
    const { id } = req.params;
    if (useFallback) {
      fallbackData = fallbackData.filter((r) => r._id !== id);
      return res.json({ message: "Deleted" });
    }
    await Reading.findByIdAndDelete(id);
    res.json({ message: "Deleted" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete reading" });
  }
});

// GET prediction for a station
app.get("/api/predict", async (req, res) => {
  try {
    const { station, steps = 6 } = req.query;
    const monthsAhead = Math.min(Math.max(Number(steps) || 6, 1), 24);

    let rows;
    if (useFallback) {
      rows = station
        ? fallbackData.filter((r) => r.station.toLowerCase() === station.toLowerCase())
        : [...fallbackData];
    } else {
      const filter = station ? { station: new RegExp(`^${station}$`, "i") } : {};
      rows = await Reading.find(filter).lean();
    }

    rows.sort((a, b) => (a.year !== b.year ? a.year - b.year : a.month - b.month));
    const forecast = predictFutureLevels(rows, monthsAhead);

    res.json({
      station: station || "All Stations",
      historicalCount: rows.length,
      ...forecast
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to generate prediction" });
  }
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});