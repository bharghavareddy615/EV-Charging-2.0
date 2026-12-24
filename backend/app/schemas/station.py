from pydantic import BaseModel, Field


class StationSummaryItem(BaseModel):
    station_id: str
    station_name: str
    area: str
    num_chargers: int
    chargers: str
    rated_power_kw: float
    source_note: str
    total_energy_kwh: float
    avg_daily_kwh: float
    total_sessions: int
    avg_busy_min: float


class StationHistoryPoint(BaseModel):
    date: str
    energy_kwh: float
    sessions: int
    busy_min: float


class StationRecommendationItem(BaseModel):
    rank: str
    station_id: str
    station_name: str
    area: str
    predicted_energy_kwh: float
    predicted_utilization: float
    congestion: str
    num_chargers: int
    charger_power_kw: float
    estimated_wait_min: float
    estimated_charge_min: float
    total_time_min: float
    score: float


class TripPlannerRequest(BaseModel):
    required_energy_kwh: float = Field(default=20.0, ge=5.0, le=100.0)
    forecast_date: str | None = None
    blend: float = Field(default=0.60, ge=0.0, le=1.0)


class TripPlannerResponse(BaseModel):
    required_energy_kwh: float
    forecast_date: str
    best_station: StationRecommendationItem | None = None
    fastest_station: StationRecommendationItem | None = None
    recommendations: list[StationRecommendationItem]
