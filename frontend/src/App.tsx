import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AppShell } from './components/layout/AppShell'
import type { NavTab } from './components/layout/Sidebar'
import { evService } from './services/evService'
import type { StationSummaryItem } from './types/api'
import { Overview } from './pages/Overview'
import { PowerAllocation } from './pages/PowerAllocation'
import { DemandForecast } from './pages/DemandForecast'
import { Stations } from './pages/Stations'
import { Analytics } from './pages/Analytics'
import { ModelIntelligence } from './pages/ModelIntelligence'
import { ErrorBanner } from './components/common/StateViews'

function todayIso() {
  return new Date().toISOString().slice(0, 10)
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview')
  const [selectedStation, setSelectedStation] = useState<string>('KVL-01')
  const [requiredEnergy, setRequiredEnergy] = useState<number>(20)
  const [forecastMode, setForecastMode] = useState<'today' | 'custom'>('today')
  const [customDate, setCustomDate] = useState<string>(todayIso())
  const [blend, setBlend] = useState<number>(0.6)
  const [stations, setStations] = useState<StationSummaryItem[]>([])
  const [refreshKey, setRefreshKey] = useState<number>(0)
  const [tripTrigger, setTripTrigger] = useState<number>(0)
  const [bootError, setBootError] = useState<string | null>(null)
  const [backendStatus, setBackendStatus] = useState<'checking' | 'online' | 'offline'>('checking')
  const [backendVersion, setBackendVersion] = useState<string | undefined>(undefined)

  const effectiveDate = forecastMode === 'today' ? todayIso() : customDate

  const checkBackendHealth = () => {
    evService
      .checkHealth()
      .then((res) => {
        setBackendStatus(res.status === 'ok' ? 'online' : 'offline')
        setBackendVersion(res.version)
      })
      .catch(() => setBackendStatus('offline'))
  }

  const loadStations = () => {
    setBootError(null)
    checkBackendHealth()
    evService
      .getStations()
      .then(setStations)
      .catch((err) => setBootError(err instanceof Error ? err.message : 'Backend unavailable'))
  }

  useEffect(() => {
    loadStations()
    const timer = setInterval(checkBackendHealth, 30000)
    return () => clearInterval(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refreshKey])

  const handleFindBestStation = () => {
    setActiveTab('allocation')
    setTripTrigger((n) => n + 1)
  }

  return (
    <AppShell
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      requiredEnergy={requiredEnergy}
      onRequiredEnergyChange={setRequiredEnergy}
      forecastMode={forecastMode}
      onForecastModeChange={setForecastMode}
      forecastDate={customDate}
      onForecastDateChange={setCustomDate}
      effectiveDate={effectiveDate}
      selectedStation={selectedStation}
      backendStatus={backendStatus}
      backendVersion={backendVersion}
      blend={blend}
      onBlendChange={setBlend}
      onFindBestStation={handleFindBestStation}
      onDatasetUploaded={() => setRefreshKey((k) => k + 1)}
    >
      {bootError && <ErrorBanner message={bootError} onRetry={loadStations} />}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16 }}
        >
          {activeTab === 'overview' && (
            <Overview
              stations={stations}
              selectedStation={selectedStation}
              onSelectStation={setSelectedStation}
              forecastDate={effectiveDate}
              blend={blend}
              refreshKey={refreshKey}
            />
          )}
          {activeTab === 'allocation' && (
            <PowerAllocation
              stations={stations}
              selectedStation={selectedStation}
              onSelectStation={setSelectedStation}
              forecastDate={effectiveDate}
              blend={blend}
              requiredEnergy={requiredEnergy}
              refreshKey={refreshKey}
              tripTrigger={tripTrigger}
            />
          )}
          {activeTab === 'forecast' && (
            <DemandForecast forecastDate={effectiveDate} blend={blend} refreshKey={refreshKey} />
          )}
          {activeTab === 'stations' && (
            <Stations
              stations={stations}
              selectedStation={selectedStation}
              onSelectStation={setSelectedStation}
              forecastDate={effectiveDate}
              blend={blend}
            />
          )}
          {activeTab === 'analytics' && <Analytics refreshKey={refreshKey} />}
          {activeTab === 'model' && <ModelIntelligence refreshKey={refreshKey} />}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  )
}

export default App
