import { fullMinutes, normalizeActivityDurationText } from './normalize'

export function formatDistanceKm(value: number | null | undefined, useGrouping = true, locale = 'de-DE') {
  if (value == null || !Number.isFinite(value)) return null
  return value.toLocaleString(locale, { useGrouping, minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function formatElevationMeters(value: number | null | undefined, useGrouping = true, locale = 'de-DE') {
  if (value == null || !Number.isFinite(value)) return null
  return value.toLocaleString(locale, { useGrouping, maximumFractionDigits: 0 })
}

export function formatElapsedTime(text: string | null | undefined, hours?: number | null) {
  return normalizeActivityDurationText(text ?? null) ?? fullMinutes(hours == null ? null : hours * 3600)
}
