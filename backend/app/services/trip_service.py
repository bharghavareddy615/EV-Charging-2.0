import numpy as np
import pandas as pd

from ..core.dependencies import DataStore
from ..models.features import extract_station_power
from ..models.hybrid_model import compute_hybrid_forecast, compute_station_forecasts
from ..schemas.station import StationRecommendationItem, TripPlannerRequest, TripPlannerResponse
from .forecast_service import parse_forecast_date


def get_congestion_level(utilization: float) -> str:
    if utilization < 0.35:
        return "Low"
    if utilization < 0.70:
        return "Medium"
    return "High"


def estimate_wait_time(utilization: float, num_chargers: int) -> float:
    num_chargers = max(int(num_chargers), 1)
    if utilization < 0.35:
        wait = 5.0
    elif utilization < 0.60:
        wait = 10.0
    elif utilization < 0.80:
        wait = 20.0
    else:
        wait = 30.0
    return round(float(wait / np.sqrt(num_chargers)), 1)


def estimate_charging_time(required_energy_kwh: float, charger_power_kw: float) -> float:
    charger_power_kw = max(float(charger_power_kw), 1.0)
    efficiency = 0.90
    charging_hours = required_energy_kwh / (charger_power_kw * efficiency)
    return round(float(charging_hours * 60), 1)


def recommend_stations(store: DataStore, req: TripPlannerRequest) -> TripPlannerResponse:
    fdate = parse_forecast_date(req.forecast_date)
    fut = store.get_hybrid_forecast(fdate, req.blend)
    station_ids = list(store.stations_df["station_id"].unique())
    station_forecasts = compute_station_forecasts(fut["forecast_kwh"].values, store.hs_df, station_ids)

    recs = []
    for station_id, forecast in station_forecasts.items():
        predicted_energy = float(np.mean(forecast))
        station_rows = store.stations_df[store.stations_df["station_id"] == station_id]
        if len(station_rows) == 0:
            continue
        station = station_rows.iloc[0]
        num_chargers = int(station.get("num_chargers", 1))
        charger_power = extract_station_power(station)
        max_capacity_kwh = max(num_chargers * charger_power, 1.0)
        utilization = float(np.clip(predicted_energy / max_capacity_kwh, 0.05, 0.98))
        congestion = get_congestion_level(utilization)
        wait_min = estimate_wait_time(utilization, num_chargers)
        charge_min = estimate_charging_time(req.required_energy_kwh, charger_power)
        total_time = round(wait_min + charge_min, 1)
        score = float(utilization * 50 + wait_min + charge_min)

        recs.append({
            "station_id": station_id,
            "station_name": str(station.get("station_name", station_id)),
            "area": str(station.get("area", "Kavali")),
            "predicted_energy_kwh": round(predicted_energy, 1),
            "predicted_utilization": round(utilization, 4),
            "congestion": congestion,
            "num_chargers": num_chargers,
            "charger_power_kw": charger_power,
            "estimated_wait_min": wait_min,
            "estimated_charge_min": charge_min,
            "total_time_min": total_time,
            "score": round(score, 2),
        })

    recs.sort(key=lambda r: r["score"])
    items = [StationRecommendationItem(rank=f"#{i+1}", **r) for i, r in enumerate(recs)]
    best_station = items[0] if items else None
    fastest_station = max(items, key=lambda x: x.charger_power_kw) if items else None

    return TripPlannerResponse(
        required_energy_kwh=req.required_energy_kwh,
        forecast_date=fdate.strftime("%Y-%m-%d"),
        best_station=best_station,
        fastest_station=fastest_station,
        recommendations=items,
    )
