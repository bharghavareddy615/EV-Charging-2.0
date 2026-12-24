import { Zap } from 'lucide-react'
import type { StationForecastPoint, StationSummaryItem } from '../../types/api'

interface FallbackProps {
  stations: StationSummaryItem[]
  selectedStationId: string
  onSelectStation: (stationId: string) => void
  stationForecasts?: StationForecastPoint[]
  allocatedKw?: number
  reason?: string
}

export function EnergyNetworkFallback2D({
  stations,
  selectedStationId,
  onSelectStation,
  stationForecasts = [],
  allocatedKw,
  reason = '2D Network View',
}: FallbackProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#C8D7BE] bg-[#DDE7D8]/45 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-[#315C46]">
            Kavali Smart EV Energy Network ({reason})
          </div>
          <p className="text-[11px] text-[#5A5045]">
            Conceptual network layout &bull; Data from FastAPI station, forecast &amp; PuLP responses
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stations.map((s) => {
          const isSel = s.station_id === selectedStationId
          const fc = stationForecasts.find((f) => f.station_id === s.station_id)
          const avgKwh = fc
            ? fc.hourly_kwh.reduce((a, b) => a + b, 0) / Math.max(fc.hourly_kwh.length, 1)
            : s.avg_daily_kwh / 24

          return (
            <button
              key={s.station_id}
              onClick={() => onSelectStation(s.station_id)}
              className={`group rounded-xl border p-4 text-left transition-all ${
                isSel
                  ? 'border-teal-700 bg-[#FCFBF8] shadow-md'
                  : 'border-[#D8CCB8] bg-[#FAF7F2] hover:border-[#B9AA92]'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-sm font-bold text-teal-800">{s.station_id}</span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px] font-semibold ${
                    isSel ? 'bg-teal-700/15 text-teal-900' : 'bg-[#EFEAE0] text-[#4A3F35]'
                  }`}
                >
                  <Zap className="h-3 w-3" />
                  {s.rated_power_kw.toFixed(1)} kW
                </span>
              </div>
              <div className="mt-2 line-clamp-1 text-xs font-semibold text-[#1E1915]">
                {s.station_name}
              </div>
              <div className="mt-1 text-[11px] text-[#6B6054]">
                {s.area} &bull; {s.num_chargers} charger{s.num_chargers > 1 ? 's' : ''}
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#E2D9C8] pt-2 font-mono text-[11px]">
                <span className="text-[#6B6054]">Avg/hr: {avgKwh.toFixed(1)} kWh</span>
                {isSel && allocatedKw !== undefined && (
                  <span className="font-semibold text-teal-800">Alloc: {allocatedKw.toFixed(1)} kW</span>
                )}
              </div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
