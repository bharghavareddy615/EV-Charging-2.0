import type { LucideIcon } from 'lucide-react'

interface KpiCardProps {
  title: string
  value: string
  subtitle?: string
  delta?: string
  accent?: 'cyan' | 'emerald' | 'amber' | 'rose' | 'slate'
  icon?: LucideIcon
}

const accentMap = {
  cyan: 'border-[#C8D7BE] text-[#315C46] bg-[#DDE7D8]',
  emerald: 'border-[#C8D7BE] text-[#315C46] bg-[#DDE7D8]',
  amber: 'border-[#D5A52D]/40 text-[#8F6510] bg-[#D5A52D]/15',
  rose: 'border-rose-700/25 text-rose-800 bg-rose-50',
  slate: 'border-[#A77B55]/30 text-[#7A5638] bg-[#A77B55]/10',
}

export function KpiCard({
  title,
  value,
  subtitle,
  delta,
  accent = 'cyan',
  icon: Icon,
}: KpiCardProps) {
  return (
    <div className="glass-panel min-w-0 rounded-xl p-3.5 transition-all hover:border-[#C8D7BE] hover:bg-white sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B6054] sm:text-[11px]">
          {title}
        </span>
        {Icon && (
          <div className={`shrink-0 rounded-lg border p-1.5 sm:p-2 ${accentMap[accent]}`}>
            <Icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
          </div>
        )}
      </div>
      <div className="mt-2 truncate font-mono text-lg font-extrabold tracking-tight text-[#1E1915] sm:mt-2.5 sm:text-2xl">
        {value}
      </div>
      {(subtitle || delta) && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[11px] sm:mt-2 sm:text-xs">
          {subtitle && <span className="text-[#5A5045] leading-snug">{subtitle}</span>}
          {delta && (
            <span className="rounded-full bg-[#DDE7D8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#315C46] sm:text-[11px]">
              {delta}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
