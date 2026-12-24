import numpy as np
import pandas as pd
from sklearn.metrics import mean_absolute_error, mean_squared_error

from .features import FEATURES, build_future_rows, event_adjustment
from .xgboost_model import xgb_train, predict_xgb_24h
from .lstm_model import predict_lstm_24h


def rmse(y, p) -> float:
    return float(np.sqrt(mean_squared_error(y, p)))


def mape(y, p) -> float:
    y = np.asarray(y)
    p = np.asarray(p)
    mask = np.abs(y) > 1e-8
    return float(np.mean(np.abs((y[mask] - p[mask]) / y[mask])) * 100) if mask.any() else 0.0


def compute_hybrid_forecast(
    city: pd.DataFrame,
    events: pd.DataFrame,
    forecast_date: pd.Timestamp,
    blend: float,
    xgb_model,
    lstm_bundle,
) -> pd.DataFrame:
    fut = build_future_rows(city, forecast_date, events)
    fut = event_adjustment(fut, events)
    fut["xgb_pred_kwh"] = predict_xgb_24h(xgb_model, fut, FEATURES)
    lstm_pred = predict_lstm_24h(lstm_bundle, city, fut, FEATURES, lookback=48)
    if lstm_pred is None:
        fut["lstm_pred_kwh"] = fut["xgb_pred_kwh"].values
    else:
        fut["lstm_pred_kwh"] = lstm_pred * (1 + fut["event_impact_pct"].values / 100.0)
    fut["forecast_kwh"] = (blend * fut["xgb_pred_kwh"] + (1.0 - blend) * fut["lstm_pred_kwh"]).clip(lower=0)
    return fut


def compute_station_forecasts(
    city_forecast: np.ndarray, hourly_df: pd.DataFrame, station_ids: list[str]
) -> dict[str, np.ndarray]:
    piv = hourly_df.groupby(["hour", "station_id"])["energy_kwh"].mean().unstack(fill_value=0)
    hour_shares = piv.div(piv.sum(axis=1) + 1e-6, axis=0)
    station_forecasts: dict[str, np.ndarray] = {}
    for sid in station_ids:
        if sid in hour_shares.columns:
            shares = [hour_shares.loc[h, sid] if h in hour_shares.index else 0.25 for h in range(len(city_forecast))]
            station_forecasts[sid] = np.array(city_forecast) * np.array(shares)
        else:
            station_forecasts[sid] = np.array(city_forecast) / max(len(station_ids), 1)
    return station_forecasts


def compute_validation_scores(city: pd.DataFrame) -> dict[str, float]:
    cutoff = city.timestamp.max() - pd.Timedelta(days=7)
    tr = city[city.timestamp < cutoff].copy()
    va = city[city.timestamp >= cutoff].copy()
    model = xgb_train(tr, FEATURES)
    px = model.predict(va[list(FEATURES)].replace([np.inf, -np.inf], np.nan).fillna(0))
    return {
        "mae": round(float(mean_absolute_error(va.energy_kwh, px)), 4),
        "rmse": round(rmse(va.energy_kwh, px), 4),
        "mape": round(mape(va.energy_kwh, px), 4),
        "validation_rows": int(len(va)),
    }
