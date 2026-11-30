<div align="center">

<!-- Header Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:0c4a6e,50:0284c7,100:0ea5e9&height=210&section=header&text=Ground%20Water%20Level%20Predictor&fontSize=38&fontColor=ffffff&fontAlignY=38&desc=Full-Stack%20Aquifer%20Monitoring%20%26%20OLS%20Forecasting%20Dashboard&descAlignY=58&descSize=16" width="100%" alt="Ground Water Level Predictor Banner" />

<!-- Tech & Project Badges -->
<p align="center">
  <img src="https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Express.js-4.21-000000?style=for-the-badge&logo=express&logoColor=white" alt="Express.js" />
  <img src="https://img.shields.io/badge/MongoDB-Mongoose%208.8-47A248?style=for-the-badge&logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Chart.js-4.x-FF6384?style=for-the-badge&logo=chartdotjs&logoColor=white" alt="Chart.js" />
  <img src="https://img.shields.io/badge/JavaScript-ES6%2B-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Algorithm-Linear%20Regression-0284c7?style=for-the-badge" alt="Linear Regression" />
</p>

<p align="center">
  <strong>Advanced Web Development (Full Stack Development) Project — Lovely Professional University</strong><br/>
  Section <code>K3P24N1</code> • <strong>Group 4</strong> • Submitted to <strong>Komal Gupta</strong>
</p>

<p align="center">
  <a href="#-key-features">Key Features</a> •
  <a href="#-system-architecture">Architecture</a> •
  <a href="#-dashboard-preview">UI Preview</a> •
  <a href="#-rest-api-endpoints">API Docs</a> •
  <a href="#-quick-start">Installation</a>
</p>

</div>

---

## 📌 Project Overview

**Ground Water Level Predictor** is an end-to-end full-stack web application that stores, visualizes, and analyzes historical groundwater depth measurements (**meters below ground level — mbgl**) to forecast future water table levels through an accessible dashboard.

Raw hydrological logs are often difficult for students, local planners, and residents to interpret. This system bridges that gap by pairing a **RESTful Node.js + Express backend** and **MongoDB** persistence with an interactive **Chart.js** analytics interface powered by **Ordinary Least Squares (OLS) Linear Regression**.

---

## ✨ Key Features

| Feature | Description |
| :--- | :--- |
| **📊 Interactive Visual Analytics** | Plots historical groundwater depth as a smooth gradient area chart alongside dashed future projections using **Chart.js**. |
| **📈 OLS Linear Regression Engine** | Fits a least-squares trend line ($y = mx + b$) over chronological station readings to forecast **3, 6, or 12 future periods**. |
| **🚦 Automated Trend Classification** | Automatically labels aquifer behavior as **Depleting** ($m > 0.05$), **Recharging** ($m < -0.05$), or **Stable**. |
| **🗂️ Station-Wise CRUD Management** | Filter analytics by monitoring station, add new historical observations with instant chart recalculation, and delete records. |
| **🛡️ Resilient In-Memory Fallback** | Automatically switches to a pre-seeded sample dataset if local MongoDB is offline so live demos never fail. |

---

## 🏗️ System Architecture

The application follows a **three-tier client–server architecture** separating presentation, RESTful business logic/regression math, and NoSQL persistence:

<div align="center">
  <img src="./docs/architecture.png" alt="Three-Tier System Architecture" width="90%" />
</div>

### How a Prediction Request Flows
1. **Client (`public/app.js`):** Sends asynchronous `fetch()` requests to `/api/readings` and `/api/predict?station=...&steps=...`.
2. **API & Regression Engine (`server.js`):** Sorts station observations chronologically, computes slope ($m$) and intercept ($b$), projects future steps, and clamps outputs to $\ge 0.5\text{ m}$.
3. **Database Layer (`Reading` Model):** Persists validated documents in MongoDB (`groundwater_db.readings`) with automatic initial seeding.

---

## 🖥️ Dashboard Preview

### 1. KPI Summary Cards, Trend Status & Forecast Chart
<div align="center">
  <img src="./docs/dashboard-top.png" alt="Dashboard Top View" width="92%" />
</div>

### 2. Historical Observation Entry & Chronological Data Table
<div align="center">
  <img src="./docs/dashboard-bottom.png" alt="Dashboard Bottom View" width="92%" />
</div>

---

## 🔌 REST API Endpoints

| Method | Endpoint | Query / Body Parameters | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/readings` | `?station=<name>` *(optional)* | Fetch all readings sorted chronologically by year and month |
| `POST` | `/api/readings` | `{ station, year, month, depthMeters }` | Validate and insert a new historical groundwater reading (`201` / `400`) |
| `DELETE` | `/api/readings/:id` | `:id` (MongoDB ObjectId) | Delete a specific reading record by ID |
| `GET` | `/api/predict` | `?station=<name>&steps=<1..24>` | Compute regression slope, trend classification, and future depth forecast |

---

## 📂 Project Structure

```text
groundwater-level-predictor/
├── docs/
│   ├── architecture.png        # Three-tier system architecture diagram
│   ├── dashboard-top.png       # UI screenshot (KPIs + Chart.js forecast)
│   └── dashboard-bottom.png    # UI screenshot (Input form + Data table)
├── public/
│   ├── index.html              # Semantic dashboard layout
│   ├── style.css               # Responsive grid, status pills & card styling
│   └── app.js                  # Fetch API client, DOM updates & Chart.js logic
├── server.js                   # Express server, Mongoose schema & OLS regression
├── package.json                # Dependencies & start script
├── .gitignore                  # Excludes node_modules and .env
└── README.md                   # Project documentation