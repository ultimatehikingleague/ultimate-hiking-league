import { ArrowDown, ArrowUp } from 'lucide-react'
import { useLocale } from 'next-intl'
import type { WeeklyMovement } from '../lib/weekly-ranking'

const copy = {
  de: ['Vergleich seit Montag, {date}', 'Gewonnene Plätze: {n}', 'Verlorene Plätze: {n}', 'Platzierung unverändert', 'Neu in dieser Rangliste'],
  en: ['Compared with Monday, {date}', 'Places gained: {n}', 'Places lost: {n}', 'Position unchanged', 'New to this ranking'],
  fr: ['Comparaison depuis le lundi {date}', 'Places gagnées : {n}', 'Places perdues : {n}', 'Classement inchangé', 'Nouvelle entrée au classement'],
  nl: ['Vergelijking sinds maandag {date}', 'Gewonnen plaatsen: {n}', 'Verloren plaatsen: {n}', 'Positie ongewijzigd', 'Nieuw in dit klassement'],
  it: ['Confronto da lunedì {date}', 'Posizioni guadagnate: {n}', 'Posizioni perse: {n}', 'Posizione invariata', 'Nuovo ingresso in classifica'],
  es: ['Comparación desde el lunes {date}', 'Puestos ganados: {n}', 'Puestos perdidos: {n}', 'Posición sin cambios', 'Nueva entrada en la clasificación'],
  pl: ['Porównanie od poniedziałku, {date}', 'Zyskane miejsca: {n}', 'Utracone miejsca: {n}', 'Pozycja bez zmian', 'Nowa osoba w rankingu'],
  cs: ['Srovnání od pondělí {date}', 'Získaná místa: {n}', 'Ztracená místa: {n}', 'Pozice beze změny', 'Nováček v žebříčku'],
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
  return <p className="mt-1 text-xs text-stone-400" data-weekly-period={start}>{template.replace('{date}', date)}</p>
}

export default function WeeklyRankingMovement({ movement }: { movement?: WeeklyMovement }) {
  const locale = useLocale()
  if (!movement) return null

  const [, up, down, unchanged, newcomer] = labels(locale)
  const { places } = movement
  const base = 'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap text-[11px] font-semibold tabular-nums leading-none'
  if (places === null) return (
    <span className={`${base} text-stone-300`} data-rank-movement="new" title={newcomer}>
      <span className="sr-only">{newcomer}</span><span aria-hidden="true" lang="en" translate="no">NEW</span>
    </span>
  )
  if (!places) return (
    <span className={`${base} text-stone-400`} data-rank-movement="unchanged" title={unchanged}>
      <span className="sr-only">{unchanged}</span><span aria-hidden="true">—</span>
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
