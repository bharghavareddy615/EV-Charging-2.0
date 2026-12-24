# Kavali EV Charging Intelligence — Full-Stack Architecture (React + FastAPI)

This directory contains the migrated, production-oriented **Frontend + Backend** architecture alongside the preserved original Streamlit application (`kavali_ev_charging_intelligence_grid_fixed.py`).

## Architecture Overview

- **`backend/`** — Python + FastAPI REST API wrapping the original XGBoost, TensorFlow LSTM, hybrid ensemble, PuLP 4.0 power allocator, rolling-horizon simulator, and synthetic grid monitor.
- **`frontend/`** — React 18 + Vite + TypeScript + Tailwind CSS + Framer Motion + Recharts + Lucide React dashboard.
- **Original Streamlit App (Preserved):** `kavali_ev_charging_intelligence_grid_fixed.py` and all `.csv` datasets remain intact and runnable.

---

## Local Development

### 1. Start the FastAPI Backend

```powershell
cd "c:\Users\bharg\Desktop\Projects\MyProjects\Data Science\AI_Powered EV Charging\backend"
python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

- API Base URL: `http://localhost:8000/api`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`

### 2. Start the React Frontend

```powershell
cd "c:\Users\bharg\Desktop\Projects\MyProjects\Data Science\AI_Powered EV Charging\frontend"
npm install
npm run dev
```

- Frontend URL: `http://localhost:5173`
- Vite proxies `/api/*` requests to `http://localhost:8000` by default.
- To point to a custom backend URL, copy `frontend/.env.example` to `frontend/.env` and set `VITE_API_BASE_URL`.

---

## Production Build

### Frontend
```powershell
cd frontend
npm run build
```
Outputs optimized static assets to `frontend/dist/`.

### Backend
```powershell
cd backend
uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 1
```
*(Use `--workers 1` when relying on in-memory `DataStore` state and cached ML models, or back `DataStore` with Redis/PostgreSQL for multi-worker deployments.)*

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
| `POST` | `/api/optimization/run` | Simulated grid monitor + PuLP 4.0 power allocation |
| `GET/POST` | `/api/optimization/queue` | List or add EV charging requests |
| `POST` | `/api/optimization/queue/reset` | Restore queue from source CSV |
| `POST` | `/api/optimization/rolling-horizon` | V4 rolling-horizon policy benchmark |
| `POST` | `/api/trip-planner/recommend` | Trip planning & best/fastest station ranking |
| `GET` | `/api/model-info` | Architecture metadata & 7-day chronological validation metrics |

---

## Known Limitations / Notes
- In-memory `DataStore` replaces Streamlit `st.session_state` for single-node deployments; persistent multi-user storage would require a database layer.
- First forecast request trains XGBoost and TensorFlow LSTM (~15–20s on CPU) and caches both models in memory until datasets change.
