export type EventCandidate = {
  title: string
  city: string | null
  country: string | null
  country_code?: string | null
  event_date: string
  end_date?: string | null
  brand: string | null
  official_url: string | null
  distances: number[]
}

export type EventMatch = {
  key: string
  slug?: string
  title: string
  city: string | null
  country: string | null
  date: string
  brand: string | null
  distances: number[]
  reasons: string[]
}

export type ExistingCandidate = EventCandidate & { key: string; slug?: string }

const normalize = (value: string | null | undefined) => (value ?? '')
  .toLowerCase().replace(/ß/g, 'ss').replace(/ł/g, 'l').normalize('NFKD')
  .replace(/\p{M}/gu, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

const countryNames = new Map<string, string>([
  ['uk', 'GB'], ['england', 'GB'], ['scotland', 'GB'], ['wales', 'GB'],
  ['holland', 'NL'], ['tschechien', 'CZ'],
])
const displayNames = ['de', 'en', 'fr', 'nl', 'es', 'it', 'pl', 'cs']
  .map(locale => new Intl.DisplayNames(locale, { type: 'region', fallback: 'none' }))
for (const a of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') for (const b of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
  const code = a + b
  for (const names of displayNames) {
    const name = names.of(code)
    if (name) countryNames.set(normalize(name), code)
  }
}
export function eventCountryCode(input: string) {
  const name = normalize(input)
  return countryNames.get(name) ?? (/^[a-z]{2}$/.test(name) ? name.toUpperCase() : '')
}
function country(event: EventCandidate) {
  const code = normalize(event.country_code)
  const name = normalize(event.country)
  return countryNames.get(code) ?? countryNames.get(name) ?? (code.length === 2 ? code.toUpperCase() : name)
}

function days(date: string) {
  return Date.parse(date.slice(0, 10)) / 86400000
}

function tokens(text: string | null) {
  return new Set(normalize(text).split(' ').filter(token => token.length > 1 && !/^20\d{2}$/.test(token)))
}

function titleOverlap(a: string, b: string) {
  const left = tokens(a)
  const right = tokens(b)
  const shared = [...left].filter(word => right.has(word)).length
  return shared >= 2 && shared / (left.size + right.size - shared) >= 0.5
}

function eventUrl(value: string | null) {
  if (!value) return null
  try {
    const url = new URL(value)
    const host = url.hostname.replace(/^www\./, '')
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_.+|fbclid|gclid|msclkid)$/i.test(key)) url.searchParams.delete(key)
    }
    url.searchParams.sort()
    const path = url.pathname.replace(/\/$/, '')
    if (!url.search && /^\/?(?:events?|veranstaltungen|kalender|calendar|termine)?$/i.test(path)) return null
    return host + path + url.search
  } catch {
    return null
  }
}

export function findEventMatches(candidate: EventCandidate, existing: ExistingCandidate[]): EventMatch[] {
  const candidateCountry = country(candidate)
  const candidateUrl = eventUrl(candidate.official_url)
  const start = days(candidate.event_date)
  const end = Math.max(start, days(candidate.end_date ?? candidate.event_date))
  return existing.flatMap(event => {
    const eventStart = days(event.event_date)
    const eventEnd = Math.max(eventStart, days(event.end_date ?? event.event_date))
    const gap = Math.max(0, start - eventEnd, eventStart - end)
    if (!Number.isFinite(gap) || gap > 2) return []
    const sameUrl = Boolean(candidateUrl && candidateUrl === eventUrl(event.official_url))
    const sameTitle = normalize(candidate.title) === normalize(event.title)
    const similarTitle = sameTitle || titleOverlap(candidate.title, event.title)
    const organizer = normalize(candidate.brand)
    const sameOrganizer = Boolean(organizer && organizer === normalize(event.brand))
    const city = normalize(candidate.city)
    const sameCity = Boolean(city && city === normalize(event.city))
    const eventCountry = country(event)
    const sameCountry = Boolean(candidateCountry && candidateCountry === eventCountry)
    const sharedDistance = candidate.distances.some(km => event.distances.some(other => Math.abs(km - other) < 0.05))

    if (!(sameUrl || (similarTitle && (sameOrganizer || sameCity || (sameTitle && sameCountry))) ||
      (gap === 0 && sameOrganizer && (sameCity || (sameCountry && sharedDistance))))) return []

    const reasons = [
      gap === 0 ? 'Gleiches Datum oder überlappender Zeitraum' : `Datum ±${gap} Tag(e)`,
      sameUrl && 'Gleiche Veranstaltungs-URL',
      sameTitle ? 'Gleicher Titel' : similarTitle && 'Ähnlicher Titel',
      sameOrganizer && 'Gleicher Veranstalter / Brand',
      sameCity && 'Gleicher Ort',
      sameCountry && 'Gleiches Land',
      sharedDistance && 'Gemeinsame Distanz',
    ].filter((reason): reason is string => Boolean(reason))
    return [{
      key: event.key, slug: event.slug, title: event.title, city: event.city,
      country: event.country, date: event.event_date, brand: event.brand,
      distances: event.distances, reasons,
    }]
  })
}
