import re
import numpy as np
import pandas as pd

FEATURES = [
    "hour_sin", "hour_cos", "dow_sin", "dow_cos",
    "month_sin", "month_cos", "dayofyear_sin", "dayofyear_cos",
    "is_weekend", "trend_day",
    "lag_1", "lag_2", "lag_3", "lag_24", "lag_48", "lag_72", "lag_168", "lag_336",
    "roll_mean_3", "roll_mean_6", "roll_mean_24", "roll_mean_72", "roll_mean_168",
    "roll_std_3", "roll_std_6", "roll_std_24", "roll_std_72", "roll_std_168",
    "growth_30d",
]


def extract_station_power(station_row: pd.Series) -> float:
    if "rated_power_kw" in station_row and pd.notnull(station_row["rated_power_kw"]):
        return float(station_row["rated_power_kw"])
    chargers_str = str(station_row.get("chargers", ""))
    match = re.search(r"(\d+(?:\.\d+)?)\s*k[wW]", chargers_str)
    return float(match.group(1)) if match else 50.0


def add_calendar_features(df: pd.DataFrame) -> pd.DataFrame:
    x = df.copy()
    x["timestamp"] = pd.to_datetime(x["date"]) + pd.to_timedelta(x["hour"], unit="h")
    x = x.sort_values("timestamp").reset_index(drop=True)
    x["hour_sin"] = np.sin(2 * np.pi * x.timestamp.dt.hour / 24)
    x["hour_cos"] = np.cos(2 * np.pi * x.timestamp.dt.hour / 24)
    x["dow_sin"] = np.sin(2 * np.pi * x.timestamp.dt.dayofweek / 7)
    x["dow_cos"] = np.cos(2 * np.pi * x.timestamp.dt.dayofweek / 7)
    x["month_sin"] = np.sin(2 * np.pi * (x.timestamp.dt.month - 1) / 12)
    x["month_cos"] = np.cos(2 * np.pi * (x.timestamp.dt.month - 1) / 12)
    x["dayofyear_sin"] = np.sin(2 * np.pi * (x.timestamp.dt.dayofyear - 1) / 365.25)
    x["dayofyear_cos"] = np.cos(2 * np.pi * (x.timestamp.dt.dayofyear - 1) / 365.25)
    x["is_weekend"] = (x.timestamp.dt.dayofweek >= 5).astype(int)
    x["trend_day"] = (x.timestamp.dt.normalize() - x.timestamp.dt.normalize().min()).dt.days.astype(float)
    return x


def make_hourly_station_grid(hourly: pd.DataFrame, stations: pd.DataFrame) -> pd.DataFrame:
    h = hourly.copy()
    h["date"] = pd.to_datetime(h["date"])
    h["hour"] = h["hour"].astype(int)
    h = h.merge(stations[["station_id", "num_chargers"]], on="station_id", how="left")
    for c in ["sessions", "energy_kwh", "busy_min", "num_chargers"]:
        if c in h:
            h[c] = pd.to_numeric(h[c], errors="coerce").fillna(0)
    return add_calendar_features(h)


def aggregate_city(h: pd.DataFrame) -> pd.DataFrame:
    g = h.groupby(["timestamp", "date", "hour"], as_index=False).agg(
        energy_kwh=("energy_kwh", "sum"),
        sessions=("sessions", "sum"),
        busy_min=("busy_min", "sum"),
        active_stations=("station_id", "nunique"),
    )
    g["dayofweek"] = g.timestamp.dt.dayofweek
    g["month"] = g.timestamp.dt.month
    g["dayofyear"] = g.timestamp.dt.dayofyear
    g["is_weekend"] = (g.dayofweek >= 5).astype(int)
    g["hour_sin"] = np.sin(2 * np.pi * g.hour / 24)
    g["hour_cos"] = np.cos(2 * np.pi * g.hour / 24)
    g["dow_sin"] = np.sin(2 * np.pi * g.dayofweek / 7)
    g["dow_cos"] = np.cos(2 * np.pi * g.dayofweek / 7)
    g["month_sin"] = np.sin(2 * np.pi * (g.month - 1) / 12)
    g["month_cos"] = np.cos(2 * np.pi * (g.month - 1) / 12)
    g["dayofyear_sin"] = np.sin(2 * np.pi * (g.dayofyear - 1) / 365.25)
    g["dayofyear_cos"] = np.cos(2 * np.pi * (g.dayofyear - 1) / 365.25)
    g["trend_day"] = (g.date - g.date.min()).dt.days.astype(float)
    return g.sort_values("timestamp").reset_index(drop=True)


def add_lag_features(g: pd.DataFrame) -> pd.DataFrame:
    x = g.copy().sort_values("timestamp").reset_index(drop=True)
    full_idx = pd.date_range(x.timestamp.min().floor("h"), x.timestamp.max().floor("h"), freq="h")
    x = x.set_index("timestamp").reindex(full_idx)
    x.index.name = "timestamp"
    x["date"] = pd.to_datetime(x.index.date)
    x["hour"] = x.index.hour
    x["dayofweek"] = x.index.dayofweek
    x["month"] = x.index.month
    x["dayofyear"] = x.index.dayofyear
    x["is_weekend"] = (x.dayofweek >= 5).astype(int)
    for c in ["energy_kwh", "sessions", "busy_min", "active_stations"]:
        x[c] = x[c].fillna(0)
    x["hour_sin"] = np.sin(2 * np.pi * x.hour / 24)
    x["hour_cos"] = np.cos(2 * np.pi * x.hour / 24)
    x["dow_sin"] = np.sin(2 * np.pi * x.dayofweek / 7)
    x["dow_cos"] = np.cos(2 * np.pi * x.dayofweek / 7)
    x["month_sin"] = np.sin(2 * np.pi * (x.month - 1) / 12)
    x["month_cos"] = np.cos(2 * np.pi * (x.month - 1) / 12)
    x["dayofyear_sin"] = np.sin(2 * np.pi * (x.dayofyear - 1) / 365.25)
    x["dayofyear_cos"] = np.cos(2 * np.pi * (x.dayofyear - 1) / 365.25)
    x["trend_day"] = (x.index.normalize() - x.index.normalize().min()).days.astype(float)
    for lag in [1, 2, 3, 24, 48, 72, 168, 336]:
        x[f"lag_{lag}"] = x.energy_kwh.shift(lag)
    for w in [3, 6, 24, 72, 168]:
        x[f"roll_mean_{w}"] = x.energy_kwh.shift(1).rolling(w).mean()
        x[f"roll_std_{w}"] = x.energy_kwh.shift(1).rolling(w).std()
    x["growth_30d"] = x.energy_kwh.shift(1).rolling(24 * 30, min_periods=24).mean() / (
        x.energy_kwh.shift(1).rolling(24 * 60, min_periods=24).mean().shift(24 * 30) + 1e-6
    )
    x["growth_30d"] = x.growth_30d.replace([np.inf, -np.inf], np.nan).fillna(1.0)
    return x.reset_index()


def event_adjustment(future: pd.DataFrame, events: pd.DataFrame) -> pd.DataFrame:
    out = future.copy()
    out["event_impact_pct"] = 0.0
    out["event_name"] = ""
    if events is None or events.empty:
        return out
    for i, r in out.iterrows():
        d = r.timestamp.date()
        hr = r.timestamp.hour
        hit = events[(events.date == d) & (events.start_hour <= hr) & (events.end_hour >= hr)]
        if len(hit):
            out.at[i, "event_impact_pct"] = hit.impact_pct.sum()
            out.at[i, "event_name"] = ", ".join(hit.event_name.astype(str).tolist())
    return out


def build_future_rows(history: pd.DataFrame, forecast_date: pd.Timestamp, events: pd.DataFrame) -> pd.DataFrame:
    hist = history.copy().sort_values("timestamp").reset_index(drop=True)
    future_times = pd.date_range(pd.Timestamp(forecast_date), periods=24, freq="h")
    work = hist.copy()
    rows = []
    for ts in future_times:
        row = {
            "timestamp": ts,
            "date": ts.normalize(),
            "hour": ts.hour,
            "dayofweek": ts.dayofweek,
            "month": ts.month,
            "dayofyear": ts.dayofyear,
            "is_weekend": int(ts.dayofweek >= 5),
        }
        row["hour_sin"] = np.sin(2 * np.pi * ts.hour / 24)
        row["hour_cos"] = np.cos(2 * np.pi * ts.hour / 24)
        row["dow_sin"] = np.sin(2 * np.pi * ts.dayofweek / 7)
        row["dow_cos"] = np.cos(2 * np.pi * ts.dayofweek / 7)
        row["month_sin"] = np.sin(2 * np.pi * (ts.month - 1) / 12)
        row["month_cos"] = np.cos(2 * np.pi * (ts.month - 1) / 12)
        row["dayofyear_sin"] = np.sin(2 * np.pi * (ts.dayofyear - 1) / 365.25)
        row["dayofyear_cos"] = np.cos(2 * np.pi * (ts.dayofyear - 1) / 365.25)
        row["trend_day"] = (ts.normalize() - hist.timestamp.min().normalize()).days
        for lag in [1, 2, 3, 24, 48, 72, 168, 336]:
            target_ts = ts - pd.Timedelta(hours=lag)
            z = work.loc[work.timestamp == target_ts, "energy_kwh"]
            row[f"lag_{lag}"] = float(z.iloc[-1]) if len(z) else float(work.energy_kwh.tail(24).mean())
        for w in [3, 6, 24, 72, 168]:
            vals = work.loc[work.timestamp < ts, "energy_kwh"].tail(w)
            row[f"roll_mean_{w}"] = float(vals.mean()) if len(vals) else float(work.energy_kwh.mean())
            row[f"roll_std_{w}"] = float(vals.std()) if len(vals) > 1 else 0.0
        vals30 = work.loc[work.timestamp < ts, "energy_kwh"].tail(24 * 30)
        vals60 = work.loc[work.timestamp < ts, "energy_kwh"].tail(24 * 60)
        row["growth_30d"] = float(vals30.mean() / (vals60.mean() + 1e-6)) if len(vals30) else 1.0
        row["growth_30d"] = min(max(row["growth_30d"], 0.6), 1.8)
        rows.append(row)
        work = pd.concat([work, pd.DataFrame([{**row, "energy_kwh": np.nan}])], ignore_index=True)
    return pd.DataFrame(rows)
