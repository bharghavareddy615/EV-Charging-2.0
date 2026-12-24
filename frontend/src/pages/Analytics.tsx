import { useEffect, useState } from 'react'
import { Activity, BarChart3, Calendar } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { evService } from '../services/evService'
import type { AnalyticsResponse } from '../types/api'
import { KpiCard } from '../components/cards/KpiCard'
import { ErrorBanner, LoadingState } from '../components/common/StateViews'

const TOOLTIP_STYLE = {
  backgroundColor: '#FCFBF8',
  borderColor: '#E2D9C8',
  color: '#1E1915',
  fontSize: '12px',
}

export function Analytics({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<AnalyticsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setData(await evService.getAnalytics())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load analytics.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [refreshKey])

  if (loading && !data) return <LoadingState message="Aggregating historical charging analytics..." />
  if (error) return <ErrorBanner message={error} onRetry={load} />
  if (!data) return null

  const flatVals = data.heatmap.values.flat()
  const maxVal = Math.max(...flatVals, 1)

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#1E1915]">
          <BarChart3 className="h-5 w-5 text-teal-700" />
          Historical Charging Analytics
        </h2>
        <p className="text-xs text-[#6B6054]">
          Longitudinal city-wide daily/monthly demand trends and hour-by-day utilization intensity.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-3 min-[375px]:grid-cols-2 sm:grid-cols-3 sm:gap-4">
        <KpiCard title="Peak Historical Day" value={data.kpis.peak_historical_day} subtitle={`${data.kpis.peak_historical_kwh.toLocaleString()} kWh`} icon={Calendar} accent="cyan" />
        <KpiCard title="Highest Month" value={data.kpis.highest_month} subtitle={`${data.kpis.highest_month_kwh.toLocaleString()} kWh`} icon={BarChart3} accent="emerald" />
        <KpiCard title="Avg Sessions / Day" value={data.kpis.avg_sessions_per_day.toFixed(1)} subtitle="Across Kavali network" icon={Activity} accent="amber" />
      </div>

      <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-2">
        <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-[#1E1915]">Daily Energy Demand</h3>
          <div className="h-60 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.daily}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                <XAxis dataKey="date" stroke="#6B6054" fontSize={11} minTickGap={30} />
                <YAxis stroke="#6B6054" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Line type="monotone" dataKey="energy_kwh" name="Daily kWh" stroke="#0F766E" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
          <h3 className="mb-3 text-sm font-bold text-[#1E1915]">Monthly Energy Demand</h3>
          <div className="h-60 sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.monthly}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                <XAxis dataKey="month" stroke="#6B6054" fontSize={11} />
                <YAxis stroke="#6B6054" fontSize={11} />
                <Tooltip contentStyle={TOOLTIP_STYLE} />
                <Bar dataKey="energy_kwh" name="Monthly kWh" fill="#0F766E" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#1E1915]">Hour × Day-of-Week Pattern (Mean kWh)</h3>
          <span className="text-xs text-[#6B6054]">00:00 – 23:00</span>
        </div>
        <div className="overflow-x-auto">
          <div className="min-w-[540px]">
            <div className="grid grid-cols-8 gap-1 text-center text-[11px] font-bold text-[#6B6054] pb-2">
              <div className="text-left">Hour</div>
              {data.heatmap.days.map((d) => (
                <div key={d}>{d}</div>
              ))}
            </div>
            <div className="space-y-1">
              {data.heatmap.hours.map((hr, rIdx) => (
                <div key={hr} className="grid grid-cols-8 gap-1 items-center">
                  <div className="font-mono text-[11px] text-[#6B6054]">{String(hr).padStart(2, '0')}:00</div>
                  {data.heatmap.values[rIdx].map((val, cIdx) => {
                    const intensity = Math.min(1, val / maxVal)
                    return (
                      <div
                        key={cIdx}
                        title={`${data.heatmap.days[cIdx]} ${hr}:00 — ${val.toFixed(1)} kWh`}
                        style={{
                          backgroundColor: `rgba(15, 118, 110, ${0.08 + intensity * 0.78})`,
                        }}
                        className={`flex h-6 items-center justify-center rounded font-mono text-[10px] ${
                          intensity > 0.55 ? 'text-[#FCFBF8]' : 'text-[#1E1915]'
                        }`}
                      >
                        {val.toFixed(1)}
                      </div>
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
