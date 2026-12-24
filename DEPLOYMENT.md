# Kavali EV Charging Intelligence — Production Deployment Guide

This guide covers deploying the separated **React + Vite + TypeScript** frontend to **Netlify** and the **Python + FastAPI** backend to **Render**, plus an optional standalone **Hugging Face Spaces** ML demo plan.

---

## 1. Backend Deployment — Render

### Service Configuration
- **Repository:** `https://github.com/bharghavareddy615/EV-Charging-2.0.git` (`main` branch)
- **Root Directory:** `backend`
- **Runtime:** Python `3.12.10`
- **Build Command:**
  ```bash
  pip install --upgrade pip && pip install -r requirements.txt
  ```
- **Start Command:**
  ```bash
  uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1
  ```
- **Health Check Path:** `/api/health`
- **Blueprint File:** [backend/render.yaml](backend/render.yaml)

> **Why `--workers 1`?** `DataStore` caches trained XGBoost/LSTM models, 24h forecast outputs, and the active EV queue in memory. Single-worker mode keeps state consistent without requiring Redis/PostgreSQL.
> **Memory Note:** TensorFlow (`tensorflow>=2.16`) + XGBoost + PuLP requires at least **1–2 GB RAM** (Render Starter or Standard plan recommended; if deploying on 512 MB free tier, remove `tensorflow` from `requirements.txt` so the backend automatically uses the built-in XGBoost fallback).

### Required Backend Environment Variables
| Variable | Example Value | Purpose |
|---|---|---|
| `PYTHON_VERSION` | `3.12.10` | Matches tested Python 3.12 runtime |
| `DEBUG` | `false` | Disables debug mode in production |
| `CORS_ORIGINS` | `["https://your-site.netlify.app"]` | JSON array of allowed Netlify origin(s) |
| `MAX_GRID_CAPACITY_KW` | `150.0` | Simulated grid ceiling for monitor |

### Dataset & Path Portability
- `backend/app/core/config.py` resolves `PROJECT_ROOT = Path(__file__).resolve().parents[3]` (the repository root containing `kavali_ev_*.csv`). No Windows-specific paths are used.
- Missing optional CSVs (`kavali_event_scenarios_clean.csv`, `kavali_current_ev_optimization_requests.csv`) are handled gracefully with empty DataFrames.

---

## 2. Frontend Deployment — Netlify

### Build Settings
- **Base Directory:** `frontend`
- **Build Command:** `npm run build`
- **Publish Directory:** `frontend/dist`
- **Config File:** [frontend/netlify.toml](frontend/netlify.toml) (includes SPA `/* -> /index.html 200` redirect)

### Required Frontend Environment Variables
| Variable | Example Value | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `https://kavali-ev-intelligence-api.onrender.com/api` | Points production React app to Render FastAPI |

> **No Localhost in Production:** `frontend/src/services/api.ts` reads `import.meta.env.VITE_API_BASE_URL` (falling back to `/api` only for Vite's local dev proxy).

---

## 3. Post-Deployment Verification Checklist
1. **Backend Health:** `GET https://<render-url>/api/health` → `{"status":"ok","service":"Kavali EV Charging Intelligence API","version":"4.0.0"}`.
2. **Swagger Docs:** `https://<render-url>/docs`.
3. **CORS:** Update `CORS_ORIGINS` on Render with your exact `https://<site>.netlify.app` URL and redeploy.
4. **End-to-End UI Check:**
   - **Network Overview:** Verify 3D Digital Twin renders (`KVL-01`–`KVL-04`), KPIs populate, and charts render.
   - **Power Allocation:** Run PuLP optimization, add/remove an EV, and run V4 rolling-horizon benchmark.
   - **24-Hour Forecast / Stations / Analytics / Model & Methodology:** Confirm all routes load without browser console or CORS errors.
   - **CSV Upload:** Test uploading a valid/invalid CSV via Sidebar → Advanced / Model Settings.

---

## 4. Optional Standalone ML Demo — Hugging Face Spaces
If you want a standalone public ML/Streamlit demo without duplicating the production FastAPI backend:
1. Create a **Streamlit** Space on Hugging Face Spaces.
2. Upload the preserved `kavali_ev_charging_intelligence_grid_fixed.py` (renamed to `app.py` in the Space), `requirements.txt`, and the three `kavali_ev_*.csv` files.
3. Keep the main production React + FastAPI architecture on Netlify + Render separate.
