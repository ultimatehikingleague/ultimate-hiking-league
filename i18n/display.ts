import { languageNames, type Language } from './language-register'

const tag = (code: string) => Object.hasOwn(languageNames, code) ? languageNames[code as Language].tag : code

export function formatRankingDistance(value: number | null | undefined, locale: string) {
  if (value == null || !Number.isFinite(value)) return null
  return new Intl.NumberFormat(tag(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

export function formatProfileDate(value: string | null, locale: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.valueOf())) return value
  // A calendar day must not shift on devices west of UTC.
  return date.toLocaleDateString(tag(locale), { timeZone: 'UTC' })
}

export function formatProfileSpeed(value: number | null, locale: string) {
  return value?.toLocaleString(tag(locale), { maximumFractionDigits: 20 }) ?? '—'
}
