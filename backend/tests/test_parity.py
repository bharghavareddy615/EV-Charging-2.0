import io
import pandas as pd
import numpy as np
from fastapi.testclient import TestClient

from app.main import app
from app.core.dependencies import store
from app.models.features import FEATURES
from app.optimization.power_allocator import optimize_charging_power_allocation


def test_all_endpoints_and_parity():
    with TestClient(app) as client:
        # 1. Health & Stations
        assert client.get("/api/health").status_code == 200
        stations = client.get("/api/stations").json()
        assert len(stations) == 4
        first_sid = stations[0]["station_id"]

        # 2. Station history & Analytics
        hist = client.get(f"/api/stations/{first_sid}/history")
        assert hist.status_code == 200
        assert len(hist.json()) > 100

        analytics = client.get("/api/analytics")
        assert analytics.status_code == 200
        adata = analytics.json()
        assert "kpis" in adata and len(adata["daily"]) > 100 and len(adata["heatmap"]["hours"]) == 24

        # 3. Model Info & Validation Metrics
        minfo = client.get("/api/model-info").json()
        assert len(minfo["features"]) == len(FEATURES) == 29
        assert minfo["validation"]["mae"] > 0
        assert minfo["validation"]["rmse"] > 0

        # 4. 24-Hour Forecast
        fc = client.get("/api/forecast?forecast_date=2026-10-01&blend=0.6").json()
        assert len(fc["hourly_forecast"]) == 24
        assert abs(fc["total_daily_kwh"] - sum(h["forecast_kwh"] for h in fc["hourly_forecast"])) < 0.5
        assert len(fc["station_forecasts"]) == 4

        # 5. Trip Planner
        tp = client.post("/api/trip-planner/recommend", json={
            "required_energy_kwh": 20.0,
            "forecast_date": "2026-10-01",
            "blend": 0.6,
        }).json()
        assert tp["best_station"] is not None
        assert len(tp["recommendations"]) == 4

        # 6. Queue Add + PuLP Optimization Parity + V4 Rolling Horizon + Reset
        ev_payload = {
            "station_id": "KVL-01",
            "ev_id": "EV-PARITY-01",
            "vehicle_model": "Tata Nexon EV",
            "battery_capacity_kwh": 40.5,
            "current_soc": 20.0,
            "target_soc": 80.0,
            "max_charging_power_kw": 50.0,
            "remaining_time_hours": 1.0,
            "priority_tier": "High",
        }
        assert client.post("/api/optimization/queue", json=ev_payload).status_code == 200
        # Duplicate rejected
        assert client.post("/api/optimization/queue", json=ev_payload).status_code == 409

        ev_payload_2 = {
            "station_id": "KVL-01",
            "ev_id": "EV-PARITY-02",
            "vehicle_model": "MG ZS EV",
            "battery_capacity_kwh": 50.0,
            "current_soc": 45.0,
            "target_soc": 80.0,
            "max_charging_power_kw": 50.0,
            "remaining_time_hours": 2.0,
            "priority_tier": "Normal",
        }
        assert client.post("/api/optimization/queue", json=ev_payload_2).status_code == 200

        opt = client.post("/api/optimization/run", json={
            "station_id": "KVL-01",
            "forecast_date": "2026-10-01",
            "blend": 0.6,
            "headroom_mode": "manual",
            "headroom_override_kw": 50.0,
        }).json()
        assert opt["is_optimal"] is True
        assert opt["total_allocated_kw"] <= 50.0 + 1e-6
        assert len(opt["allocations"]) >= 2
        # Verify non-starvation (both EVs receive > 0 kW)
        assert all(a["allocated_power_kw"] > 0 for a in opt["allocations"])

        # Direct function parity check
        direct = optimize_charging_power_allocation(
            station_id="KVL-01",
            ev_requests_df=store.ev_requests_queue,
            station_capacity_kw=opt["station_capacity_kw"],
            forecasted_demand_kwh=opt["forecasted_demand_kwh"],
            headroom_override_kw=50.0,
        )
        assert abs(direct["total_allocated_kw"] - opt["total_allocated_kw"]) < 1e-4

        # V4 Rolling Horizon
        v4 = client.post("/api/optimization/rolling-horizon", json={
            "station_id": "KVL-01",
            "usable_power_kw": 50.0,
            "horizon_hours": 4.0,
            "interval_minutes": 15,
            "include_test_arrival": True,
        }).json()
        assert len(v4["summaries"]) == 3

        # Delete EV from queue
        del_res = client.delete("/api/optimization/queue/KVL-01/EV-PARITY-02")
        assert del_res.status_code == 200
        assert client.delete("/api/optimization/queue/KVL-01/EV-DOES-NOT-EXIST").status_code == 404

        # Blend cache parity check (0.0 vs 1.0)
        fc_xgb_only = client.get("/api/forecast?forecast_date=2026-10-01&blend=1.0").json()
        assert abs(fc_xgb_only["hourly_forecast"][0]["forecast_kwh"] - fc_xgb_only["hourly_forecast"][0]["xgb_pred_kwh"]) < 0.05

        # Reset Queue
        assert client.post("/api/optimization/queue/reset").status_code == 200

        # Invalid station check
        assert client.get("/api/stations/UNKNOWN-99/history").status_code == 404

        # 7. CSV Upload Validation
        bad_csv = io.BytesIO(b"wrong_col\n123\n")
        r_bad = client.post("/api/data/upload", data={"dataset_type": "stations"}, files={"file": ("bad.csv", bad_csv, "text/csv")})
        assert r_bad.status_code == 400
