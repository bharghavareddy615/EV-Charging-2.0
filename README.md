# Kavali EV Charging Intelligence

An AI-powered EV charging demand forecasting, intelligent power allocation, and 3D digital twin platform for the Kavali, Andhra Pradesh charging network (`KVL-01` – `KVL-04`).

## Live Deployment

- **Frontend (Netlify):** https://ev-charging-inteligence.netlify.app/
- **Backend API (Render):** https://ev-charging-2-0.onrender.com
- **API Docs (Swagger UI):** https://ev-charging-2-0.onrender.com/docs

---

## Architecture Overview

- **`frontend/`** — React + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts + Three.js / React Three Fiber (`@react-three/fiber`, `@react-three/drei`) 3D Geographic Digital Twin, styled with a responsive Cream + Sage Green Swiss energy-tech UI (desktop rail + mobile bottom navigation).
- **`backend/`** — Python 3.12 + FastAPI REST API wrapping the preserved ML & optimization engine:
  - **XGBoost** histogram gradient-boosted regression (`n_estimators=120`, `max_depth=6`, `lr=0.045`)
  - **TensorFlow LSTM** sequence neural network (`32 -> Dropout(0.12) -> 16 -> Dense(8) -> Dense(1)`)
  - **Hybrid Ensemble** blending XGBoost and LSTM with recursive 24-hour feature generation
  - **PuLP 4.0 Optimizer** & V4 rolling-horizon simulator for priority- and urgency-aware EV power allocation
  - **Pre-trained Default Artifacts (`backend/app/data/`)** for instant startup and low-memory free-tier inference (`scripts/pretrain_models.py`)
- **Preserved Streamlit Apps & Datasets** — Original Streamlit source (`kavali_ev_charging_intelligence_grid_fixed.py`, `app.py`, `ev_charging_app_v4.py`) and `.csv` datasets remain intact and independently runnable.

---

## Application Views

1. **Overview** — Demand KPIs, interactive 3D Geographic Energy Network (`KVL-01`–`KVL-04`), AI-grounded insights, Actual vs. Predicted 24h demand, Hybrid/XGBoost/LSTM comparison, and station distribution.
2. **Power Allocation** — Station selection, grid capacity & headroom monitoring, EV queue management (add/remove/reset), PuLP 4.0 optimization results, V4 rolling-horizon benchmark, and **Trip Planner** station recommendations.
3. **24-Hour Forecast** — Full-day Hybrid, XGBoost, and LSTM curves, station-level demand breakdown, event impact, and hour-by-hour forecast table.
4. **Charging Stations** — Station specs, charger ratings, historical daily trajectories, and per-station 24h forecasts.
5. **Historical Analytics** — Peak day & monthly energy trends, average sessions/day, and Hour × Day-of-Week demand heatmap.
6. **Model & Methodology** — XGBoost, LSTM, Hybrid ensemble, 29 engineered features, PuLP 4.0 formulation, and 7-day chronological holdout validation metrics (MAE, RMSE, MAPE).

---

## Local Development

### 1. Start the FastAPI Backend

```bash
cd backend
pip install -r requirements.txt
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- API Base URL: `http://localhost:8000/api`
- OpenAPI Docs: `http://localhost:8000/docs`

### 2. Start the React Frontend

```bash
cd frontend
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Vite proxies `/api/*` requests to `http://localhost:8000` by default.
- For a custom backend URL, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL`.

---

## Production Build & Deployment

- **Frontend (`netlify.toml`):** Base directory `frontend`, build command `npm run build`, publish directory `frontend/dist`, environment variable `VITE_API_BASE_URL`.
- **Backend (`render.yaml`):** Python `3.12.10`, build command `pip install --upgrade pip && pip install -r backend/requirements.txt`, start command `cd backend && uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1`, health check `/api/health`, and `CORS_ORIGINS` set to the deployed frontend origin.
- **Pre-training Default Artifacts:** Run `python scripts/pretrain_models.py` inside `backend/` after updating default CSVs to regenerate `xgb_default.joblib`, `lstm_default.keras`, `lstm_scalers.joblib`, `validation_default.json`, and `default_data_hash.txt`.

*(See [DEPLOYMENT.md](DEPLOYMENT.md) for detailed deployment steps.)*

---

## API Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/forecast` | 24h Hybrid/XGBoost/LSTM + station-level forecast |
| `POST` | `/api/data/upload` | Upload & validate custom CSV (`hourly`, `stations`, `sessions`, `events`, `ev_requests`) |
| `GET` | `/api/stations` | Station summary metrics & hardware specs |
| `GET` | `/api/stations/{id}/history` | Historical daily trajectory for a station |
| `GET` | `/api/analytics` | City daily/monthly demand & hour×DOW heatmap |
| `POST` | `/api/optimization/run` | Grid monitor + PuLP 4.0 power allocation |
| `GET/POST` | `/api/optimization/queue` | List or add EV charging requests |
| `POST` | `/api/optimization/queue/reset` | Restore queue from source CSV |
| `POST` | `/api/optimization/rolling-horizon` | V4 rolling-horizon policy benchmark |
| `POST` | `/api/trip-planner/recommend` | Trip planning & best/fastest station ranking |
| `GET` | `/api/model-info` | Architecture metadata & 7-day chronological validation metrics |

---

## Notes & Limitations

- **Synthetic & Historical Data:** Station demand histories and grid load simulations are based on project CSV datasets (`kavali_ev_hourly_usage_synthetic.csv`, `kavali_ev_sessions_synthetic_Oct2025-Sep2026.csv`, `kavali_ev_stations.csv`), not live hardware telemetry.
- **In-Memory State:** `DataStore` caches models and EV queue state in memory for single-worker deployments (`--workers 1`); multi-worker or persistent deployments should add a database/cache layer.
- **Free-Tier Cold Starts:** On Render Free (512 MB RAM / 0.1 CPU), the first `/api/forecast` call after a cold start takes ~45s to load TensorFlow and run inference before being cached.
