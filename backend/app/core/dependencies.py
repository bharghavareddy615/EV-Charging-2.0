import hashlib
import io
import json
import logging
from pathlib import Path
import joblib
import pandas as pd

from .config import settings
from ..models.features import (
    FEATURES,
    extract_station_power,
    make_hourly_station_grid,
    aggregate_city,
    add_lag_features,
)
from ..models.xgboost_model import xgb_train
from ..models.lstm_model import TF_OK, load_model, train_lstm
from ..models.hybrid_model import compute_hybrid_forecast, compute_validation_scores

logger = logging.getLogger("kavali_ev")
ARTIFACTS_DIR = Path(__file__).resolve().parents[1] / "data"


class DataStore:
    """In-memory state & model cache replacing Streamlit session_state and @st.cache_*."""

    def __init__(self) -> None:
        self.hourly_raw: pd.DataFrame | None = None
        self.stations_raw: pd.DataFrame | None = None
        self.sessions_df: pd.DataFrame | None = None
        self.events_df: pd.DataFrame = pd.DataFrame(
            columns=["date", "event_name", "event_type", "impact_pct", "start_hour", "end_hour"]
        )
        self.ev_requests_default: pd.DataFrame = pd.DataFrame()
        self.ev_requests_queue: pd.DataFrame = pd.DataFrame()

        self.hs_df: pd.DataFrame | None = None
        self.city_df: pd.DataFrame | None = None
        self.stations_df: pd.DataFrame | None = None

        self._data_hash: str | None = None
        self._events_hash: str | None = None
        self._xgb_model = None
        self._lstm_bundle = None
        self._validation_cache: dict | None = None
        self._forecast_cache: dict[tuple[str, str, str], pd.DataFrame] = {}

    def load_defaults(self) -> None:
        if settings.default_hourly_path.exists():
            self.hourly_raw = pd.read_csv(settings.default_hourly_path)
        if settings.default_stations_path.exists():
            self.stations_raw = pd.read_csv(settings.default_stations_path)
        if settings.default_session_path.exists():
            self.sessions_df = pd.read_csv(settings.default_session_path)
        if settings.default_events_path.exists():
            self.events_df = self._parse_events(pd.read_csv(settings.default_events_path))
        if settings.default_optimization_requests_path.exists():
            self.ev_requests_default = pd.read_csv(settings.default_optimization_requests_path)
        else:
            self.ev_requests_default = pd.DataFrame(
                columns=[
                    "station_id", "ev_id", "vehicle_model", "battery_capacity_kwh",
                    "current_soc", "target_soc", "max_charging_power_kw",
                    "remaining_time_hours", "priority_tier", "priority_score",
                ]
            )
        self.ev_requests_queue = self.ev_requests_default.copy()
        self._events_hash = hashlib.sha256(self.events_df.to_csv(index=False, lineterminator="\n").encode()).hexdigest()
        self._rebuild_prepared()

    @staticmethod
    def _parse_events(df: pd.DataFrame) -> pd.DataFrame:
        required = ["date", "event_name", "impact_pct"]
        for c in required:
            if c not in df.columns:
                raise ValueError(f"Events CSV needs column: {c}")
        e = df.copy()
        e["date"] = pd.to_datetime(e["date"]).dt.date
        if "start_hour" not in e:
            e["start_hour"] = 0
        if "end_hour" not in e:
            e["end_hour"] = 23
        if "event_type" not in e:
            e["event_type"] = "General"
        e["impact_pct"] = pd.to_numeric(e["impact_pct"], errors="coerce").fillna(0)
        return e

    def _rebuild_prepared(self) -> None:
        if self.hourly_raw is None or self.stations_raw is None:
            raise RuntimeError("Hourly usage CSV and Station CSV are required.")
        s = self.stations_raw.copy()
        s["rated_power_kw"] = s.apply(extract_station_power, axis=1)
        hs = make_hourly_station_grid(self.hourly_raw, s)
        city = aggregate_city(hs)
        city = add_lag_features(city)

        self.hs_df = hs
        self.city_df = city
        self.stations_df = s

        sig = hashlib.sha256(
            (self.hourly_raw.to_csv(index=False, lineterminator="\n") + self.stations_raw.to_csv(index=False, lineterminator="\n")).encode()
        ).hexdigest()
        if sig != self._data_hash:
            self._data_hash = sig
            self._xgb_model = None
            self._lstm_bundle = None
            self._validation_cache = None
            self._forecast_cache.clear()

    def _has_matching_artifacts(self) -> bool:
        hash_file = ARTIFACTS_DIR / "default_data_hash.txt"
        if not hash_file.exists() or not self._data_hash:
            return False
        return hash_file.read_text(encoding="utf-8").strip() == self._data_hash

    def get_xgb_model(self):
        if self._xgb_model is None:
            xgb_path = ARTIFACTS_DIR / "xgb_default.joblib"
            if self._has_matching_artifacts() and xgb_path.exists():
                logger.info("Loading pre-trained XGBoost artifact...")
                self._xgb_model = joblib.load(xgb_path)
            else:
                logger.info("Training XGBoost model...")
                self._xgb_model = xgb_train(self.city_df, FEATURES)
        return self._xgb_model

    def get_lstm_bundle(self):
        if self._lstm_bundle is None:
            lstm_path = ARTIFACTS_DIR / "lstm_default.keras"
            scalers_path = ARTIFACTS_DIR / "lstm_scalers.joblib"
            if TF_OK and load_model is not None and self._has_matching_artifacts() and lstm_path.exists() and scalers_path.exists():
                logger.info("Loading pre-trained LSTM artifact...")
                model = load_model(lstm_path)
                scaler_x, scaler_y = joblib.load(scalers_path)
                self._lstm_bundle = (model, scaler_x, scaler_y)
            else:
                logger.info("Training LSTM model...")
                self._lstm_bundle = train_lstm(self.city_df, FEATURES, lookback=48, epochs=4)
        return self._lstm_bundle

    def get_hybrid_forecast(self, forecast_date: pd.Timestamp, blend: float) -> pd.DataFrame:
        key = (self._data_hash or "", self._events_hash or "", forecast_date.strftime("%Y-%m-%d"))
        if key not in self._forecast_cache:
            base = compute_hybrid_forecast(
                city=self.city_df,
                events=self.events_df,
                forecast_date=forecast_date,
                blend=blend,
                xgb_model=self.get_xgb_model(),
                lstm_bundle=self.get_lstm_bundle(),
            )
            self._forecast_cache[key] = base
        fut = self._forecast_cache[key].copy()
        fut["forecast_kwh"] = (blend * fut["xgb_pred_kwh"] + (1.0 - blend) * fut["lstm_pred_kwh"]).clip(lower=0)
        return fut

    def get_validation_scores(self) -> dict:
        if self._validation_cache is None:
            val_path = ARTIFACTS_DIR / "validation_default.json"
            if self._has_matching_artifacts() and val_path.exists():
                self._validation_cache = json.loads(val_path.read_text(encoding="utf-8"))
            else:
                self._validation_cache = compute_validation_scores(self.city_df)
        return self._validation_cache

    def update_dataset(self, dataset_type: str, content: bytes) -> tuple[int, list[str]]:
        df = pd.read_csv(io.BytesIO(content))
        if dataset_type == "hourly":
            for col in ["station_id", "date", "hour", "energy_kwh"]:
                if col not in df.columns:
                    raise ValueError(f"Hourly CSV missing required column: {col}")
            self.hourly_raw = df
            self._rebuild_prepared()
        elif dataset_type == "stations":
            for col in ["station_id", "station_name"]:
                if col not in df.columns:
                    raise ValueError(f"Stations CSV missing required column: {col}")
            self.stations_raw = df
            self._rebuild_prepared()
        elif dataset_type == "sessions":
            if "date" not in df.columns or "energy_kwh" not in df.columns:
                raise ValueError("Sessions CSV missing required columns: date, energy_kwh")
            self.sessions_df = df
        elif dataset_type == "events":
            self.events_df = self._parse_events(df)
            self._events_hash = hashlib.sha256(self.events_df.to_csv(index=False, lineterminator="\n").encode()).hexdigest()
            self._forecast_cache.clear()
        elif dataset_type == "ev_requests":
            if "station_id" not in df.columns:
                raise ValueError("EV Requests CSV missing required column: station_id")
            self.ev_requests_default = df.copy()
            self.ev_requests_queue = df.copy()
        else:
            raise ValueError(f"Unknown dataset_type: {dataset_type}")
        return len(df), list(df.columns)


store = DataStore()


def get_store() -> DataStore:
    if store.city_df is None:
        store.load_defaults()
    return store
