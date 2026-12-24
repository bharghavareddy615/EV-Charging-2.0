import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  BatteryCharging,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cpu,
  FlaskConical,
  Gauge,
  Navigation,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { evService } from '../services/evService'
import type {
  OptimizationRunResponse,
  RollingHorizonResponse,
  StationSummaryItem,
  TripPlannerResponse,
} from '../types/api'
import { KpiCard } from '../components/cards/KpiCard'
import { EmptyState, ErrorBanner, LoadingState } from '../components/common/StateViews'
import { EnergyNetworkContainer } from '../components/three/EnergyNetworkContainer'

interface PowerAllocationProps {
  stations: StationSummaryItem[]
  selectedStation: string
  onSelectStation: (stationId: string) => void
  forecastDate: string
  blend: number
  requiredEnergy: number
  refreshKey: number
  tripTrigger: number
}

const TOOLTIP_STYLE = {
  backgroundColor: '#FCFBF8',
  borderColor: '#E2D9C8',
  color: '#1E1915',
  fontSize: '12px',
}

export function PowerAllocation({
  stations,
  selectedStation,
  onSelectStation,
  forecastDate,
  blend,
  requiredEnergy,
  refreshKey,
  tripTrigger,
}: PowerAllocationProps) {
  const [headroomMode, setHeadroomMode] = useState<'forecast' | 'manual'>('forecast')
  const [manualPower, setManualPower] = useState<number>(60)
  const [soundEnabled, setSoundEnabled] = useState<boolean>(false)
  const prevAlertRef = useRef<string>('normal:0')

  const [optData, setOptData] = useState<OptimizationRunResponse | null>(null)
  const [tripData, setTripData] = useState<TripPlannerResponse | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
  const [actionMsg, setActionMsg] = useState<string | null>(null)

  const [showDemo, setShowDemo] = useState(false)
  const [showV4Lab, setShowV4Lab] = useState(true)
  const [showAddEv, setShowAddEv] = useState(false)
  const [showTrip, setShowTrip] = useState(false)

  const [newEvId, setNewEvId] = useState('EV-SIM-1')
  const [newModel, setNewModel] = useState('Mahindra BE 6')
  const [newBat, setNewBat] = useState(50)
  const [newCurSoc, setNewCurSoc] = useState(25)
  const [newTgtSoc, setNewTgtSoc] = useState(85)
  const [newMaxKw, setNewMaxKw] = useState(50)
  const [newRemTime, setNewRemTime] = useState(1.2)
  const [newPrio, setNewPrio] = useState('High')

  const [v4Horizon, setV4Horizon] = useState(4)
  const [v4Interval, setV4Interval] = useState(15)
  const [v4IncludeTest, setV4IncludeTest] = useState(true)
  const [v4Arrival, setV4Arrival] = useState(30)
  const [v4EvId, setV4EvId] = useState('EV-DYNAMIC-01')
  const [v4Soc, setV4Soc] = useState(20)
  const [v4Target, setV4Target] = useState(80)
  const [v4Battery, setV4Battery] = useState(60)
  const [v4Deadline, setV4Deadline] = useState(1.5)
  const [v4MaxPower, setV4MaxPower] = useState(50)
  const [v4Priority, setV4Priority] = useState('High')
  const [v4Result, setV4Result] = useState<RollingHorizonResponse | null>(null)
  const [v4Loading, setV4Loading] = useState(false)

  useEffect(() => {
    if (stations.length > 0 && !stations.some((s) => s.station_id === selectedStation)) {
      onSelectStation(stations[0].station_id)
    }
  }, [stations, selectedStation, onSelectStation])

  useEffect(() => {
    const st = stations.find((s) => s.station_id === selectedStation)
    if (st) setManualPower(st.rated_power_kw)
  }, [selectedStation, stations])

  const loadAll = async () => {
    setLoading(true)
    setError(null)
    try {
      const [optRes, tripRes] = await Promise.all([
        evService.runOptimization({
          station_id: selectedStation,
          forecast_date: forecastDate,
          blend,
          headroom_mode: headroomMode,
          headroom_override_kw: headroomMode === 'manual' ? manualPower : null,
        }),
        evService.recommendTrip({
          required_energy_kwh: requiredEnergy,
          forecast_date: forecastDate,
          blend,
        }),
      ])
      setOptData(optRes)
      setTripData(tripRes)
      setNewEvId(`EV-SIM-${optRes.allocations.length + 1}`)

      const sig = `${optRes.grid_status.alert_level}:${optRes.grid_status.requested_power_kw}`
      if (
        soundEnabled &&
        optRes.grid_status.alert_level !== 'normal' &&
        sig !== prevAlertRef.current
      ) {
        playAlertBeep(optRes.grid_status.alert_level === 'limit')
      }
      prevAlertRef.current = sig
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run optimization.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStation, forecastDate, blend, headroomMode, manualPower, requiredEnergy, refreshKey])

  useEffect(() => {
    if (tripTrigger > 0) setShowTrip(true)
  }, [tripTrigger])

  const playAlertBeep = (isLimit: boolean) => {
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      const ctx = new Ctx()
      const beeps = isLimit ? 5 : 3
      const freq = isLimit ? 880 : 660
      for (let i = 0; i < beeps; i++) {
        const t = ctx.currentTime + i * 0.28
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.type = 'square'
        osc.frequency.value = freq
        gain.gain.setValueAtTime(0.18, t)
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22)
        osc.connect(gain)
        gain.connect(ctx.destination)
        osc.start(t)
        osc.stop(t + 0.22)
      }
      setTimeout(() => ctx.close(), beeps * 320 + 400)
    } catch {
      // ignore audio context errors
    }
  }

  const handleAddEv = async (e: React.FormEvent) => {
    e.preventDefault()
    setActionMsg(null)
    setError(null)
    try {
      const res = await evService.addEvToQueue({
        station_id: selectedStation,
        ev_id: newEvId,
        vehicle_model: newModel,
        battery_capacity_kwh: newBat,
        current_soc: newCurSoc,
        target_soc: newTgtSoc,
        max_charging_power_kw: newMaxKw,
        remaining_time_hours: newRemTime,
        priority_tier: newPrio,
      })
      setActionMsg(res.message)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add EV.')
    }
  }

  const handleResetQueue = async () => {
    setActionMsg(null)
    const res = await evService.resetQueue()
    setActionMsg(res.message)
    await loadAll()
  }

  const handleRemoveEv = async (evId: string) => {
    setActionMsg(null)
    setError(null)
    try {
      const res = await evService.removeEvFromQueue(selectedStation, evId)
      setActionMsg(res.message)
      await loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove EV.')
    }
  }

  const handleRunV4 = async () => {
    if (!optData) return
    setV4Loading(true)
    setError(null)
    try {
      const res = await evService.runRollingHorizon({
        station_id: selectedStation,
        usable_power_kw: optData.usable_power_kw,
        horizon_hours: v4Horizon,
        interval_minutes: v4Interval,
        include_test_arrival: v4IncludeTest,
        test_arrival_offset_min: v4Arrival,
        test_ev_id: v4EvId,
        test_soc: v4Soc,
        test_target_soc: v4Target,
        test_battery_kwh: v4Battery,
        test_deadline_hours: v4Deadline,
        test_max_power_kw: v4MaxPower,
        test_priority: v4Priority,
      })
      setV4Result(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Rolling-horizon simulation failed.')
    } finally {
      setV4Loading(false)
    }
  }

  if (loading && !optData) {
    return <LoadingState message="Running PuLP 4.0 power allocation & grid simulation..." />
  }

  const currentStation = stations.find((s) => s.station_id === selectedStation)
  const ratedCap = optData?.rated_capacity_kw ?? currentStation?.rated_power_kw ?? 60

  const powerChartData =
    optData?.allocations.map((a) => ({
      name: a.ev_id,
      model: a.vehicle_model,
      required: a.max_interval_power_kw,
      chargerLimit: a.max_charging_power_kw,
      allocated: a.allocated_power_kw,
    })) ?? []

  const socChartData =
    optData?.allocations.map((a) => ({
      name: `${a.ev_id} (${a.vehicle_model})`,
      currentSoc: a.current_soc,
      deliveredSoc: Math.max(0, Number((a.projected_soc - a.current_soc).toFixed(1))),
      targetSoc: a.target_soc,
    })) ?? []

  return (
    <div className="space-y-6">
      {error && <ErrorBanner message={error} onRetry={loadAll} />}
      {actionMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-700/30 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700" />
          <span>{actionMsg}</span>
        </div>
      )}

      {stations.length > 0 && (
        <EnergyNetworkContainer
          stations={stations}
          selectedStationId={selectedStation}
          onSelectStation={onSelectStation}
          allocatedKw={optData?.total_allocated_kw}
          heightClass="h-[260px] sm:h-[340px]"
        />
      )}

      <div className="glass-panel grid grid-cols-1 gap-5 rounded-2xl p-5 lg:grid-cols-3">
        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#6B6054]">
            Select Charging Station
          </label>
          <select
            value={selectedStation}
            onChange={(e) => onSelectStation(e.target.value)}
            className="w-full rounded-xl border border-[#D5C9B6] bg-[#F7F4EE] px-3.5 py-2.5 text-sm text-[#1E1915] focus:border-teal-700 focus:outline-none"
          >
            {stations.map((s) => (
              <option key={s.station_id} value={s.station_id}>
                {s.station_id} — {s.station_name}
              </option>
            ))}
          </select>
          <p className="text-xs text-[#6B6054]">
            Location: <span className="font-semibold text-[#1E1915]">{optData?.area ?? currentStation?.area ?? 'Kavali'}</span> &bull;{' '}
            {optData?.chargers_desc ?? currentStation?.chargers}
          </p>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[#6B6054]">
            Power Availability Mode
          </label>
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#EFEAE0] p-1 border border-[#D5C9B6]">
            <button
              onClick={() => setHeadroomMode('forecast')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                headroomMode === 'forecast'
                  ? 'bg-[#FCFBF8] text-teal-900 shadow-sm'
                  : 'text-[#6B6054] hover:text-[#1E1915]'
              }`}
            >
              Forecast-aware
            </button>
            <button
              onClick={() => setHeadroomMode('manual')}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                headroomMode === 'manual'
                  ? 'bg-[#FCFBF8] text-teal-900 shadow-sm'
                  : 'text-[#6B6054] hover:text-[#1E1915]'
              }`}
            >
              Manual scenario
            </button>
          </div>
          {headroomMode === 'manual' ? (
            <div className="pt-1">
              <div className="flex justify-between text-xs text-[#3A3129]">
                <span>Usable Station Power</span>
                <span className="font-mono font-semibold text-teal-800">{manualPower.toFixed(1)} kW</span>
              </div>
              <input
                type="range"
                min={0}
                max={Math.max(ratedCap, 1)}
                step={Math.max(0.5, Math.min(2.5, ratedCap / 20))}
                value={manualPower}
                onChange={(e) => setManualPower(Number(e.target.value))}
                className="w-full accent-teal-700"
              />
            </div>
          ) : (
            <p className="text-xs text-[#6B6054]">
              Estimates available headroom by subtracting forecast average load from rated capacity.
            </p>
          )}
        </div>

        <div className="flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-[#6B6054]">
              Grid Alert Audio
            </span>
            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                soundEnabled
                  ? 'border-teal-700/40 bg-teal-700/10 text-teal-900'
                  : 'border-[#D5C9B6] bg-[#F7F4EE] text-[#6B6054]'
              }`}
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              {soundEnabled ? 'Sound On' : 'Sound Off'}
            </button>
          </div>
          <div className="flex gap-2">
            <button
              onClick={loadAll}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-xs font-bold text-[#FCFBF8] transition hover:bg-teal-800"
            >
              <Zap className="h-3.5 w-3.5" />
              Run Optimization
            </button>
            <button
              onClick={handleResetQueue}
              title="Reset EV Queue"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-2.5 text-xs font-semibold text-[#3A3129] hover:border-[#B9AA92]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>
      </div>

      {optData && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E1915]">
              Grid Power Monitor — Simulation
            </h2>
            <span className="text-xs text-[#6B6054]">
              Scenario ceiling: {optData.grid_status.max_grid_capacity_kw.toFixed(1)} kW (simulated, not live telemetry)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <KpiCard title="Rated Capacity" value={`${optData.rated_capacity_kw.toFixed(1)} kW`} icon={Gauge} accent="cyan" />
            <KpiCard title="Current EV Demand" value={`${optData.grid_status.requested_power_kw.toFixed(1)} kW`} icon={BatteryCharging} accent="amber" />
            <KpiCard title="Available Grid" value={`${optData.grid_status.available_grid_power_kw.toFixed(1)} kW`} icon={Zap} accent="emerald" />
            <KpiCard title="Extra Requested" value={`${optData.grid_status.additional_grid_requested_kw.toFixed(1)} kW`} accent="slate" />
            <KpiCard title="Extra Used" value={`${optData.grid_status.additional_grid_used_kw.toFixed(1)} kW`} accent="slate" />
          </div>

          <div
            className={`flex items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs font-medium ${
              optData.grid_status.alert_level === 'limit'
                ? 'border-rose-700/30 bg-rose-50 text-rose-900'
                : optData.grid_status.alert_level === 'additional_grid'
                ? 'border-amber-700/30 bg-amber-50 text-amber-900'
                : 'border-emerald-700/30 bg-emerald-50 text-emerald-900'
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{optData.grid_status.message}</span>
          </div>
        </section>
      )}

      {optData && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold uppercase tracking-wider text-[#1E1915]">
            PuLP 4.0 Optimizer Summary
          </h2>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
            <KpiCard title="Station Capacity" value={`${optData.station_capacity_kw.toFixed(1)} kW`} icon={Gauge} accent="cyan" />
            <KpiCard title="Forecasted Demand" value={`${optData.forecasted_demand_kwh.toFixed(1)} kWh`} subtitle="Hybrid hour forecast" accent="cyan" />
            <KpiCard title="Usable Power" value={`${optData.usable_power_kw.toFixed(1)} kW`} subtitle={optData.headroom_method} accent="emerald" />
            <KpiCard
              title="Total Allocated"
              value={`${optData.total_allocated_kw.toFixed(1)} kW`}
              delta={`${(optData.usable_power_kw - optData.total_allocated_kw).toFixed(1)} kW headroom`}
              icon={Cpu}
              accent="emerald"
            />
            <KpiCard
              title="Solver Status"
              value={optData.is_optimal ? 'Optimal' : optData.status}
              subtitle={`Bg load: ${optData.estimated_background_load_kw.toFixed(1)} kW`}
              accent={optData.is_optimal ? 'emerald' : 'amber'}
            />
          </div>

          <div className="rounded-xl border-l-4 border-teal-700 bg-teal-700/10 px-4 py-3 text-xs text-[#1E1915]">
            <strong className="text-teal-900">Allocation Principle:</strong> Charging power is distributed using diminishing-marginal-utility base/boost optimization based on EV urgency, SOC deficit, remaining energy requirement, departure deadline, and station capacity.
          </div>

          <button
            onClick={() => setShowDemo(!showDemo)}
            className="flex w-full items-center justify-between rounded-xl border border-[#E2D9C8] bg-[#FCFBF8] px-4 py-2.5 text-xs font-semibold text-[#3A3129] hover:border-[#CBBBA3]"
          >
            <span>Why This Solves Unintelligent Single-EV Monopolization</span>
            {showDemo ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showDemo && (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-rose-700/25 bg-rose-50 p-4 text-xs text-[#3A3129] space-y-1.5">
                <div className="font-bold text-rose-800">NAIVE LINEAR OPTIMIZER (BEFORE)</div>
                <p>Station Capacity = 60 kW: EV-01 gets 60 kW (monopolizes capacity), while EV-02 &amp; EV-03 get 0 kW and miss deadlines.</p>
              </div>
              <div className="rounded-xl border border-emerald-700/25 bg-emerald-50 p-4 text-xs text-[#3A3129] space-y-1.5">
                <div className="font-bold text-emerald-800">INTELLIGENT ALLOCATION (AFTER)</div>
                <p>PuLP 4.0 / HiGHS combines SOC deficit + deadline urgency + priority tier with diminishing marginal returns so all queued EVs receive fair base charging.</p>
              </div>
            </div>
          )}
        </section>
      )}

      {optData && optData.allocations.length > 0 ? (
        <section className="space-y-6">
          <div className="glass-panel rounded-2xl p-5">
            <h3 className="mb-4 text-sm font-bold text-[#1E1915]">
              Intelligent Power Allocation Results ({optData.allocations.length} EVs)
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2D9C8] text-[11px] uppercase tracking-wider text-[#6B6054]">
                    <th className="py-2.5 pr-4">EV ID</th>
                    <th className="py-2.5 pr-4">Model</th>
                    <th className="py-2.5 pr-4">SOC</th>
                    <th className="py-2.5 pr-4">Target</th>
                    <th className="py-2.5 pr-4">Need (kWh)</th>
                    <th className="py-2.5 pr-4">Deadline (h)</th>
                    <th className="py-2.5 pr-4">Priority</th>
                    <th className="py-2.5 pr-4 text-teal-800">Allocated (kW)</th>
                    <th className="py-2.5 pr-4">Next Hr (kWh)</th>
                    <th className="py-2.5 pr-4 text-emerald-800">Proj. SOC</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0] font-mono">
                  {optData.allocations.map((r) => (
                    <tr key={r.ev_id} className="hover:bg-[#F7F4EE]">
                      <td className="py-2.5 pr-4 font-semibold text-[#1E1915]">{r.ev_id}</td>
                      <td className="py-2.5 pr-4 font-sans text-[#3A3129]">{r.vehicle_model}</td>
                      <td className="py-2.5 pr-4 text-[#4A3F35]">{r.current_soc.toFixed(1)}%</td>
                      <td className="py-2.5 pr-4 text-[#4A3F35]">{r.target_soc.toFixed(1)}%</td>
                      <td className="py-2.5 pr-4 text-[#4A3F35]">{r.required_energy_kwh.toFixed(1)}</td>
                      <td className="py-2.5 pr-4 text-[#4A3F35]">{r.remaining_time_hours.toFixed(2)}h</td>
                      <td className="py-2.5 pr-4 font-sans">
                        <span className="rounded-full bg-[#EFEAE0] px-2 py-0.5 text-[11px] font-medium text-[#3A3129]">
                          {r.priority_tier}
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-bold text-teal-800">{r.allocated_power_kw.toFixed(2)}</td>
                      <td className="py-2.5 pr-4 text-[#3A3129]">{r.energy_delivered_next_hour_kwh.toFixed(2)}</td>
                      <td className="py-2.5 pr-4 font-bold text-emerald-800">{r.projected_soc.toFixed(1)}%</td>
                      <td className="py-2.5 text-right">
                        <button
                          onClick={() => handleRemoveEv(r.ev_id)}
                          title={`Remove ${r.ev_id}`}
                          className="rounded-lg p-1.5 text-[#6B6054] hover:bg-rose-100 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:gap-6 xl:grid-cols-2">
            <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
              <h3 className="mb-3 text-sm font-bold text-[#1E1915]">
                Power Comparison: Required vs. Charger Limit vs. Allocated
              </h3>
              <div className="h-60 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={powerChartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                    <XAxis dataKey="name" stroke="#6B6054" fontSize={11} />
                    <YAxis stroke="#6B6054" fontSize={11} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <ReferenceLine
                      y={optData.usable_power_kw}
                      stroke="#B91C1C"
                      strokeDasharray="4 4"
                      label={{ value: `Usable: ${optData.usable_power_kw.toFixed(1)} kW`, fill: '#B91C1C', fontSize: 11 }}
                    />
                    <Bar dataKey="required" name="Required (kW)" fill="#D97706" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="chargerLimit" name="Charger Limit (kW)" fill="#8C7E6E" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="allocated" name="Allocated (kW)" fill="#0F766E" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="glass-panel min-w-0 rounded-2xl p-4 sm:p-5">
              <h3 className="mb-3 text-sm font-bold text-[#1E1915]">
                State of Charge (SOC) Progression in Next Hour
              </h3>
              <div className="h-60 sm:h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={socChartData} layout="vertical">
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                    <XAxis type="number" domain={[0, 100]} stroke="#6B6054" fontSize={11} />
                    <YAxis type="category" dataKey="name" width={130} stroke="#6B6054" fontSize={11} />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="currentSoc" name="Current SOC (%)" stackId="a" fill="#CBBBA3" />
                    <Bar dataKey="deliveredSoc" name="Delivered Next Hr (%)" stackId="a" fill="#0F766E" radius={[0, 4, 4, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <EmptyState
          title={`No active EV requests at ${selectedStation}`}
          description="Add a simulated EV to the queue below or upload an EV Requests CSV in the sidebar."
        />
      )}

      <section className="glass-panel rounded-2xl p-5">
        <button
          onClick={() => setShowAddEv(!showAddEv)}
          className="flex w-full items-center justify-between text-sm font-bold text-[#1E1915]"
        >
          <span className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-teal-700" />
            Simulate / Add an EV to Queue ({selectedStation})
          </span>
          {showAddEv ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showAddEv && (
          <form onSubmit={handleAddEv} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="text-xs font-medium text-[#6B6054]">EV ID</label>
              <input value={newEvId} onChange={(e) => setNewEvId(e.target.value)} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm" required />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Vehicle Model</label>
              <input value={newModel} onChange={(e) => setNewModel(e.target.value)} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Battery Capacity (kWh)</label>
              <input type="number" min={10} max={200} step={5} value={newBat} onChange={(e) => setNewBat(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm font-mono" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Max Charger Power (kW)</label>
              <input type="number" min={3.3} max={150} step={5} value={newMaxKw} onChange={(e) => setNewMaxKw(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm font-mono" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Current SOC ({newCurSoc}%)</label>
              <input type="range" min={5} max={95} step={5} value={newCurSoc} onChange={(e) => setNewCurSoc(Number(e.target.value))} className="mt-2 w-full accent-teal-700" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Target SOC ({newTgtSoc}%)</label>
              <input type="range" min={50} max={100} step={5} value={newTgtSoc} onChange={(e) => setNewTgtSoc(Number(e.target.value))} className="mt-2 w-full accent-emerald-700" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Remaining Time (h)</label>
              <input type="number" min={0.25} max={8} step={0.25} value={newRemTime} onChange={(e) => setNewRemTime(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm font-mono" />
            </div>
            <div>
              <label className="text-xs font-medium text-[#6B6054]">Priority Tier</label>
              <select value={newPrio} onChange={(e) => setNewPrio(e.target.value)} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-1.5 text-sm">
                <option>Emergency / Fleet</option>
                <option>High</option>
                <option>Normal</option>
                <option>Low</option>
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
              <button type="submit" className="rounded-xl bg-teal-700 px-5 py-2 text-xs font-bold text-[#FCFBF8] hover:bg-teal-800">
                Add to Simulation Queue &amp; Re-Optimize
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="glass-panel rounded-2xl p-5">
        <button
          onClick={() => setShowV4Lab(!showV4Lab)}
          className="flex w-full items-center justify-between text-sm font-bold text-[#1E1915]"
        >
          <span className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-teal-700" />
            V4 Research Lab — Rolling Horizon &amp; Policy Comparison
          </span>
          {showV4Lab ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {showV4Lab && (
          <div className="mt-4 space-y-4">
            <p className="text-xs text-[#6B6054]">
              Re-plans every {v4Interval} minutes, updates simulated SOC/energy after each slot, and compares FCFS, Priority-based, and Proposed weighted-fair allocation.
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="text-xs font-medium text-[#6B6054]">Simulation Horizon</label>
                <select value={v4Horizon} onChange={(e) => setV4Horizon(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-2 text-sm">
                  {[2, 4, 6, 8].map((h) => <option key={h} value={h}>{h} hours</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#6B6054]">Re-optimization Interval</label>
                <select value={v4Interval} onChange={(e) => setV4Interval(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-2 text-sm">
                  {[15, 30, 60].map((m) => <option key={m} value={m}>Every {m} minutes</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs font-medium text-[#6B6054]">Test Arrival Offset (min)</label>
                <input type="number" min={0} max={360} step={15} value={v4Arrival} onChange={(e) => setV4Arrival(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-[#D5C9B6] bg-[#F7F4EE] px-3 py-2 text-sm font-mono" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs text-[#3A3129]">
                <input type="checkbox" checked={v4IncludeTest} onChange={(e) => setV4IncludeTest(e.target.checked)} className="accent-teal-700" />
                Include mid-horizon test arrival ({v4EvId}, {v4Soc}%→{v4Target}%, {v4Battery} kWh)
              </label>
              <button
                onClick={handleRunV4}
                disabled={v4Loading}
                className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-4 py-2 text-xs font-bold text-[#FCFBF8] hover:bg-teal-800 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {v4Loading ? 'Running Benchmark...' : 'Run V4 Rolling-Horizon Benchmark'}
              </button>
            </div>

            {v4IncludeTest && (
              <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#E2D9C8] bg-[#F7F4EE] p-3 sm:grid-cols-7">
                <div>
                  <label className="text-[11px] text-[#6B6054]">EV ID</label>
                  <input value={v4EvId} onChange={(e) => setV4EvId(e.target.value)} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">SOC %</label>
                  <input type="number" min={0} max={95} value={v4Soc} onChange={(e) => setV4Soc(Number(e.target.value))} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs font-mono" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">Target %</label>
                  <input type="number" min={5} max={100} value={v4Target} onChange={(e) => setV4Target(Number(e.target.value))} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs font-mono" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">Battery kWh</label>
                  <input type="number" min={10} max={200} value={v4Battery} onChange={(e) => setV4Battery(Number(e.target.value))} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs font-mono" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">Charger kW</label>
                  <input type="number" min={3.3} max={150} step={5} value={v4MaxPower} onChange={(e) => setV4MaxPower(Number(e.target.value))} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs font-mono" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">Deadline (h)</label>
                  <input type="number" min={0.25} max={8} step={0.25} value={v4Deadline} onChange={(e) => setV4Deadline(Number(e.target.value))} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs font-mono" />
                </div>
                <div>
                  <label className="text-[11px] text-[#6B6054]">Priority</label>
                  <select value={v4Priority} onChange={(e) => setV4Priority(e.target.value)} className="mt-1 w-full rounded border border-[#D5C9B6] bg-[#FCFBF8] px-2 py-1 text-xs">
                    <option>Emergency / Fleet</option>
                    <option>High</option>
                    <option>Normal</option>
                    <option>Low</option>
                  </select>
                </div>
              </div>
            )}

            {v4Result && v4Result.summaries.length > 0 && (
              <div className="space-y-4">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E2D9C8] text-[11px] uppercase text-[#6B6054]">
                        <th className="py-2 pr-4">Policy</th>
                        <th className="py-2 pr-4">Energy Delivered</th>
                        <th className="py-2 pr-4">Missed Deadlines</th>
                        <th className="py-2 pr-4">Avg Wait</th>
                        <th className="py-2 pr-4">Utilization</th>
                        <th className="py-2">EVs Served</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] font-mono">
                      {v4Result.summaries.map((s) => (
                        <tr key={s.policy}>
                          <td className="py-2 pr-4 font-sans font-semibold text-[#1E1915]">{s.policy}</td>
                          <td className="py-2 pr-4 font-semibold text-teal-800">{s.energy_delivered_kwh.toFixed(2)} kWh</td>
                          <td className="py-2 pr-4">{s.evs_missed_deadline}</td>
                          <td className="py-2 pr-4">{s.avg_wait_min.toFixed(1)} min</td>
                          <td className="py-2 pr-4">{s.station_utilization_pct.toFixed(1)}%</td>
                          <td className="py-2">{s.evs_served}/{s.ev_count}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {v4Result.timeline.length > 0 && (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={v4Result.timeline}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2D9C8" />
                        <XAxis dataKey="minute" stroke="#6B6054" fontSize={11} />
                        <YAxis stroke="#6B6054" fontSize={11} />
                        <Tooltip contentStyle={TOOLTIP_STYLE} />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Line type="monotone" dataKey="FCFS" stroke="#D97706" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="Priority-based" stroke="#6B6054" strokeWidth={2} dot={false} />
                        <Line type="monotone" dataKey="Proposed weighted-fair" stroke="#0F766E" strokeWidth={2.5} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {tripData && (
        <section className="glass-panel rounded-2xl p-5">
          <button
            onClick={() => setShowTrip(!showTrip)}
            className="flex w-full items-center justify-between text-sm font-bold text-[#1E1915]"
          >
            <span className="flex items-center gap-2">
              <Navigation className="h-4 w-4 text-teal-700" />
              Station Travel Recommendation &amp; Comparison (Trip Planner — {requiredEnergy} kWh)
            </span>
            {showTrip ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>

          {showTrip && (
            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {tripData.best_station && (
                  <div className="rounded-xl border border-emerald-700/30 bg-emerald-50 p-4 space-y-2">
                    <span className="rounded-full bg-emerald-700/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-900">
                      AI RECOMMENDED
                    </span>
                    <div className="text-lg font-bold text-[#1E1915]">{tripData.best_station.station_id}</div>
                    <div className="text-xs text-[#4A3F35]">{tripData.best_station.station_name}</div>
                    <div className="grid grid-cols-4 gap-2 pt-2 text-xs">
                      <div><div className="text-[#6B6054]">Congestion</div><div className="font-semibold">{tripData.best_station.congestion}</div></div>
                      <div><div className="text-[#6B6054]">Power</div><div className="font-mono font-semibold">{tripData.best_station.charger_power_kw} kW</div></div>
                      <div><div className="text-[#6B6054]">Wait</div><div className="font-mono font-semibold">{tripData.best_station.estimated_wait_min} min</div></div>
                      <div><div className="text-[#6B6054]">Charge</div><div className="font-mono font-semibold">{tripData.best_station.estimated_charge_min} min</div></div>
                    </div>
                  </div>
                )}
                {tripData.fastest_station && (
                  <div className="rounded-xl border border-amber-700/30 bg-amber-50 p-4 space-y-2">
                    <span className="rounded-full bg-amber-700/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
                      FASTEST CHARGER
                    </span>
                    <div className="text-lg font-bold text-[#1E1915]">{tripData.fastest_station.station_id}</div>
                    <div className="font-mono text-2xl font-bold text-amber-800">
                      {tripData.fastest_station.charger_power_kw} kW
                    </div>
                    <div className="text-xs text-[#4A3F35]">{tripData.fastest_station.station_name}</div>
                  </div>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2D9C8] text-[11px] uppercase text-[#6B6054]">
                      <th className="py-2 pr-4">Rank</th>
                      <th className="py-2 pr-4">Station</th>
                      <th className="py-2 pr-4">Pred. Energy</th>
                      <th className="py-2 pr-4">Congestion</th>
                      <th className="py-2 pr-4">Chargers</th>
                      <th className="py-2 pr-4">Power</th>
                      <th className="py-2 pr-4">Wait</th>
                      <th className="py-2 pr-4">Charge</th>
                      <th className="py-2">Total Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] font-mono">
                    {tripData.recommendations.map((r) => (
                      <tr key={r.station_id}>
                        <td className="py-2 pr-4 font-bold text-teal-800">{r.rank}</td>
                        <td className="py-2 pr-4 font-sans text-[#1E1915]">{r.station_id}</td>
                        <td className="py-2 pr-4">{r.predicted_energy_kwh} kWh</td>
                        <td className="py-2 pr-4 font-sans">{r.congestion}</td>
                        <td className="py-2 pr-4">{r.num_chargers}</td>
                        <td className="py-2 pr-4">{r.charger_power_kw} kW</td>
                        <td className="py-2 pr-4">{r.estimated_wait_min} min</td>
                        <td className="py-2 pr-4">{r.estimated_charge_min} min</td>
                        <td className="py-2 font-bold text-emerald-800">{r.total_time_min} min</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  )
}
