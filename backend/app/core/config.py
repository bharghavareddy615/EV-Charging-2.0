import os
from pathlib import Path
from pydantic_settings import BaseSettings


PROJECT_ROOT = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    APP_NAME: str = "Kavali EV Charging Intelligence API"
    APP_VERSION: str = "4.0.0"
    DEBUG: bool = False
    CORS_ORIGINS: list[str] = [
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
        "http://localhost:3000",
    ]
    DATA_DIR: Path = PROJECT_ROOT
    MAX_GRID_CAPACITY_KW: float = 150.0
    DEFAULT_BLEND_WEIGHT: float = 0.60

    @property
    def default_session_path(self) -> Path:
        clean = self.DATA_DIR / "kavali_ev_clean_session_master.csv"
        if clean.exists():
            return clean
        return self.DATA_DIR / "kavali_ev_sessions_synthetic_Oct2025-Sep2026.csv"

    @property
    def default_hourly_path(self) -> Path:
        clean = self.DATA_DIR / "kavali_ev_clean_hourly_forecast.csv"
        if clean.exists():
            return clean
        return self.DATA_DIR / "kavali_ev_hourly_usage_synthetic.csv"

    @property
    def default_stations_path(self) -> Path:
        return self.DATA_DIR / "kavali_ev_stations.csv"

    @property
    def default_events_path(self) -> Path:
        clean = self.DATA_DIR / "kavali_event_scenarios_clean.csv"
        if clean.exists():
            return clean
        return self.DATA_DIR / "events_template.csv"

    @property
    def default_optimization_requests_path(self) -> Path:
        return self.DATA_DIR / "kavali_current_ev_optimization_requests.csv"


settings = Settings()
