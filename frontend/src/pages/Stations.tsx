import { useEffect, useState } from 'react'
import { MapPin, Zap } from 'lucide-react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { evService } from '../services/evService'
import type { ForecastResponse, StationHistoryPoint, StationSummaryItem } from '../types/api'
import { ErrorBanner, LoadingState } from '../components/common/StateViews'
import { EnergyNetworkContainer } from '../components/three/EnergyNetworkContainer'

interface StationsProps {
  stations: StationSummaryItem[]
  selectedStation: string
  onSelectStation: (stationId: string) => void
  forecastDate: string
  blend: number
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FCFBF8',
  borderColor: '#E2D9C8',
  color: '#1E1915',
  fontSize: '12px',
}

export function Stations({
  stations,
  selectedStation,
  onSelectStation,
  forecastDate,
  blend,
}: StationsProps) {
  const [history, setHistory] = useState<StationHistoryPoint[]>([])
  const [forecast, setForecast] = useState<ForecastResponse | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (stations.length > 0 && !stations.some((s) => s.station_id === selectedStation)) {
      onSelectStation(stations[0].station_id)
    }
  }, [stations, selectedStation, onSelectStation])

  useEffect(() => {
    if (!selectedStation) return
    setLoading(true)
    setError(null)
    Promise.all([
      evService.getStationHistory(selectedStation),
      evService.getForecast(forecastDate, blend),
    ])
      .then(([histRes, fcRes]) => {
        setHistory(histRes)
        setForecast(fcRes)
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load station data.'))
      .finally(() => setLoading(false))
  }, [selectedStation, forecastDate, blend])

  const activeStation = stations.find((s) => s.station_id === selectedStation) ?? stations[0]
  const stationFc = forecast?.station_forecasts.find((s) => s.station_id === selectedStation)
  const stationFcChart =
    stationFc?.hours_labels.map((label, idx) => ({
      hour: label,
      demand: stationFc.hourly_kwh[idx],
    })) ?? []

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#1E1915]">
          <MapPin className="h-5 w-5 text-teal-700" />
          Station-Level Intelligence
        </h2>
        <p className="text-xs text-[#6B6054]">
          Select any station in the 3D network or table to inspect hardware specs, historical demand, and 24-hour forecast.
        </p>
      </div>

      {stations.length > 0 && (
        <EnergyNetworkContainer
          stations={stations}
          selectedStationId={selectedStation}
          onSelectStation={onSelectStation}
          stationForecasts={forecast?.station_forecasts}
          heightClass="h-[260px] sm:h-[350px]"
        />
      )}

      {activeStation && (
        <div className="glass-panel grid grid-cols-1 gap-4 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">Station Identity</div>
            <div className="mt-1 font-mono text-base font-bold text-teal-800">{activeStation.station_id}</div>
            <div className="text-xs text-[#3A3129]">{activeStation.station_name}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">Location</div>
            <div className="mt-1 text-sm font-semibold text-[#1E1915]">{activeStation.area}</div>
            <div className="text-xs text-[#6B6054]">{activeStation.source_note || 'Kavali Network'}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">Charger Configuration</div>
            <div className="mt-1 text-sm font-semibold text-[#1E1915]">{activeStation.num_chargers} Charger(s)</div>
            <div className="text-xs text-[#6B6054]">{activeStation.chargers}</div>
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">Rated Power &amp; Total</div>
            <div className="mt-1 flex items-center gap-1.5 font-mono text-base font-bold text-teal-800">
              <Zap className="h-4 w-4" />
              {activeStation.rated_power_kw.toFixed(1)} kW
            </div>
            <div className="font-mono text-xs text-[#6B6054]">
              {activeStation.total_energy_kwh.toLocaleString()} kWh historical
            </div>
          </div>
        </div>
      )}

      <div className="glass-panel rounded-2xl p-5">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E2D9C8] text-[11px] uppercase tracking-wider text-[#6B6054]">
                <th className="py-2.5 pr-4">Station ID</th>
                <th className="py-2.5 pr-4">Name</th>
                <th className="py-2.5 pr-4">Area</th>
                <th className="py-2.5 pr-4">Chargers</th>
                <th className="py-2.5 pr-4">Rated Power</th>
                <th className="py-2.5 pr-4 text-teal-800">Total Energy</th>
                <th className="py-2.5 pr-4">Avg Daily</th>
                <th className="py-2.5 pr-4">Sessions</th>
                <th className="py-2.5">Avg Busy (min)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEAE0] font-mono">
              {stations.map((s) => (
                <tr
                  key={s.station_id}
                  onClick={() => onSelectStation(s.station_id)}
                  className={`cursor-pointer transition hover:bg-[#F7F4EE] ${
                    selectedStation === s.station_id ? 'bg-teal-700/10' : ''
                  }`}
                >
                  <td className="py-2.5 pr-4 font-bold text-teal-800">{s.station_id}</td>
                  <td className="py-2.5 pr-4 font-sans text-[#1E1915]">{s.station_name}</td>
                  <td className="py-2.5 pr-4 font-sans text-[#6B6054]">{s.area}</td>
                  <td className="py-2.5 pr-4 font-sans text-[#3A3129]">{s.num_chargers} ({s.chargers})</td>
                  <td className="py-2.5 pr-4">{s.rated_power_kw.toFixed(1)} kW</td>
                  <td className="py-2.5 pr-4 font-bold text-teal-800">{s.total_energy_kwh.toLocaleString()} kWh</td>
                  <td className="py-2.5 pr-4">{s.avg_daily_kwh.toFixed(1)} kWh</td>
                  <td className="py-2.5 pr-4">{s.total_sessions.toLocaleString()}</td>
                  <td className="py-2.5">{s.avg_busy_min.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {loading ? (
        <LoadingState message="Loading station history and forecast..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-2">
          <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#1E1915]">
              Historical Daily Energy — {selectedStation}
            </h3>
            <div className="h-56 sm:h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={history}>
                  <defs>
                    <linearGradient id="stationFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0F766E" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0F766E" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                  <XAxis dataKey="date" stroke="#6B6054" fontSize={11} minTickGap={30} />
                  <YAxis stroke="#6B6054" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Area type="monotone" dataKey="energy_kwh" name="Daily Energy (kWh)" stroke="#0F766E" fill="url(#stationFill)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="glass-panel rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#1E1915]">
                24-Hour Station Forecast — {selectedStation}
              </h3>
              {stationFc && (
                <span className="font-mono text-xs font-semibold text-teal-800">
                  Peak: {stationFc.peak_hour_label} ({stationFc.peak_demand_kwh.toFixed(1)} kWh)
                </span>
              )}
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stationFcChart}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                  <XAxis dataKey="hour" stroke="#6B6054" fontSize={11} />
                  <YAxis stroke="#6B6054" fontSize={11} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} />
                  <Line type="monotone" dataKey="demand" name="Forecast (kWh)" stroke="#D97706" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
