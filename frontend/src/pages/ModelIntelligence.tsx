import { useEffect, useState } from 'react'
import { Brain, CheckCircle2, Cpu, Database, Layers } from 'lucide-react'
import { evService } from '../services/evService'
import type { ModelInfoResponse } from '../types/api'
import { KpiCard } from '../components/cards/KpiCard'
import { ErrorBanner, LoadingState } from '../components/common/StateViews'

export function ModelIntelligence({ refreshKey }: { refreshKey: number }) {
  const [info, setInfo] = useState<ModelInfoResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = async () => {
    setLoading(true)
    setError(null)
    try {
      setInfo(await evService.getModelInfo())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load model info.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [refreshKey])

  if (loading && !info) return <LoadingState message="Calculating chronological XGBoost validation metrics..." />
  if (error) return <ErrorBanner message={error} onRetry={load} />
  if (!info) return null

  return (
    <div className="space-y-6">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-[#1E1915]">
          <Brain className="h-5 w-5 text-teal-700" />
          Model Architecture, Validation &amp; Methodology
        </h2>
        <p className="text-xs text-[#6B6054]">
          Chronological 7-day holdout validation and hybrid forecasting pipeline details.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard title="Validation MAE" value={`${info.validation.mae.toFixed(2)} kWh`} subtitle={`${info.validation.validation_rows} holdout hours`} icon={CheckCircle2} accent="emerald" />
        <KpiCard title="Validation RMSE" value={`${info.validation.rmse.toFixed(2)} kWh`} subtitle="7-day chronological split" icon={Cpu} accent="cyan" />
        <KpiCard title="Validation MAPE" value={`${info.validation.mape.toFixed(2)}%`} subtitle="Mean absolute % error" icon={Layers} accent="amber" />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs text-[#3A3129]">
          <h3 className="text-sm font-bold text-[#1E1915]">Forecasting &amp; Optimization Stack</h3>
          <p><strong className="text-teal-800">Primary Model:</strong> {info.primary_model}</p>
          <p><strong className="text-emerald-800">Secondary Model:</strong> {info.secondary_model}</p>
          <p><strong>Ensemble:</strong> {info.ensemble_method}</p>
          <p><strong>Target Variable:</strong> <span className="font-mono">{info.target_variable}</span></p>
          <p><strong>Holdout Rationale:</strong> {info.holdout_strategy}. Random cross-validation leaks future information into past predictions.</p>
          <div className="flex flex-wrap gap-2 pt-2">
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${info.tensorflow_available ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
              TensorFlow LSTM: {info.tensorflow_available ? 'Active' : 'Fallback'}
            </span>
            <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${info.pulp_available ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}`}>
              PuLP 4.0 Solver: {info.pulp_available ? 'Active' : 'SciPy HiGHS Fallback'}
            </span>
          </div>
        </div>

        <div className="glass-panel rounded-2xl p-5 space-y-3 text-xs text-[#3A3129]">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#1E1915]">
            <Database className="h-4 w-4 text-teal-700" />
            Dataset Coverage
          </h3>
          {info.session_records > 0 && (
            <p>
              <strong>Session Dataset:</strong>{' '}
              <span className="font-mono font-semibold text-teal-800">{info.session_records.toLocaleString()}</span> records ({info.session_date_min} to {info.session_date_max})
            </p>
          )}
          <p>
            <strong>Hourly Dataset:</strong>{' '}
            <span className="font-mono font-semibold text-emerald-800">{info.hourly_records.toLocaleString()}</span> station-hour observations across {info.station_count} Kavali stations.
          </p>
          <div className="pt-2">
            <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">
              Engineered Predictor Set ({info.features.length} features)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {info.features.map((f) => (
                <span key={f} className="rounded-md border border-[#D5C9B6] bg-[#F7F4EE] px-2 py-0.5 font-mono text-[11px] text-[#3A3129]">
                  {f}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="glass-panel rounded-2xl p-5 space-y-2 text-xs text-[#3A3129]">
        <h3 className="text-sm font-bold text-amber-800">Model &amp; Operational Limitations</h3>
        <ul className="list-disc pl-5 space-y-1 text-[#6B6054]">
          <li>The supplied Kavali dataset is synthetic; model forecasts demonstrate architecture behavior and should not be presented as measured real-world utility demand.</li>
          <li>Forecast-aware headroom is an estimate derived from hourly energy forecasts, not live utility meter telemetry.</li>
          <li>The PuLP 4.0 single-interval optimizer maximizes weighted marginal utility for the current slot; it does not guarantee every EV meets its departure deadline under severe congestion.</li>
          <li>The V4 rolling-horizon proposed policy uses weighted max-min fairness (a heuristic, not a globally optimal multi-period MILP).</li>
        </ul>
      </div>
    </div>
  )
}
