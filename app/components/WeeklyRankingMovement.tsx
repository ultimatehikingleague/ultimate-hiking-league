import { ArrowDown, ArrowUp, Info } from 'lucide-react'
import { useLocale } from 'next-intl'
import styles from './HomeRankingPreview.module.css'
import type { WeeklyMovement } from '../lib/weekly-ranking'

const copy = {
  de: ['Vergleich seit Montag, {date}', 'Gewonnene Plätze: {n}', 'Verlorene Plätze: {n}', 'Neu in dieser Rangliste'],
  en: ['Compared with Monday, {date}', 'Places gained: {n}', 'Places lost: {n}', 'New to this ranking'],
  fr: ['Comparaison depuis le lundi {date}', 'Places gagnées : {n}', 'Places perdues : {n}', 'Nouvelle entrée au classement'],
  nl: ['Vergelijking sinds maandag {date}', 'Gewonnen plaatsen: {n}', 'Verloren plaatsen: {n}', 'Nieuw in dit klassement'],
  it: ['Confronto da lunedì {date}', 'Posizioni guadagnate: {n}', 'Posizioni perse: {n}', 'Nuovo ingresso in classifica'],
  es: ['Comparación desde el lunes {date}', 'Puestos ganados: {n}', 'Puestos perdidos: {n}', 'Nueva entrada en la clasificación'],
  pl: ['Porównanie od poniedziałku, {date}', 'Zyskane miejsca: {n}', 'Utracone miejsca: {n}', 'Nowa osoba w rankingu'],
  cs: ['Srovnání od pondělí {date}', 'Získaná místa: {n}', 'Ztracená místa: {n}', 'Nováček v žebříčku'],
} as const

function labels(locale: string) {
  return Object.hasOwn(copy, locale) ? copy[locale as keyof typeof copy] : copy.en
}

const initialPeriod = {
  de: 'Erster Vergleich seit {date}',
  en: 'Initial comparison since {date}',
  fr: 'Première comparaison depuis le {date}',
  nl: 'Eerste vergelijking sinds {date}',
  it: 'Primo confronto dal {date}',
  es: 'Primera comparación desde el {date}',
  pl: 'Pierwsze porównanie od {date}',
  cs: 'První srovnání od {date}',
} as const

const hint = {
  de: 'Wochenvergleich', en: 'Weekly comparison', fr: 'Comparaison hebdomadaire',
  nl: 'Weekvergelijking', it: 'Confronto settimanale', es: 'Comparación semanal',
  pl: 'Porównanie tygodniowe', cs: 'Týdenní srovnání',
} as const

export function WeeklyRankingPeriod({ start }: { start?: string }) {
  const locale = useLocale()
  if (!start) return null
  const initial = start.includes('T')
  const date = new Intl.DateTimeFormat(locale, {
    day: 'numeric', month: 'long', year: 'numeric',
    ...(initial ? { hour: 'numeric', minute: '2-digit', timeZone: 'Europe/Berlin' } : { timeZone: 'UTC' }),
  }).format(new Date(initial ? start : start + 'T00:00:00Z'))
  const template = initial
    ? initialPeriod[locale as keyof typeof initialPeriod] ?? initialPeriod.en
    : labels(locale)[0]
  return (
    <details className={styles.weeklyHint}>
      <summary><Info size={15} aria-hidden="true" />{hint[locale as keyof typeof hint] ?? hint.en}</summary>
      <p data-weekly-period={start}>{template.replace('{date}', date)}</p>
    </details>
  )
}

export default function WeeklyRankingMovement({ movement }: { movement?: WeeklyMovement }) {
  const locale = useLocale()
  if (!movement || movement.places === 0) return null

  const [, up, down, newcomer] = labels(locale)
  const { places } = movement
  const base = 'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-semibold tabular-nums leading-none'
  if (places === null) return (
    <span className={`${base} text-sky-300`} data-rank-movement="new" title={newcomer}>
      <span className="sr-only">{newcomer}</span><span aria-hidden="true" lang="en" translate="no">NEW</span>
    </span>
  )
  const rising = places > 0
  const count = new Intl.NumberFormat(locale).format(Math.abs(places))
  const description = (rising ? up : down).replace('{n}', count)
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
