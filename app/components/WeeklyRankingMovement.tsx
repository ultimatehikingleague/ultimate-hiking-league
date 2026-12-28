import { ArrowDown, ArrowUp, Info } from 'lucide-react'
import { useLocale, useTranslations } from 'next-intl'
import styles from './HomeRankingPreview.module.css'
import type { WeeklyMovement } from '../lib/weekly-ranking'

export function WeeklyRankingPeriod({ start }: { start?: string }) {
  const locale = useLocale()
  const t = useTranslations('weekly')
  if (!start) return null
  const initial = start.includes('T')
  const date = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'long', year: 'numeric',
    ...(initial ? { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Berlin' } : { timeZone: 'UTC' }),
  }).format(new Date(initial ? start : start + 'T00:00:00Z'))
  const template = t(initial ? "first" : "period", { date })
  return (
    <details className={styles.weeklyHint}>
      <summary><Info size={15} aria-hidden="true" />{t('hint')}</summary>
      <p data-weekly-period={start}>{template}</p>
    </details>
  )
}

export default function WeeklyRankingMovement({ movement }: { movement?: WeeklyMovement }) {
  const locale = useLocale()
  const t = useTranslations('weekly')
  if (!movement || movement.places === 0) return null

  const newcomer = t('newcomer')
  const { places } = movement
  const base = 'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-semibold tabular-nums leading-none'
  if (places === null) return (
    <span className={`${base} text-sky-300`} data-rank-movement="new" title={newcomer}>
      <span className="sr-only">{newcomer}</span><span aria-hidden="true" lang="en" translate="no">NEW</span>
    </span>
  )
  const rising = places > 0
  const count = new Intl.NumberFormat(locale).format(Math.abs(places))
  const description = t(rising ? 'up' : 'down', { n: count })
  const Arrow = rising ? ArrowUp : ArrowDown
  return (
    <span className={`${base} ${rising ? 'text-emerald-300' : 'text-red-300'}`}
      data-rank-movement={rising ? 'up' : 'down'} title={description}>
      <span className="sr-only">{description}</span>
      <Arrow size={13} aria-hidden="true" />
      <span aria-hidden="true">{count}</span>
    </span>
  )
}
