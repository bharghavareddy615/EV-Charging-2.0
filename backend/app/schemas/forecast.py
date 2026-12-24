from pydantic import BaseModel, Field


class ForecastHourPoint(BaseModel):
    timestamp: str
    time_label: str
    hour: int
    xgb_pred_kwh: float
    lstm_pred_kwh: float
    forecast_kwh: float
    event_impact_pct: float
    event_name: str


class StationForecastPoint(BaseModel):
    station_id: str
    station_name: str
    peak_hour_label: str
    peak_demand_kwh: float
    hourly_kwh: list[float]
    hours_labels: list[str]


class ForecastResponse(BaseModel):
    forecast_date: str
    forecast_date_formatted: str
    blend_weight: float
    lstm_active: bool
    total_daily_kwh: float
    peak_hour_label: str
    peak_hour_day_label: str
    peak_kwh: float
    avg_hourly_kwh: float
    event_hours_count: int
    hourly_forecast: list[ForecastHourPoint]
    station_forecasts: list[StationForecastPoint]


class ValidationMetrics(BaseModel):
    mae: float
    rmse: float
    mape: float
    validation_rows: int


class ModelInfoResponse(BaseModel):
    primary_model: str
    secondary_model: str
    ensemble_method: str
    target_variable: str
    features: list[str]
    holdout_strategy: str
    tensorflow_available: bool
    pulp_available: bool
    session_records: int
    session_date_min: str | None = None
    session_date_max: str | None = None
    hourly_records: int
    station_count: int
    validation: ValidationMetrics


class CsvUploadResponse(BaseModel):
    dataset_type: str
    rows_loaded: int
    columns: list[str]
    message: str
