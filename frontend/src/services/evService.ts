import { apiFetch } from './api'
import type {
  AnalyticsResponse,
  CsvUploadResponse,
  ForecastResponse,
  ModelInfoResponse,
  OptimizationRunResponse,
  RollingHorizonResponse,
  StationHistoryPoint,
  StationSummaryItem,
  TripPlannerResponse,
} from '../types/api'

export const evService = {
  checkHealth: () =>
    apiFetch<{ status: string; service: string; version: string }>('/health'),

  getStations: () => apiFetch<StationSummaryItem[]>('/stations'),

  getStationHistory: (stationId: string) =>
    apiFetch<StationHistoryPoint[]>(`/stations/${encodeURIComponent(stationId)}/history`),

  getForecast: (forecastDate: string, blend: number) =>
    apiFetch<ForecastResponse>(
      `/forecast?forecast_date=${encodeURIComponent(forecastDate)}&blend=${blend}`
    ),

  getAnalytics: () => apiFetch<AnalyticsResponse>('/analytics'),

  getModelInfo: () => apiFetch<ModelInfoResponse>('/model-info'),

  recommendTrip: (payload: {
    required_energy_kwh: number
    forecast_date: string
    blend: number
  }) =>
    apiFetch<TripPlannerResponse>('/trip-planner/recommend', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  runOptimization: (payload: {
    station_id: string
    forecast_date: string
    blend: number
    headroom_mode: 'forecast' | 'manual'
    headroom_override_kw?: number | null
    decision_interval_hours?: number
  }) =>
    apiFetch<OptimizationRunResponse>('/optimization/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  addEvToQueue: (payload: {
    station_id: string
    ev_id: string
    vehicle_model: string
    battery_capacity_kwh: number
    current_soc: number
    target_soc: number
    max_charging_power_kw: number
    remaining_time_hours: number
    priority_tier: string
  }) =>
    apiFetch<{ message: string; requests: unknown[] }>('/optimization/queue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetQueue: () =>
    apiFetch<{ message: string; requests: unknown[] }>('/optimization/queue/reset', {
      method: 'POST',
    }),

  removeEvFromQueue: (stationId: string, evId: string) =>
    apiFetch<{ message: string; requests: unknown[] }>(
      `/optimization/queue/${encodeURIComponent(stationId)}/${encodeURIComponent(evId)}`,
      { method: 'DELETE' }
    ),

  runRollingHorizon: (payload: {
    station_id: string
    usable_power_kw: number
    horizon_hours: number
    interval_minutes: number
    include_test_arrival: boolean
    test_arrival_offset_min: number
    test_ev_id: string
    test_soc: number
    test_target_soc: number
    test_battery_kwh: number
    test_deadline_hours: number
    test_max_power_kw: number
    test_priority: string
  }) =>
    apiFetch<RollingHorizonResponse>('/optimization/rolling-horizon', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  uploadCsv: (datasetType: string, file: File) => {
    const form = new FormData()
    form.append('dataset_type', datasetType)
    form.append('file', file)
    return apiFetch<CsvUploadResponse>('/data/upload', {
      method: 'POST',
      body: form,
    })
  },
}
