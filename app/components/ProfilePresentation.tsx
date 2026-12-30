import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

export const profileStyles = {
  page: 'min-h-screen bg-[#141312] px-3 py-6 text-stone-100 sm:px-6 md:px-10 md:py-8',
  overviewHeader: 'flex min-w-0 flex-col gap-4 lg:flex-row lg:items-start lg:justify-between',
  identity: 'flex min-w-0 items-center gap-3 sm:gap-4',
  avatar: 'relative flex h-18 w-18 shrink-0 items-center justify-center overflow-hidden has-[[data-stars]]:overflow-visible rounded-2xl border border-white/15 bg-black/15 text-3xl shadow-lg shadow-black/10 sm:h-24 sm:w-24 sm:rounded-3xl sm:text-4xl',
  eyebrow: 'text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400 sm:text-xs',
  name: 'mt-1 text-2xl leading-tight font-bold tracking-tight text-white [overflow-wrap:anywhere] sm:text-3xl lg:text-4xl',
  badges: 'mt-4 flex flex-wrap items-center gap-2',
  country: 'inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-black/15 px-2.5 py-1 text-[11px] text-stone-300 sm:text-xs',
  verified: 'inline-flex items-center gap-1 rounded-full border border-emerald-400/20 bg-emerald-400/8 px-2.5 py-1 text-[11px] text-emerald-200 sm:text-xs',
  skyscraper: 'inline-flex items-center gap-1 rounded-full border border-sky-400/20 bg-sky-400/8 px-2.5 py-1 text-[11px] text-sky-200 sm:text-xs',
  stats: 'mt-4 grid grid-cols-2 gap-2.5 border-t border-white/8 pt-4 sm:grid-cols-3 sm:gap-3',
  record: 'rounded-[1.75rem] border border-white/10 bg-white/[0.04] p-5 shadow-xl shadow-black/10 transition duration-200 hover:-translate-y-0.5 hover:bg-white/[0.055] hover:shadow-2xl',
  recordHeader: 'flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between',
  recordTitle: 'mt-1 text-xl font-semibold text-white',
  recordMetrics: 'mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-5',
}

export function profileOverviewClass(division: string | null) {
  return `mt-5 min-w-0 rounded-3xl border bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-4 shadow-xl shadow-black/15 sm:p-6 ${
    division === 'platinum'
      ? 'border-fuchsia-300/25'
      : division === 'gold'
      ? 'border-amber-200/25'
      : 'border-white/10'
  }`
}

function getDivisionGlow(division: string | null) {
  switch (division) {
    case 'platinum':
      return 'border-fuchsia-300/25 bg-fuchsia-300/[0.05]'
    case 'gold':
      return 'border-amber-200/25 bg-amber-200/[0.05]'
    case 'silver':
    default:
      return 'border-stone-300/20 bg-white/[0.04]'
  }
}

export function ProfileStatCard({
  label,
  value,
  division,
  icon: Icon,
  prominent = false,
}: {
  label: string
  value: ReactNode
  division: string | null
  icon: LucideIcon
  prominent?: boolean
}) {
  return (
    <div
      data-account-stat
      className={`relative flex min-w-0 flex-col justify-between gap-2 rounded-2xl border p-3 ${prominent ? `min-h-24 sm:min-h-21 ${getDivisionGlow(division)}` : 'min-h-20 border-white/8 bg-black/15'}`}
    >
      <Icon aria-hidden="true" className={`absolute top-3 right-3 h-4 w-4 ${prominent ? 'text-stone-200' : 'text-stone-500'}`} strokeWidth={1.7} />
      <div className="pr-5 text-xs leading-4 font-medium text-stone-400 hyphens-auto [overflow-wrap:anywhere]">
        {label}
      </div>
      <div className={`font-semibold leading-tight tracking-tight text-white tabular-nums [overflow-wrap:anywhere] ${prominent ? 'text-[clamp(1.125rem,5vw,1.5rem)]' : 'text-lg sm:text-xl'}`}>{value}</div>
    </div>
  )
}

export function ProfileRecordMetric({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-black/10 px-4 py-3">
      <div className="text-xs uppercase tracking-[0.18em] text-stone-500">{label}</div>
      <div className="mt-1 font-semibold text-white">{children}</div>
    </div>
  )
}
