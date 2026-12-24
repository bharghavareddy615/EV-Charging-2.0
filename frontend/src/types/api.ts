export interface ForecastHourPoint {
  timestamp: string
  time_label: string
  hour: number
  xgb_pred_kwh: number
  lstm_pred_kwh: number
  forecast_kwh: number
  event_impact_pct: number
  event_name: string
}

export interface StationForecastPoint {
  station_id: string
  station_name: string
  peak_hour_label: string
  peak_demand_kwh: number
  hourly_kwh: number[]
  hours_labels: string[]
}

export interface ForecastResponse {
  forecast_date: string
  forecast_date_formatted: string
  blend_weight: number
  lstm_active: boolean
  total_daily_kwh: number
  peak_hour_label: string
  peak_hour_day_label: string
  peak_kwh: number
  avg_hourly_kwh: number
  event_hours_count: number
  hourly_forecast: ForecastHourPoint[]
  station_forecasts: StationForecastPoint[]
}

export interface StationSummaryItem {
  station_id: string
  station_name: string
  area: string
  num_chargers: number
  chargers: string
  rated_power_kw: number
  source_note: string
  total_energy_kwh: number
  avg_daily_kwh: number
  total_sessions: number
  avg_busy_min: number
}

export interface StationHistoryPoint {
  date: string
  energy_kwh: number
  sessions: number
  busy_min: number
}

export interface StationRecommendationItem {
  rank: string
  station_id: string
  station_name: string
  area: string
  predicted_energy_kwh: number
  predicted_utilization: number
  congestion: string
  num_chargers: number
  charger_power_kw: number
  estimated_wait_min: number
  estimated_charge_min: number
  total_time_min: number
  score: number
}

export interface TripPlannerResponse {
  required_energy_kwh: number
  forecast_date: string
  best_station: StationRecommendationItem | null
  fastest_station: StationRecommendationItem | null
  recommendations: StationRecommendationItem[]
}

export interface GridStatusResponse {
  alert: boolean
  alert_level: 'normal' | 'additional_grid' | 'limit'
  requested_power_kw: number
  available_grid_power_kw: number
  extra_grid_power_kw: number
  additional_grid_requested_kw: number
  additional_grid_used_kw: number
  max_grid_capacity_kw: number
  grid_limit_reached: boolean
  message: string
}

export interface AllocatedEvItem {
  station_name: string
  forecast_demand_kwh: number
  station_capacity_kw: number
  usable_charging_power_kw: number
  ev_id: string
  vehicle_model: string
  battery_capacity_kwh: number
  current_soc: number
  target_soc: number
  required_energy_kwh: number
  remaining_time_hours: number
  priority_tier: string
  max_charging_power_kw: number
  max_interval_power_kw: number
  urgency_score: number
  allocated_power_kw: number
  energy_delivered_next_hour_kwh: number
  projected_soc: number
}

export interface OptimizationRunResponse {
  station_id: string
  station_name: string
  area: string
  rated_capacity_kw: number
  num_chargers: number
  chargers_desc: string
  status: string
  is_optimal: boolean
  station_capacity_kw: number
  usable_power_kw: number
  estimated_background_load_kw: number
  headroom_method: string
  forecasted_demand_kwh: number
  total_allocated_kw: number
  total_required_kwh: number
  total_delivered_kwh: number
  grid_status: GridStatusResponse
  allocations: AllocatedEvItem[]
}

export interface RollingHorizonSummaryItem {
  policy: string
  energy_delivered_kwh: number
  evs_missed_deadline: number
  avg_wait_min: number
  station_utilization_pct: number
  evs_served: number
  ev_count: number
}

export interface RollingHorizonSlotItem {
  minute: number
  interval_minutes: number
  ev_id: string
  policy: string
  allocated_power_kw: number
  energy_delivered_kwh: number
  soc_after_slot_pct: number
}

export interface RollingHorizonResponse {
  summaries: RollingHorizonSummaryItem[]
  timeline: Array<Record<string, number>>
  proposed_schedule: RollingHorizonSlotItem[]
}

export interface AnalyticsResponse {
  kpis: {
    peak_historical_day: string
    peak_historical_kwh: number
    highest_month: string
    highest_month_kwh: number
    avg_sessions_per_day: number
  }
  daily: Array<{ date: string; energy_kwh: number; sessions: number }>
  monthly: Array<{ month: string; energy_kwh: number; sessions: number }>
  heatmap: {
    days: string[]
    hours: number[]
    values: number[][]
  }
}

export interface ModelInfoResponse {
  primary_model: string
  secondary_model: string
  ensemble_method: string
  target_variable: string
  features: string[]
  holdout_strategy: string
  tensorflow_available: boolean
  pulp_available: boolean
  session_records: number
  session_date_min: string | null
  session_date_max: string | null
  hourly_records: number
  station_count: number
  validation: {
    mae: number
    rmse: number
    mape: number
    validation_rows: number
  }
}

export interface CsvUploadResponse {
  dataset_type: string
  rows_loaded: number
  columns: string[]
  message: string
}
