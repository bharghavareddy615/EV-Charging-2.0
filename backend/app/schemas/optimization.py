from pydantic import BaseModel, Field


class EvRequestItem(BaseModel):
    station_id: str
    ev_id: str
    vehicle_model: str = "EV"
    battery_capacity_kwh: float = Field(default=50.0, ge=0.1, le=300.0)
    current_soc: float = Field(default=20.0, ge=0.0, le=100.0)
    target_soc: float = Field(default=80.0, ge=0.0, le=100.0)
    max_charging_power_kw: float = Field(default=30.0, ge=0.0, le=350.0)
    remaining_time_hours: float = Field(default=1.5, ge=0.1, le=24.0)
    priority_tier: str = "Normal"


class GridStatusResponse(BaseModel):
    alert: bool
    alert_level: str
    requested_power_kw: float
    available_grid_power_kw: float
    extra_grid_power_kw: float
    additional_grid_requested_kw: float
    additional_grid_used_kw: float
    max_grid_capacity_kw: float
    grid_limit_reached: bool
    message: str


class AllocatedEvItem(BaseModel):
    station_name: str
    forecast_demand_kwh: float
    station_capacity_kw: float
    usable_charging_power_kw: float
    ev_id: str
    vehicle_model: str
    battery_capacity_kwh: float
    current_soc: float
    target_soc: float
    required_energy_kwh: float
    remaining_time_hours: float
    priority_tier: str
    max_charging_power_kw: float
    max_interval_power_kw: float
    urgency_score: float
    allocated_power_kw: float
    energy_delivered_next_hour_kwh: float
    projected_soc: float


class OptimizationRunRequest(BaseModel):
    station_id: str
    forecast_date: str | None = None
    blend: float = Field(default=0.60, ge=0.0, le=1.0)
    headroom_mode: str = Field(default="forecast", pattern="^(forecast|manual)$")
    headroom_override_kw: float | None = Field(default=None, ge=0.0)
    decision_interval_hours: float = Field(default=1.0, ge=0.1, le=24.0)


class OptimizationRunResponse(BaseModel):
    station_id: str
    station_name: str
    area: str
    rated_capacity_kw: float
    num_chargers: int
    chargers_desc: str
    status: str
    is_optimal: bool
    station_capacity_kw: float
    usable_power_kw: float
    estimated_background_load_kw: float
    headroom_method: str
    forecasted_demand_kwh: float
    total_allocated_kw: float
    total_required_kwh: float
    total_delivered_kwh: float
    grid_status: GridStatusResponse
    allocations: list[AllocatedEvItem]


class RollingHorizonRequest(BaseModel):
    station_id: str
    usable_power_kw: float = Field(ge=0.0)
    horizon_hours: float = Field(default=4.0, ge=1.0, le=12.0)
    interval_minutes: int = Field(default=15, ge=5, le=60)
    include_test_arrival: bool = True
    test_arrival_offset_min: float = Field(default=30.0, ge=0.0, le=360.0)
    test_ev_id: str = "EV-DYNAMIC-01"
    test_soc: float = Field(default=20.0, ge=0.0, le=95.0)
    test_target_soc: float = Field(default=80.0, ge=5.0, le=100.0)
    test_battery_kwh: float = Field(default=60.0, ge=10.0, le=200.0)
    test_deadline_hours: float = Field(default=1.5, ge=0.25, le=8.0)
    test_max_power_kw: float = Field(default=50.0, ge=3.3, le=150.0)
    test_priority: str = "High"


class RollingHorizonSummaryItem(BaseModel):
    policy: str
    energy_delivered_kwh: float
    evs_missed_deadline: int
    avg_wait_min: float
    station_utilization_pct: float
    evs_served: int
    ev_count: int


class RollingHorizonSlotItem(BaseModel):
    minute: int
    interval_minutes: int
    ev_id: str
    policy: str
    allocated_power_kw: float
    energy_delivered_kwh: float
    soc_after_slot_pct: float


class RollingHorizonResponse(BaseModel):
    summaries: list[RollingHorizonSummaryItem]
    timeline: list[dict]
    proposed_schedule: list[RollingHorizonSlotItem]
