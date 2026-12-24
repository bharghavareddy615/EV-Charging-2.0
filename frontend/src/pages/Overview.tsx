import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  BarChart3,
  Brain,
  CalendarClock,
  ChevronDown,
  ChevronUp,
  Flame,
  Layers,
  MapPin,
  Sparkles,
  TrendingUp,
} from 'lucide-react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { evService } from '../services/evService'
import type {
  AnalyticsResponse,
  ForecastResponse,
  ModelInfoResponse,
  OptimizationRunResponse,
  StationSummaryItem,
} from '../types/api'
import { KpiCard } from '../components/cards/KpiCard'
import { ErrorBanner, LoadingState } from '../components/common/StateViews'
import { EnergyNetworkContainer } from '../components/three/EnergyNetworkContainer'
import { KAVALI_STATION_GEO } from '../data/kavaliGeo'

interface OverviewProps {
  stations: StationSummaryItem[]
  selectedStation: string
  onSelectStation: (stationId: string) => void
  forecastDate: string
  blend: number
  refreshKey: number
}

const DONUT_COLORS = ['#315C46', '#588164', '#A77B55', '#D5A52D']
const TOOLTIP_STYLE = {
  backgroundColor: '#FFFFFF',
  borderColor: '#C8D7BE',
  color: '#1E1915',
  fontSize: '12px',
  borderRadius: '10px',
}

export function Overview({
  stations,
  selectedStation,
  onSelectStation,
  forecastDate,
  blend,
  refreshKey,
}: OverviewProps) {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfoResponse | null>(null)
  const [optData, setOptData] = useState<OptimizationRunResponse | null>(null)
  const [trendGranularity, setTrendGranularity] = useState<'daily' | 'weekly' | 'monthly'>('daily')
  const [showMoreInsights, setShowMoreInsights] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const loadOverview = async () => {
    setLoading(true)
    setError(null)
    try {
      const [fc, an, mi, optRes] = await Promise.all([
        evService.getForecast(forecastDate, blend),
        evService.getAnalytics(),
        evService.getModelInfo(),
        evService.runOptimization({
          station_id: selectedStation,
          forecast_date: forecastDate,
          blend,
          headroom_mode: 'forecast',
        }),
      ])
      setForecast(fc)
      setAnalytics(an)
      setModelInfo(mi)
      setOptData(optRes)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load EV demand overview.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (stations.length > 0) loadOverview()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStation, forecastDate, blend, refreshKey, stations.length])

  const weeklyTrend = useMemo(() => {
    if (!analytics?.daily.length) return []
    const buckets: Array<{ label: string; energy_kwh: number; sessions: number }> = []
    for (let i = 0; i < analytics.daily.length; i += 7) {
      const slice = analytics.daily.slice(i, i + 7)
      const energy = slice.reduce((acc, d) => acc + d.energy_kwh, 0)
      const sessions = slice.reduce((acc, d) => acc + d.sessions, 0)
      buckets.push({
        label: slice[0].date,
        energy_kwh: Number(energy.toFixed(1)),
        sessions,
      })
    }
    return buckets
  }, [analytics])

  const actualVsPredictedHourly = useMemo(() => {
    if (!forecast || !analytics) return []
    const jsDay = new Date(`${forecast.forecast_date}T00:00:00`).getDay()
    const dowIdx = (jsDay + 6) % 7
    return forecast.hourly_forecast.map((h) => {
      const rowIdx = analytics.heatmap.hours.indexOf(h.hour)
      const histMean =
        rowIdx >= 0 && analytics.heatmap.values[rowIdx]?.[dowIdx] !== undefined
          ? analytics.heatmap.values[rowIdx][dowIdx]
          : 0
      return {
        time_label: h.time_label,
        historical_dow_avg_kwh: Number(histMean.toFixed(2)),
        predicted_hybrid_kwh: h.forecast_kwh,
        xgb_pred_kwh: h.xgb_pred_kwh,
        lstm_pred_kwh: h.lstm_pred_kwh,
      }
    })
  }, [forecast, analytics])

  const stationDistribution = useMemo(() => {
    if (!forecast) return []
    return forecast.station_forecasts.map((sf) => {
      const total = sf.hourly_kwh.reduce((a, b) => a + b, 0)
      return {
        station_id: sf.station_id,
        station_name: sf.station_name,
        predicted_24h_kwh: Number(total.toFixed(1)),
        peak_hour_label: sf.peak_hour_label,
        peak_demand_kwh: sf.peak_demand_kwh,
      }
    })
  }, [forecast])

  const demandInsights = useMemo(() => {
    if (!forecast || !analytics || !modelInfo) return []
    const totalShare = stationDistribution.reduce((a, s) => a + s.predicted_24h_kwh, 0) || 1
    const topStation = [...stationDistribution].sort(
      (a, b) => b.predicted_24h_kwh - a.predicted_24h_kwh
    )[0]
    const peakLiftPct =
      forecast.avg_hourly_kwh > 0
        ? ((forecast.peak_kwh - forecast.avg_hourly_kwh) / forecast.avg_hourly_kwh) * 100
        : 0
    const avgModelSpread =
      forecast.hourly_forecast.reduce(
        (acc, h) => acc + Math.abs(h.xgb_pred_kwh - h.lstm_pred_kwh),
        0
      ) / Math.max(forecast.hourly_forecast.length, 1)
    const histDailyMean =
      analytics.daily.reduce((acc, d) => acc + d.energy_kwh, 0) /
      Math.max(analytics.daily.length, 1)
    const deltaVsHistPct =
      histDailyMean > 0 ? ((forecast.total_daily_kwh - histDailyMean) / histDailyMean) * 100 : 0

    return [
      {
        title: 'Peak Demand Concentration',
        text: `Peak demand is projected at ${forecast.peak_hour_label} (${forecast.peak_kwh.toFixed(1)} kWh), which is ${peakLiftPct.toFixed(1)}% above the 24-hour mean (${forecast.avg_hourly_kwh.toFixed(1)} kWh/h).`,
      },
      {
        title: 'Predicted vs. Historical Daily Baseline',
        text: `Projected 24h demand (${forecast.total_daily_kwh.toFixed(1)} kWh) is ${deltaVsHistPct >= 0 ? '+' : ''}${deltaVsHistPct.toFixed(1)}% relative to the historical daily mean (${histDailyMean.toFixed(1)} kWh).`,
      },
      ...(topStation
        ? [
            {
              title: 'Primary Station Load Driver',
              text: `${topStation.station_id} accounts for ${((topStation.predicted_24h_kwh / totalShare) * 100).toFixed(1)}% of forecasted 24h demand (${topStation.predicted_24h_kwh.toFixed(1)} kWh), peaking at ${topStation.peak_hour_label}.`,
            },
          ]
        : []),
      {
        title: 'XGBoost vs. LSTM Agreement & Validation',
        text: `Mean hourly spread between XGBoost and LSTM is ${avgModelSpread.toFixed(2)} kWh. Chronological 7-day holdout validation reports MAE ${modelInfo.validation.mae.toFixed(2)} kWh (RMSE ${modelInfo.validation.rmse.toFixed(2)} kWh, MAPE ${modelInfo.validation.mape.toFixed(2)}%).`,
      },
    ]
  }, [forecast, analytics, modelInfo, stationDistribution])

  if (loading && !forecast) {
    return <LoadingState message="Loading EV Demand Intelligence overview..." />
  }
  if (error) return <ErrorBanner message={error} onRetry={loadOverview} />
  if (!forecast || !analytics) return null

  const totalStationShare =
    stationDistribution.reduce((a, b) => a + b.predicted_24h_kwh, 0) || 1
  const histDailyAvg =
    analytics.daily.reduce((a, d) => a + d.energy_kwh, 0) / Math.max(analytics.daily.length, 1)
  const activeStation = stations.find((s) => s.station_id === selectedStation) ?? stations[0]
  const activeStationFc = stationDistribution.find((s) => s.station_id === selectedStation)

  const trendData =
    trendGranularity === 'daily'
      ? analytics.daily.slice(-60).map((d) => ({ label: d.date, energy_kwh: d.energy_kwh }))
      : trendGranularity === 'weekly'
      ? weeklyTrend.map((w) => ({ label: w.label, energy_kwh: w.energy_kwh }))
      : analytics.monthly.map((m) => ({ label: m.month, energy_kwh: m.energy_kwh }))

  const visibleInsights = showMoreInsights ? demandInsights : demandInsights.slice(0, 3)

  return (
    <div className="space-y-8">
      {/* Introductory Heading */}
      <div className="flex flex-col gap-1 border-b border-[#E2DACB] pb-4">
        <h2 className="text-2xl font-extrabold tracking-tight text-[#1E1915] sm:text-3xl">
          Understand EV Demand. Predict What&apos;s Next.
        </h2>
        <p className="text-sm text-[#5A5045]">
          Hybrid XGBoost + LSTM demand forecasting and station-level load intelligence for Kavali&apos;s charging network.
        </p>
      </div>

      {/* 1. Compact 4-KPI Row (2-col on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          title="Predicted Daily Energy"
          value={`${forecast.total_daily_kwh.toLocaleString()} kWh`}
          subtitle={`Historical daily avg: ${histDailyAvg.toFixed(1)} kWh`}
          icon={TrendingUp}
          accent="cyan"
        />
        <KpiCard
          title="Peak Demand Hour"
          value={forecast.peak_hour_label}
          subtitle={`${forecast.peak_kwh.toFixed(1)} kWh projected peak`}
          icon={Flame}
          accent="amber"
        />
        <KpiCard
          title="Avg Hourly Demand"
          value={`${forecast.avg_hourly_kwh.toFixed(1)} kWh`}
          subtitle={`Blend: ${(forecast.blend_weight * 100).toFixed(0)}% XGB / ${((1 - forecast.blend_weight) * 100).toFixed(0)}% LSTM`}
          icon={CalendarClock}
          accent="emerald"
        />
        <KpiCard
          title="Historical Peak Day"
          value={`${analytics.kpis.peak_historical_kwh.toLocaleString()} kWh`}
          subtitle={`${analytics.kpis.peak_historical_day} (synthetic history)`}
          icon={Activity}
          accent="slate"
        />
      </div>

      {/* 2. Centerpiece 3D Network (8 cols) + Top 3 AI Insights (4 cols) */}
      <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-12 xl:items-stretch">
        <div className="flex min-w-0 flex-col gap-3 xl:col-span-8">
          <EnergyNetworkContainer
            stations={stations}
            selectedStationId={selectedStation}
            onSelectStation={onSelectStation}
            stationForecasts={forecast.station_forecasts}
            allocatedKw={optData?.total_allocated_kw}
            heightClass="h-[280px] sm:h-[380px] xl:flex-1 xl:min-h-[460px]"
          />

          {activeStation && (() => {
            const geo = KAVALI_STATION_GEO[activeStation.station_id]
            return (
              <div className="glass-panel grid grid-cols-2 gap-4 rounded-xl px-5 py-3.5 sm:grid-cols-4">
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#6B6054]">
                    <MapPin className="h-3 w-3 text-[#315C46]" />
                    <span>{activeStation.station_id}</span>
                    {geo && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                          geo.verification === 'verified_station'
                            ? 'bg-[#DDE7D8] text-[#315C46]'
                            : 'bg-[#F5EBD6] text-[#8F6510]'
                        }`}
                      >
                        {geo.verification === 'verified_station' ? 'Verified' : 'Synthetic'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 line-clamp-1 text-xs font-bold text-[#1E1915]">
                    {activeStation.station_name}
                  </div>
                  <div className="line-clamp-1 text-[11px] text-[#5A5045]">
                    {geo ? `${geo.lat.toFixed(4)}° N, ${geo.lon.toFixed(4)}° E` : activeStation.area}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B6054]">
                    Charger Spec (Rated)
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#1E1915]">
                    {activeStation.rated_power_kw.toFixed(1)} kW
                  </div>
                  <div className="line-clamp-1 text-[11px] text-[#5A5045]">
                    {activeStation.num_chargers} unit(s) &bull; {activeStation.chargers}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B6054]">
                    ML Predicted Demand
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#315C46]">
                    {activeStationFc ? `${activeStationFc.predicted_24h_kwh.toFixed(1)} kWh/24h` : '—'}
                  </div>
                  <div className="text-[11px] text-[#5A5045]">
                    Alloc: {(optData?.total_allocated_kw ?? 0).toFixed(1)} kW &bull; Peak {activeStationFc?.peak_hour_label ?? '—'}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#6B6054]">
                    Synthetic History
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-[#A77B55]">
                    {activeStation.total_energy_kwh.toLocaleString()} kWh
                  </div>
                  <div className="line-clamp-1 text-[11px] text-[#5A5045]">
                    {geo?.address ?? activeStation.area}
                  </div>
                </div>
              </div>
            )
          })()}
        </div>

        <div className="glass-panel flex min-w-0 flex-col justify-between rounded-2xl p-4 sm:p-5 xl:col-span-4">
          <div className="space-y-3.5">
            <div className="flex items-center justify-between border-b border-[#E2D9C8] pb-3">
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E1915]">
                <Sparkles className="h-4 w-4 text-[#315C46]" />
                AI Demand Insights
              </h3>
              <span className="rounded-md border border-[#C8D7BE] bg-[#DDE7D8] px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#315C46]">
                Model Outputs
              </span>
            </div>
            <div className="space-y-3">
              {visibleInsights.map((ins) => (
                <div
                  key={ins.title}
                  className="rounded-xl border border-[#E2D9C8] bg-[#F5F1E8]/70 p-3.5 transition-colors hover:border-[#C8D7BE]"
                >
                  <div className="text-xs font-bold text-[#315C46]">{ins.title}</div>
                  <p className="mt-1 text-xs leading-relaxed text-[#3A3129]">{ins.text}</p>
                </div>
              ))}
            </div>
            {demandInsights.length > 3 && (
              <button
                type="button"
                onClick={() => setShowMoreInsights(!showMoreInsights)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-[#E2D9C8] bg-[#F5F1E8] py-2 text-xs font-semibold text-[#315C46] transition hover:border-[#C8D7BE]"
              >
                {showMoreInsights ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    Show fewer insights
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    Show validation &amp; model spread ({demandInsights.length - 3} more)
                  </>
                )}
              </button>
            )}
          </div>
          {modelInfo && (
            <div className="mt-4 flex items-center gap-2 border-t border-[#E2D9C8] pt-3 text-[11px] text-[#6B6054]">
              <Brain className="h-3.5 w-3.5 shrink-0 text-[#315C46]" />
              <span>
                Computed from {modelInfo.hourly_records.toLocaleString()} synthetic station-hour records across {modelInfo.station_count} stations.
              </span>
            </div>
          )}
        </div>
      </div>

      {/* 3. Primary Forecasting Charts */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B6054]">
            24-Hour Demand Forecasting
          </h3>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-2">
          <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
            <div className="mb-3">
              <h3 className="text-sm font-bold text-[#1E1915]">
                Actual (Historical Weekday Mean) vs. Predicted Demand
              </h3>
              <p className="text-xs text-[#6B6054]">
                24h hybrid forecast ({forecast.forecast_date}) vs. historical same-weekday hourly baseline
              </p>
            </div>
            <div className="h-60 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={actualVsPredictedHourly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                <XAxis dataKey="time_label" stroke="#6B6054" fontSize={12} />
                <YAxis stroke="#6B6054" fontSize={12} unit=" kWh" width={68} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="historical_dow_avg_kwh"
                  name="Historical Weekday Avg"
                  stroke="#A77B55"
                  strokeDasharray="5 4"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="predicted_hybrid_kwh"
                  name="Predicted Hybrid"
                  stroke="#315C46"
                  strokeWidth={2.75}
                  dot={{ r: 2.5, fill: '#315C46' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-[#1E1915]">
              24-Hour Model Comparison: Hybrid vs. XGBoost vs. LSTM
            </h3>
            <p className="text-xs text-[#6B6054]">
              {forecast.forecast_date_formatted} &bull; {forecast.event_hours_count} event-adjusted hours
            </p>
          </div>
          <div className="h-60 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={forecast.hourly_forecast}>
                <defs>
                  <linearGradient id="sageHybridFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#C8D7BE" stopOpacity={0.75} />
                    <stop offset="95%" stopColor="#DDE7D8" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                <XAxis dataKey="time_label" stroke="#6B6054" fontSize={12} />
                <YAxis stroke="#6B6054" fontSize={12} unit=" kWh" width={68} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="forecast_kwh"
                  name="Hybrid Ensemble"
                  stroke="#315C46"
                  strokeWidth={2.75}
                  fill="url(#sageHybridFill)"
                />
                <Line type="monotone" dataKey="xgb_pred_kwh" name="XGBoost" stroke="#A77B55" strokeDasharray="5 5" strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="lstm_pred_kwh" name="LSTM" stroke="#D5A52D" strokeDasharray="3 3" strokeWidth={2} dot={false} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
      </section>

      {/* 4. Secondary Historical Analytics & Station Share */}
      <section className="space-y-4 pt-2">
        <h3 className="text-sm font-bold uppercase tracking-wider text-[#6B6054]">
          Historical Trends &amp; Station Share
        </h3>
        <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-3">
        <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5 xl:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E1915]">
                <BarChart3 className="h-4 w-4 text-[#315C46]" />
                Historical Demand Trends (Daily / Weekly / Monthly)
              </h3>
              <p className="text-xs text-[#6B6054]">
                Aggregated from Kavali synthetic historical charging dataset
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-[#C8D7BE] bg-[#DDE7D8]/50 p-1 text-xs">
              {(['daily', 'weekly', 'monthly'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setTrendGranularity(g)}
                  className={`rounded-md px-3 py-1 font-semibold capitalize transition ${
                    trendGranularity === g
                      ? 'bg-white text-[#315C46] shadow-sm'
                      : 'text-[#5A5045] hover:text-[#1E1915]'
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          </div>

          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              {trendGranularity === 'monthly' ? (
                <BarChart data={trendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                  <XAxis dataKey="label" stroke="#6B6054" fontSize={12} />
                  <YAxis stroke="#6B6054" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Bar dataKey="energy_kwh" name="Monthly Energy (kWh)" fill="#315C46" radius={[6, 6, 0, 0]} />
                </BarChart>
              ) : (
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="sageTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C8D7BE" stopOpacity={0.7} />
                      <stop offset="95%" stopColor="#DDE7D8" stopOpacity={0.1} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                  <XAxis dataKey="label" stroke="#6B6054" fontSize={12} minTickGap={24} />
                  <YAxis stroke="#6B6054" fontSize={12} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area
                    type="monotone"
                    dataKey="energy_kwh"
                    name={trendGranularity === 'daily' ? 'Daily Energy (kWh, last 60d)' : 'Weekly Energy (kWh)'}
                    stroke="#315C46"
                    strokeWidth={2.25}
                    fill="url(#sageTrendFill)"
                  />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5">
          <h3 className="mb-1 flex items-center gap-2 text-sm font-bold text-[#1E1915]">
            <Layers className="h-4 w-4 text-[#315C46]" />
            Station-Wise Demand Distribution
          </h3>
          <p className="mb-3 text-xs text-[#6B6054]">24-hour predicted energy share</p>
          <div className="h-44">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={stationDistribution}
                  dataKey="predicted_24h_kwh"
                  nameKey="station_id"
                  innerRadius={48}
                  outerRadius={72}
                  paddingAngle={3}
                >
                  {stationDistribution.map((_, idx) => (
                    <Cell key={idx} fill={DONUT_COLORS[idx % DONUT_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={TOOLTIP_STYLE} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-3 space-y-2 text-xs">
            {stationDistribution.map((s, idx) => (
              <button
                key={s.station_id}
                type="button"
                onClick={() => onSelectStation(s.station_id)}
                className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left transition ${
                  selectedStation === s.station_id ? 'bg-[#DDE7D8]' : 'hover:bg-[#F5F1E8]'
                }`}
              >
                <span className="flex items-center gap-2 font-mono font-semibold text-[#1E1915]">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                  />
                  {s.station_id}
                </span>
                <span className="font-mono text-[#3A3129]">
                  {s.predicted_24h_kwh.toFixed(1)} kWh (
                  {((s.predicted_24h_kwh / totalStationShare) * 100).toFixed(1)}%)
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
      </section>
    </div>
  )
}
