import { Component, Suspense, lazy, useEffect, useState, type ReactNode } from 'react'
import { Box, Layers, RotateCcw } from 'lucide-react'
import type { StationForecastPoint, StationSummaryItem } from '../../types/api'
import { EnergyNetworkFallback2D } from './EnergyNetworkFallback2D'

const LazyEnergyNetworkCanvas = lazy(() => import('./EnergyNetworkCanvas'))

function detectWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    )
  } catch {
    return false
  }
}

class ThreeErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false }

  static getDerivedStateFromError() {
    return { hasError: true }
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

interface EnergyNetworkContainerProps {
  stations: StationSummaryItem[]
  selectedStationId: string
  onSelectStation: (stationId: string) => void
  stationForecasts?: StationForecastPoint[]
  allocatedKw?: number
  heightClass?: string
}

export function EnergyNetworkContainer({
  stations,
  selectedStationId,
  onSelectStation,
  stationForecasts = [],
  allocatedKw,
  heightClass = 'h-[400px] sm:h-[440px]',
}: EnergyNetworkContainerProps) {
  const [webglSupported, setWebglSupported] = useState<boolean>(true)
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d')
  const [resetSignal, setResetSignal] = useState<number>(0)
  const [reducedMotion, setReducedMotion] = useState<boolean>(false)
  const [viewportTier, setViewportTier] = useState<'mobile' | 'tablet' | 'desktop'>('desktop')

  useEffect(() => {
    setWebglSupported(detectWebGL())
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReducedMotion(mq.matches)
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches)
    mq.addEventListener('change', onChange)

    const onResize = () => {
      const w = window.innerWidth
      setViewportTier(w < 768 ? 'mobile' : w < 1200 ? 'tablet' : 'desktop')
    }
    onResize()
    window.addEventListener('resize', onResize)

    return () => {
      mq.removeEventListener('change', onChange)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  if (!webglSupported || viewMode === '2d') {
    return (
      <div className="space-y-2">
        {webglSupported && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5C9B6] bg-[#FCFBF8] px-3 py-1.5 text-xs font-semibold text-teal-800 hover:border-teal-700"
            >
              <Box className="h-3.5 w-3.5" />
              Switch to 3D Isometric
            </button>
          </div>
        )}
        <EnergyNetworkFallback2D
          stations={stations}
          selectedStationId={selectedStationId}
          onSelectStation={onSelectStation}
          stationForecasts={stationForecasts}
          allocatedKw={allocatedKw}
          reason={webglSupported ? '2D View' : '2D Fallback (WebGL Unavailable)'}
        />
      </div>
    )
  }

  const fallback2D = (
    <EnergyNetworkFallback2D
      stations={stations}
      selectedStationId={selectedStationId}
      onSelectStation={onSelectStation}
      stationForecasts={stationForecasts}
      allocatedKw={allocatedKw}
      reason="2D Fallback"
    />
  )

  return (
    <div className={`relative w-full touch-pan-y overflow-hidden rounded-2xl border border-[#C8D7BE] bg-[#F5F1E8] ${heightClass}`}>
      <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[60%] flex-col gap-1 sm:left-4 sm:top-4 sm:max-w-none">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-[#C8D7BE] bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#315C46] shadow-sm sm:px-3 sm:text-[11px]">
          KAVALI — GEOGRAPHIC 3D DIGITAL TWIN
        </span>
        <span className="hidden rounded-md bg-white/85 px-2 py-0.5 text-[11px] text-[#5A5045] sm:inline-block">
          NH16 &amp; Kavali Town layout &bull; Click any station to inspect
        </span>
      </div>

      <div className="absolute right-3 top-3 z-10 flex items-center gap-1.5 sm:right-4 sm:top-4 sm:gap-2">
        <button
          type="button"
          onClick={() => setResetSignal((n) => n + 1)}
          aria-label="Reset 3D camera"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D5C9B6] bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#3A3129] shadow-sm hover:border-[#315C46] hover:text-[#315C46] sm:text-xs"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Reset Camera</span>
        </button>
        <button
          type="button"
          onClick={() => setViewMode('2d')}
          aria-label="Switch to 2D view"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#D5C9B6] bg-white/95 px-2.5 py-1.5 text-[11px] font-semibold text-[#3A3129] shadow-sm hover:border-[#B9AA92] sm:text-xs"
        >
          <Layers className="h-3.5 w-3.5" />
          <span>2D</span>
        </button>
      </div>

      <ThreeErrorBoundary fallback={fallback2D}>
        <Suspense
          fallback={
            <div className="flex h-full w-full items-center justify-center text-xs font-medium text-[#315C46]">
              Loading 3D Isometric Energy Network...
            </div>
          }
        >
          <LazyEnergyNetworkCanvas
            stations={stations}
            selectedStationId={selectedStationId}
            onSelectStation={onSelectStation}
            stationForecasts={stationForecasts}
            allocatedKw={allocatedKw}
            resetSignal={resetSignal}
            reducedMotion={reducedMotion}
            viewportTier={viewportTier}
          />
        </Suspense>
      </ThreeErrorBoundary>

      {/* Geographic & Simulation Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#C8D7BE] bg-white/92 px-3 py-1.5 text-[10px] font-semibold text-[#3A3129] shadow-sm backdrop-blur-sm sm:bottom-4 sm:left-4">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#315C46]" />
          Verified Real Location (KVL-01)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#D5A52D]" />
          Synthetic Infrastructure (KVL-02–04)
        </span>
        <span className="hidden items-center gap-1.5 sm:inline-flex">
          <span className="h-0.5 w-3 bg-[#588164]" />
          Conceptual Grid Connections
        </span>
      </div>
    </div>
  )
}
