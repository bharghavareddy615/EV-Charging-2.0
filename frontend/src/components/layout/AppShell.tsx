import { useEffect, useState, type ReactNode } from 'react'
import {
  Activity,
  BarChart3,
  Brain,
  Calendar,
  Globe,
  LayoutGrid,
  MapPin,
  TrendingUp,
  X,
  Zap,
} from 'lucide-react'
import { Sidebar, TripAndSettingsPanel, type NavTab } from './Sidebar'

const TAB_TITLES: Record<NavTab, string> = {
  overview: 'EV Demand Intelligence Overview',
  allocation: 'Intelligent Power Allocation',
  forecast: '24-Hour Demand Forecast',
  stations: 'Charging Stations',
  analytics: 'Historical Analytics',
  model: 'Model & Methodology',
}

const MOBILE_PRIMARY_TABS: Array<{ id: NavTab; label: string; icon: typeof Zap }> = [
  { id: 'overview', label: 'Overview', icon: Globe },
  { id: 'allocation', label: 'Allocation', icon: Zap },
  { id: 'forecast', label: 'Forecast', icon: TrendingUp },
  { id: 'stations', label: 'Stations', icon: MapPin },
]

interface AppShellProps {
  activeTab: NavTab
  onSelectTab: (tab: NavTab) => void
  requiredEnergy: number
  onRequiredEnergyChange: (val: number) => void
  forecastMode: 'today' | 'custom'
  onForecastModeChange: (mode: 'today' | 'custom') => void
  forecastDate: string
  onForecastDateChange: (date: string) => void
  effectiveDate: string
  selectedStation: string
  backendStatus: 'checking' | 'online' | 'offline'
  backendVersion?: string
  blend: number
  onBlendChange: (val: number) => void
  onFindBestStation: () => void
  onDatasetUploaded: () => void
  children: ReactNode
}

export function AppShell({
  children,
  effectiveDate,
  selectedStation,
  backendStatus,
  backendVersion,
  ...sidebarProps
}: AppShellProps) {
  const [desktopExpanded, setDesktopExpanded] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    if (!moreOpen) return
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [moreOpen])

  const handleSelectTab = (tab: NavTab) => {
    sidebarProps.onSelectTab(tab)
    setMoreOpen(false)
  }

  const handleFindBestStation = () => {
    sidebarProps.onFindBestStation()
    setMoreOpen(false)
  }

  const isMoreTabActive =
    sidebarProps.activeTab === 'analytics' || sidebarProps.activeTab === 'model'

  return (
    <div className="flex h-[100dvh] w-full overflow-hidden bg-[#F5F1E8] text-[#1E1915]">
      {/* Desktop & Tablet (768px+): Fixed 72px Icon-First Rail (expandable to 288px) */}
      <div className="hidden md:block h-full shrink-0">
        <Sidebar
          {...sidebarProps}
          onSelectTab={handleSelectTab}
          onFindBestStation={handleFindBestStation}
          collapsed={!desktopExpanded}
          onToggleCollapse={() => setDesktopExpanded((e) => !e)}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="safe-top flex items-center justify-between gap-2 border-b border-[#E2DACB] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#315C46] text-[#F5F1E8] md:hidden">
              <Activity className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <h1 className="flex items-center gap-1.5 truncate text-sm font-extrabold tracking-tight text-[#1E1915] sm:gap-2 sm:text-lg">
                <Zap className="hidden h-4 w-4 shrink-0 text-[#315C46] sm:inline" />
                <span className="truncate">{TAB_TITLES[sidebarProps.activeTab]}</span>
              </h1>
              <p className="hidden text-xs text-[#6B6054] sm:block">
                Kavali EV Charging Intelligence &bull; AI Demand Forecasting &amp; PuLP 4.0 Optimization
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-lg border border-[#C8D7BE] bg-[#DDE7D8] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#315C46] sm:inline-flex">
              <MapPin className="h-3.5 w-3.5 text-[#315C46]" />
              {selectedStation}
            </span>
            {(sidebarProps.activeTab === 'overview' ||
              sidebarProps.activeTab === 'allocation' ||
              sidebarProps.activeTab === 'forecast') && (
              <span className="hidden items-center gap-1.5 rounded-lg border border-[#D5C9B6] bg-[#EFEAE0] px-2.5 py-1 font-mono text-[11px] text-[#3A3129] md:inline-flex">
                <Calendar className="h-3.5 w-3.5 text-[#315C46]" />
                {effectiveDate}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                backendStatus === 'online'
                  ? 'border-emerald-700/30 bg-emerald-50 text-emerald-800'
                  : backendStatus === 'checking'
                  ? 'border-amber-700/30 bg-amber-50 text-amber-800'
                  : 'border-rose-700/30 bg-rose-50 text-rose-800'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendStatus === 'online'
                    ? 'bg-emerald-600'
                    : backendStatus === 'checking'
                    ? 'bg-amber-600 animate-pulse'
                    : 'bg-rose-600'
                }`}
              />
              <span className="hidden sm:inline">
                {backendStatus === 'online'
                  ? `API Online${backendVersion ? ` (v${backendVersion})` : ''}`
                  : backendStatus === 'checking'
                  ? 'Checking API...'
                  : 'Backend Offline'}
              </span>
              <span className="sm:hidden">
                {backendStatus === 'online' ? 'Online' : backendStatus === 'checking' ? '...' : 'Offline'}
              </span>
            </span>
          </div>
        </header>

        <main
          className={`flex-1 overflow-x-hidden px-3 py-4 pb-24 sm:px-7 sm:py-6 md:pb-8 lg:px-10 ${
            moreOpen ? 'overflow-y-hidden' : 'overflow-y-auto'
          }`}
        >
          <div className="mx-auto w-full max-w-[1720px] space-y-6">{children}</div>
          <footer className="mx-auto mt-10 w-full max-w-[1720px] border-t border-[#E2D9C8] pt-4 text-xs text-[#6B6054]">
            Prototype note: the supplied Kavali dataset is synthetic. It is suitable for demonstrating the forecasting architecture, but model results should not be presented as measured real-world Kavali demand.
          </footer>
        </main>
      </div>

      {/* Mobile (<768px): Instagram-Inspired Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Bottom Navigation"
        className="safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-[#DED6C6] bg-[#FCFBF8]/95 backdrop-blur-md md:hidden"
      >
        <div className="mx-auto grid max-w-xl grid-cols-5 items-center px-1 py-1.5">
          {MOBILE_PRIMARY_TABS.map((item) => {
            const Icon = item.icon
            const active = sidebarProps.activeTab === item.id && !moreOpen
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${
                  active ? 'bg-[#DDE7D8] text-[#315C46]' : 'text-[#5A5045] hover:text-[#1E1915]'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span className="text-[10px] font-semibold leading-tight">{item.label}</span>
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-label="More navigation and settings"
            className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 transition ${
              moreOpen || isMoreTabActive
                ? 'bg-[#DDE7D8] text-[#315C46]'
                : 'text-[#5A5045] hover:text-[#1E1915]'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="text-[10px] font-semibold leading-tight">More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Bottom Sheet */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More navigation and settings"
          className="fixed inset-0 z-50 flex flex-col justify-end md:hidden"
        >
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#1E1915]/45 backdrop-blur-sm"
            onClick={() => setMoreOpen(false)}
          />
          <div
            onClick={(e) => e.stopPropagation()}
            className="safe-bottom relative z-10 max-h-[84dvh] w-full overflow-y-auto rounded-t-3xl border-t border-[#DED6C6] bg-[#EDE7DA] px-5 pb-6 pt-3 shadow-2xl"
          >
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-[#C8D7BE]" />
            <div className="flex items-center justify-between border-b border-[#D8CFC0] pb-3">
              <span className="text-sm font-extrabold text-[#1E1915]">More Pages &amp; Settings</span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close More menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D5C9B6] bg-[#F5F1E8] text-[#1E1915]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleSelectTab('analytics')}
                aria-current={sidebarProps.activeTab === 'analytics' ? 'page' : undefined}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  sidebarProps.activeTab === 'analytics'
                    ? 'border-[#C8D7BE] bg-[#DDE7D8] text-[#315C46]'
                    : 'border-[#D5C9B6] bg-[#FCFBF8] text-[#3A3129]'
                }`}
              >
                <BarChart3 className="h-4 w-4 shrink-0" />
                <span>Historical Analytics</span>
              </button>
              <button
                type="button"
                onClick={() => handleSelectTab('model')}
                aria-current={sidebarProps.activeTab === 'model' ? 'page' : undefined}
                className={`flex min-h-[48px] items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  sidebarProps.activeTab === 'model'
                    ? 'border-[#C8D7BE] bg-[#DDE7D8] text-[#315C46]'
                    : 'border-[#D5C9B6] bg-[#FCFBF8] text-[#3A3129]'
                }`}
              >
                <Brain className="h-4 w-4 shrink-0" />
                <span>Model &amp; Methodology</span>
              </button>
            </div>

            <div className="mt-5 border-t border-[#D8CFC0] pt-4">
              <TripAndSettingsPanel
                {...sidebarProps}
                onFindBestStation={handleFindBestStation}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
