import { useState } from 'react'
import {
  Activity,
  BarChart3,
  Brain,
  ChevronDown,
  ChevronUp,
  Globe,
  MapPin,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  SlidersHorizontal,
  TrendingUp,
  Upload,
  X,
  Zap,
} from 'lucide-react'
import { evService } from '../../services/evService'

export type NavTab = 'overview' | 'allocation' | 'forecast' | 'stations' | 'analytics' | 'model'

export const NAV_ITEMS: Array<{ id: NavTab; label: string; shortLabel: string; icon: typeof Zap }> = [
  { id: 'overview', label: 'Network Overview', shortLabel: 'Overview', icon: Globe },
  { id: 'allocation', label: 'Power Allocation', shortLabel: 'Allocation', icon: Zap },
  { id: 'forecast', label: '24-Hour Forecast', shortLabel: 'Forecast', icon: TrendingUp },
  { id: 'stations', label: 'Charging Stations', shortLabel: 'Stations', icon: MapPin },
  { id: 'analytics', label: 'Historical Analytics', shortLabel: 'Analytics', icon: BarChart3 },
  { id: 'model', label: 'Model & Methodology', shortLabel: 'Model', icon: Brain },
]

interface TripAndSettingsProps {
  requiredEnergy: number
  onRequiredEnergyChange: (val: number) => void
  forecastMode: 'today' | 'custom'
  onForecastModeChange: (mode: 'today' | 'custom') => void
  forecastDate: string
  onForecastDateChange: (date: string) => void
  blend: number
  onBlendChange: (val: number) => void
  onFindBestStation: () => void
  onDatasetUploaded: () => void
}

export function TripAndSettingsPanel({
  requiredEnergy,
  onRequiredEnergyChange,
  forecastMode,
  onForecastModeChange,
  forecastDate,
  onForecastDateChange,
  blend,
  onBlendChange,
  onFindBestStation,
  onDatasetUploaded,
}: TripAndSettingsProps) {
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const [uploadMsg, setUploadMsg] = useState<string | null>(null)
  const [uploadErr, setUploadErr] = useState<string | null>(null)

  const handleFile = async (datasetType: string, file: File | undefined) => {
    if (!file) return
    setUploadMsg(null)
    setUploadErr(null)
    try {
      const res = await evService.uploadCsv(datasetType, file)
      setUploadMsg(res.message)
      onDatasetUploaded()
    } catch (err) {
      setUploadErr(err instanceof Error ? err.message : 'Upload failed')
    }
  }

  return (
    <div className="space-y-5">
      <div className="space-y-3.5">
        <div className="text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">
          Trip Planning
        </div>

        <div className="space-y-1.5">
          <label htmlFor="trip-energy-input" className="block text-xs font-semibold text-[#3A3129]">
            Energy Required (kWh)
          </label>
          <input
            id="trip-energy-input"
            type="number"
            min={5}
            max={100}
            step={5}
            value={requiredEnergy}
            onChange={(e) => onRequiredEnergyChange(Number(e.target.value))}
            className="min-h-[44px] w-full rounded-lg border border-[#D5C9B6] bg-[#FCFBF8] px-3 py-2 font-mono text-sm text-[#1E1915] focus:border-[#315C46] focus:outline-none"
          />
          <p className="text-[11px] text-[#6B6054]">~120–140 km range per 20 kWh</p>
        </div>

        <div className="space-y-2">
          <span className="block text-xs font-semibold text-[#3A3129]">Forecast Date</span>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#D5C9B6] bg-[#E4DDD0] p-1">
            <button
              type="button"
              onClick={() => onForecastModeChange('today')}
              className={`min-h-[38px] rounded-md py-1.5 text-xs font-semibold transition ${
                forecastMode === 'today'
                  ? 'bg-[#FCFBF8] text-[#315C46] shadow-sm'
                  : 'text-[#6B6054] hover:text-[#1E1915]'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => onForecastModeChange('custom')}
              className={`min-h-[38px] rounded-md py-1.5 text-xs font-semibold transition ${
                forecastMode === 'custom'
                  ? 'bg-[#FCFBF8] text-[#315C46] shadow-sm'
                  : 'text-[#6B6054] hover:text-[#1E1915]'
              }`}
            >
              Choose date
            </button>
          </div>
          {forecastMode === 'custom' && (
            <input
              type="date"
              aria-label="Choose forecast date"
              value={forecastDate}
              onChange={(e) => onForecastDateChange(e.target.value)}
              className="min-h-[44px] w-full rounded-lg border border-[#D5C9B6] bg-[#FCFBF8] px-3 py-1.5 font-mono text-xs text-[#1E1915] focus:border-[#315C46] focus:outline-none"
            />
          )}
        </div>

        <button
          type="button"
          onClick={onFindBestStation}
          className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#315C46] px-4 py-2.5 text-xs font-bold text-[#F5F1E8] shadow-sm transition hover:bg-[#274A38]"
        >
          <Search className="h-3.5 w-3.5" />
          Find Best Station
        </button>
      </div>

      <div className="border-t border-[#DED4C2] pt-4">
        <button
          type="button"
          onClick={() => setAdvancedOpen(!advancedOpen)}
          aria-expanded={advancedOpen}
          className="flex min-h-[44px] w-full items-center justify-between py-1.5 text-xs font-semibold text-[#3A3129] hover:text-[#315C46]"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#6B6054]" />
            Advanced / Model Settings
          </span>
          {advancedOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>

        {advancedOpen && (
          <div className="mt-3 space-y-4">
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-[#6B6054]">XGBoost Weight</span>
                <span className="font-mono font-semibold text-[#315C46]">{blend.toFixed(2)}</span>
              </div>
              <input
                type="range"
                aria-label="XGBoost Weight"
                min={0}
                max={1}
                step={0.05}
                value={blend}
                onChange={(e) => onBlendChange(Number(e.target.value))}
                className="w-full accent-[#315C46]"
              />
              <p className="text-[11px] text-[#6B6054]">
                LSTM weight: {(1 - blend).toFixed(2)}. Models cached on backend.
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-[#3A3129]">
                <Upload className="h-3.5 w-3.5 text-[#315C46]" />
                Custom CSV Uploads
              </div>
              {[
                { key: 'sessions', label: 'Session CSV' },
                { key: 'hourly', label: 'Hourly usage CSV' },
                { key: 'stations', label: 'Station CSV' },
                { key: 'events', label: 'Events CSV' },
                { key: 'ev_requests', label: 'EV Requests CSV' },
              ].map((u) => (
                <label
                  key={u.key}
                  className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-lg border border-[#D5C9B6] bg-[#FCFBF8] px-2.5 py-1.5 text-[11px] text-[#3A3129] hover:border-[#315C46]/50"
                >
                  <span>{u.label}</span>
                  <span className="font-semibold text-[#315C46]">Browse</span>
                  <input
                    type="file"
                    accept=".csv"
                    className="hidden"
                    onChange={(e) => handleFile(u.key, e.target.files?.[0])}
                  />
                </label>
              ))}
              {uploadMsg && <p className="text-[11px] font-medium text-emerald-800">{uploadMsg}</p>}
              {uploadErr && <p className="text-[11px] font-medium text-rose-700">{uploadErr}</p>}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

interface SidebarProps extends TripAndSettingsProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  collapsed?: boolean
  onToggleCollapse?: () => void
  onCloseMobile?: () => void
}

export function Sidebar({
  activeTab,
  onSelectTab,
  collapsed = true,
  onToggleCollapse,
  onCloseMobile,
  ...tripProps
}: SidebarProps) {
  return (
    <aside
      aria-label="Primary Navigation Rail"
      className={`safe-top safe-bottom relative z-30 flex h-full flex-col border-r border-[#DED6C6] bg-[#EDE7DA] py-4 transition-all duration-200 ${
        collapsed ? 'w-[72px] items-center px-2' : 'w-72 px-4 overflow-y-auto'
      }`}
    >
      {/* Brand Logo at Top */}
      <div
        className={`flex w-full items-center border-b border-[#D8CFC0] pb-4 ${
          collapsed ? 'flex-col gap-3' : 'justify-between px-1'
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectTab('overview')}
          aria-label="Kavali EV Home"
          className="flex items-center gap-3 text-left"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#315C46] text-[#F5F1E8] shadow-sm">
            <Activity className="h-5 w-5" />
          </div>
          {!collapsed && (
            <div>
              <div className="text-sm font-extrabold tracking-tight text-[#1E1915]">KAVALI EV</div>
              <div className="text-[11px] font-semibold text-[#315C46]">Demand Intelligence</div>
            </div>
          )}
        </button>

        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[#D5C9B6] bg-[#F5F1E8] text-[#1E1915] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Vertical Navigation Icons */}
      <nav aria-label="Main Navigation" className="mt-4 flex w-full flex-1 flex-col gap-2">
        {!collapsed && (
          <div className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-[#6B6054]">
            Navigation
          </div>
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const active = activeTab === item.id
          return (
            <div key={item.id} className="group relative flex w-full justify-center">
              <button
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                className={`flex min-h-[46px] w-full items-center rounded-xl text-sm font-semibold transition-all ${
                  collapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } ${
                  active
                    ? 'border border-[#C8D7BE] bg-[#DDE7D8] text-[#315C46] shadow-sm'
                    : 'border border-transparent text-[#4A3F35] hover:bg-[#E4DDD0] hover:text-[#1E1915]'
                }`}
              >
                <Icon className={`h-5 w-5 shrink-0 ${active ? 'text-[#315C46]' : 'text-[#6B6054]'}`} />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </button>

              {/* Desktop Hover Tooltip when Collapsed */}
              {collapsed && (
                <div
                  role="tooltip"
                  className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-[#C8D7BE] bg-[#1E1915] px-2.5 py-1.5 text-xs font-semibold text-[#F5F1E8] opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
                >
                  {item.label}
                </div>
              )}
            </div>
          )
        })}

        {/* Trip Planning & Settings when Expanded */}
        {!collapsed && (
          <div className="mt-4 border-t border-[#DED4C2] pt-4">
            <TripAndSettingsPanel {...tripProps} />
          </div>
        )}
      </nav>

      {/* Dedicated Expand / Collapse Control at Bottom */}
      {onToggleCollapse && (
        <div className="mt-auto w-full border-t border-[#DED4C2] pt-3">
          <div className="group relative flex justify-center">
            <button
              type="button"
              onClick={onToggleCollapse}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-expanded={!collapsed}
              className={`flex min-h-[44px] w-full items-center rounded-xl border border-[#D5C9B6] bg-[#F5F1E8] text-xs font-semibold text-[#3A3129] transition hover:border-[#315C46] hover:text-[#315C46] ${
                collapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
              }`}
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4 shrink-0" />
              ) : (
                <>
                  <PanelLeftClose className="h-4 w-4 shrink-0" />
                  <span>Collapse Sidebar</span>
                </>
              )}
            </button>
            {collapsed && (
              <div
                role="tooltip"
                className="pointer-events-none absolute left-[calc(100%+10px)] top-1/2 z-50 -translate-y-1/2 whitespace-nowrap rounded-lg border border-[#C8D7BE] bg-[#1E1915] px-2.5 py-1.5 text-xs font-semibold text-[#F5F1E8] opacity-0 shadow-md transition-opacity duration-150 group-hover:opacity-100"
              >
                Expand Sidebar
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  )
}
