import { AlertTriangle, Inbox, Loader2 } from 'lucide-react'

export function LoadingState({ message = 'Computing AI demand forecast & station status...' }: { message?: string }) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center gap-3 rounded-xl py-16 text-center">
      <Loader2 className="h-7 w-7 animate-spin text-teal-700" />
      <p className="text-sm font-medium text-[#4A3F35]">{message}</p>
    </div>
  )
}

export function ErrorBanner({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-rose-700/30 bg-rose-50 px-4 py-3 text-sm text-rose-900">
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0 text-rose-700" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="rounded-lg border border-rose-700/30 bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-900 hover:bg-rose-200"
        >
          Retry
        </button>
      )}
    </div>
  )
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="glass-panel flex flex-col items-center justify-center gap-2 rounded-xl py-12 text-center">
      <Inbox className="h-8 w-8 text-[#8C7E6E]" />
      <h4 className="text-sm font-semibold text-[#1E1915]">{title}</h4>
      <p className="max-w-md text-xs text-[#6B6054]">{description}</p>
    </div>
  )
}
