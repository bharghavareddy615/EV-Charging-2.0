import { useEffect, useState } from 'react'
import { CalendarClock, Flame, Sparkles, TrendingUp } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { evService } from '../services/evService'
import type { ForecastResponse } from '../types/api'
import { KpiCard } from '../components/cards/KpiCard'
import { ErrorBanner, LoadingState } from '../components/common/StateViews'

interface DemandForecastProps {
  forecastDate: string
  blend: number
  refreshKey: number
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FCFBF8',
  borderColor: '#E2D9C8',
  color: '#1E1915',
  fontSize: '12px',
}

export function DemandForecast({ forecastDate, blend, refreshKey }: DemandForecastProps) {
  const [data, setData] = useState<ForecastResponse | null>(null)
  const [selectedStation, setSelectedStation] = useState<string>('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadForecast = async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await evService.getForecast(forecastDate, blend)
      setData(res)
      if (res.station_forecasts.length > 0 && !selectedStation) {
        setSelectedStation(res.station_forecasts[0].station_id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load forecast.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadForecast()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forecastDate, blend, refreshKey])

  if (loading && !data) return <LoadingState message="Computing 24-hour XGBoost + LSTM forecast..." />
  if (error) return <ErrorBanner message={error} onRetry={loadForecast} />
  if (!data) return null

  const activeStation =
    data.station_forecasts.find((s) => s.station_id === selectedStation) ?? data.station_forecasts[0]

  const stationChartData =
    activeStation?.hours_labels.map((label, idx) => ({
      hour: label,
      demand: activeStation.hourly_kwh[idx],
    })) ?? []

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-[#1E1915]">
          Full-Day Demand Forecast — {data.forecast_date_formatted}
        </h2>
        <p className="text-xs text-[#6B6054]">
          Blend: {(data.blend_weight * 100).toFixed(0)}% XGBoost + {((1 - data.blend_weight) * 100).toFixed(0)}%{' '}
          {data.lstm_active ? 'LSTM' : 'XGBoost (LSTM fallback)'}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard title="Predicted Daily Energy" value={`${data.total_daily_kwh.toLocaleString()} kWh`} subtitle="24-hour city total" icon={TrendingUp} accent="cyan" />
        <KpiCard title="Peak Hour" value={data.peak_hour_label} subtitle={`${data.peak_kwh.toFixed(1)} kWh`} icon={Flame} accent="amber" />
        <KpiCard title="Avg Hourly" value={`${data.avg_hourly_kwh.toFixed(1)} kWh`} subtitle="Daily mean" icon={CalendarClock} accent="emerald" />
        <KpiCard title="Event Hours" value={String(data.event_hours_count)} subtitle="Event-adjusted hours" icon={Sparkles} accent="slate" />
      </div>

      <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
        <h3 className="mb-4 text-sm font-bold text-[#1E1915]">
          24-Hour City Demand Forecast (Hybrid vs. XGBoost vs. LSTM)
        </h3>
        <div className="h-64 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data.hourly_forecast}>
              <defs>
                <linearGradient id="hybridFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#0F766E" stopOpacity={0.22} />
                  <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
              <XAxis dataKey="time_label" stroke="#6B6054" fontSize={11} />
              <YAxis stroke="#6B6054" fontSize={11} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '11px' }} />
              <Area type="monotone" dataKey="forecast_kwh" name="Hybrid Forecast (kWh)" stroke="#0F766E" strokeWidth={2.5} fill="url(#hybridFill)" />
              <Line type="monotone" dataKey="xgb_pred_kwh" name="XGBoost (kWh)" stroke="#15803D" strokeDasharray="5 5" dot={false} />
              <Line type="monotone" dataKey="lstm_pred_kwh" name="LSTM (kWh)" stroke="#D97706" strokeDasharray="2 3" dot={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {activeStation && (
        <div className="glass-panel rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-[#1E1915]">Station-Level Demand Breakdown</h3>
              <select
                value={activeStation.station_id}
                onChange={(e) => setSelectedStation(e.target.value)}
                className="rounded-xl border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-2 text-xs text-[#1E1915]"
              >
                {data.station_forecasts.map((s) => (
                  <option key={s.station_id} value={s.station_id}>
                    {s.station_id} — {s.station_name}
                  </option>
                ))}
              </select>
            </div>
            <div className="rounded-xl border border-teal-700/30 bg-teal-700/10 px-4 py-2 text-right">
              <div className="text-[11px] uppercase text-[#6B6054]">Station Peak Hour</div>
              <div className="font-mono text-base font-bold text-teal-900">
                {activeStation.peak_hour_label} ({activeStation.peak_demand_kwh.toFixed(1)} kWh)
              </div>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={stationChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                <XAxis dataKey="hour" stroke="#6B6054" fontSize={11} />
                <YAxis stroke="#6B6054" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Line type="monotone" dataKey="demand" name="Predicted Demand (kWh)" stroke="#0F766E" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="glass-panel rounded-2xl p-5 lg:col-span-2">
          <h3 className="mb-3 text-sm font-bold text-[#1E1915]">Hour-by-Hour Forecast</h3>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-[#FCFBF8]">
                <tr className="border-b border-[#E2D9C8] text-[11px] uppercase text-[#6B6054]">
                  <th className="py-2 pr-3">Time</th>
                  <th className="py-2 pr-3">XGBoost</th>
                  <th className="py-2 pr-3">LSTM</th>
                  <th className="py-2 pr-3 text-teal-800">Hybrid</th>
                  <th className="py-2 pr-3">Event %</th>
                  <th className="py-2">Event</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFEAE0] font-mono">
                {data.hourly_forecast.map((h) => (
                  <tr key={h.timestamp}>
                    <td className="py-1.5 pr-3 text-[#1E1915]">{h.time_label}</td>
                    <td className="py-1.5 pr-3 text-[#4A3F35]">{h.xgb_pred_kwh.toFixed(1)}</td>
                    <td className="py-1.5 pr-3 text-[#4A3F35]">{h.lstm_pred_kwh.toFixed(1)}</td>
                    <td className="py-1.5 pr-3 font-bold text-teal-800">{h.forecast_kwh.toFixed(1)}</td>
                    <td className="py-1.5 pr-3 text-[#4A3F35]">{h.event_impact_pct.toFixed(1)}%</td>
                    <td className="py-1.5 font-sans text-[#6B6054]">{h.event_name || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs text-[#4A3F35]">
          <h3 className="text-sm font-bold text-[#1E1915]">Forecast Interpretation</h3>
          {data.event_hours_count > 0 && (
            <div className="rounded-xl border border-emerald-700/25 bg-emerald-50 p-3 text-emerald-900">
              Event-aware forecast: {data.event_hours_count} hours receive an event adjustment.
            </div>
          )}
          <p>
            <strong>Peak:</strong> {data.peak_hour_day_label} at{' '}
            <span className="font-mono font-semibold text-teal-800">{data.peak_kwh.toFixed(1)} kWh</span>.
          </p>
          <p>
            <strong>Day total:</strong> approximately{' '}
            <span className="font-mono font-semibold text-emerald-800">{data.total_daily_kwh.toFixed(1)} kWh</span> across all monitored stations.
          </p>
          <p className="text-[#6B6054]">
            The hybrid ensemble combines recent lags, same-week patterns, cyclical calendar seasonality, and 30-day growth trends rather than copying prior year demand directly.
          </p>
        </div>
      </div>
    </div>
  )
}
