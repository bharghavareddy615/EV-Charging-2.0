import numpy as np
import pandas as pd

from ..core.dependencies import DataStore
from ..models.features import FEATURES
from ..models.hybrid_model import compute_hybrid_forecast, compute_station_forecasts
from ..models.lstm_model import TF_OK
from ..optimization.power_allocator import PULP_OK
from ..schemas.forecast import (
    ForecastHourPoint,
    ForecastResponse,
    ModelInfoResponse,
    StationForecastPoint,
    ValidationMetrics,
)


def parse_forecast_date(forecast_date: str | None) -> pd.Timestamp:
    if forecast_date:
        return pd.Timestamp(forecast_date).normalize()
    return pd.Timestamp.today().normalize()


def get_forecast(store: DataStore, forecast_date: str | None = None, blend: float = 0.60) -> ForecastResponse:
    fdate = parse_forecast_date(forecast_date)
    fut = store.get_hybrid_forecast(fdate, blend)
    lstm_bundle = store._lstm_bundle

    station_ids = list(store.stations_df["station_id"].unique())
    st_forecasts = compute_station_forecasts(fut["forecast_kwh"].values, store.hs_df, station_ids)

    total = float(fut["forecast_kwh"].sum())
    peak_idx = int(fut["forecast_kwh"].idxmax())
    peak = fut.loc[peak_idx]
    avg = float(fut["forecast_kwh"].mean())
    event_hours_count = int((fut["event_impact_pct"] != 0).sum())

    hourly_points = [
        ForecastHourPoint(
            timestamp=r["timestamp"].isoformat(),
            time_label=r["timestamp"].strftime("%I:%M %p"),
            hour=int(r["hour"]),
            xgb_pred_kwh=round(float(r["xgb_pred_kwh"]), 2),
            lstm_pred_kwh=round(float(r["lstm_pred_kwh"]), 2),
            forecast_kwh=round(float(r["forecast_kwh"]), 2),
            event_impact_pct=round(float(r["event_impact_pct"]), 2),
            event_name=str(r["event_name"]),
        )
        for _, r in fut.iterrows()
    ]

    hours_labels = [ts.strftime("%I %p") for ts in fut["timestamp"]]
    station_points = []
    for sid in station_ids:
        arr = st_forecasts[sid]
        p_idx = int(np.argmax(arr))
        st_rows = store.stations_df[store.stations_df["station_id"] == sid]
        st_name = str(st_rows.iloc[0]["station_name"]) if len(st_rows) else sid
        station_points.append(
            StationForecastPoint(
                station_id=sid,
                station_name=st_name,
                peak_hour_label=fut["timestamp"].iloc[p_idx].strftime("%I:%M %p"),
                peak_demand_kwh=round(float(arr[p_idx]), 2),
                hourly_kwh=[round(float(v), 2) for v in arr],
                hours_labels=hours_labels,
            )
        )

    return ForecastResponse(
        forecast_date=fdate.strftime("%Y-%m-%d"),
        forecast_date_formatted=fdate.strftime("%A, %d %B %Y"),
        blend_weight=blend,
        lstm_active=lstm_bundle is not None,
        total_daily_kwh=round(total, 2),
        peak_hour_label=peak["timestamp"].strftime("%I:%M %p"),
        peak_hour_day_label=peak["timestamp"].strftime("%A %I:%M %p"),
        peak_kwh=round(float(peak["forecast_kwh"]), 2),
        avg_hourly_kwh=round(avg, 2),
        event_hours_count=event_hours_count,
        hourly_forecast=hourly_points,
        station_forecasts=station_points,
    )


def get_model_info(store: DataStore) -> ModelInfoResponse:
    scores = store.get_validation_scores()
    sess = store.sessions_df
    return ModelInfoResponse(
        primary_model="XGBoost histogram gradient-boosted regression (n_estimators=120, max_depth=6, lr=0.045)",
        secondary_model="Deep LSTM sequence neural network (32 units -> Dropout(0.12) -> 16 units -> Dense(8) -> Dense(1))",
        ensemble_method="Weighted ensemble blending both models with recursive hour-ahead feature generation",
        target_variable="energy_kwh (hourly station-network energy demand)",
        features=FEATURES,
        holdout_strategy="Final 7 historical days chronological holdout split",
        tensorflow_available=TF_OK,
        pulp_available=PULP_OK,
        session_records=int(len(sess)) if sess is not None else 0,
        session_date_min=str(sess["date"].min()) if sess is not None and "date" in sess else None,
        session_date_max=str(sess["date"].max()) if sess is not None and "date" in sess else None,
        hourly_records=int(len(store.hs_df)),
        station_count=int(store.hs_df["station_id"].nunique()),
        validation=ValidationMetrics(**scores),
    )
