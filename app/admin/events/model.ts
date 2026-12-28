import Papa from 'papaparse'
import { supabase } from '../../lib/supabase'
import { calendarEventAlias } from '../../lib/calendar-event-redirect'
import { calendarToday } from '../../lib/event-calendar-date'
import {
  eventCountryCode,
  findEventMatches,
  type ExistingCandidate,
  type EventMatch,
} from '../event-duplicate-matching'
import { normalizeEventOfficialUrl } from '../event-official-url'
import type { CalendarPhoto } from '../../lib/event-calendar-preview-photos'
import { calendarPublicImageBucket } from '../../lib/calendar-image-storage'
export const states = {
  upcoming: 'Geplant',
  postponed: 'Verschoben',
  cancelled: 'Abgesagt',
  past: 'Vergangen',
}
export type Draft = {
  id?: number
  source?: number
  slug: string
  title: string
  city: string
  country: string
  event_date: string
  organizer: string
  organizer_id?: number
  series: string
  series_id?: number
  description: string
  official_url: string
  region: string
  category: string
  image_id: string
  lat: string
  lon: string
  km: string
  status: keyof typeof states
}
export type Row = Draft & { total: number; country_code: string; distances: number[] }
export type ImageItem = {
  id: string
  title: string
  tags: string
  license: CalendarPhoto['license']
  author: string
  source_url: string
  edits: string
  total: number
}
export type Suggestion = {
  reuse?: { id: number; name: string }
  lat: number | null
  lon: number | null
  ambiguous: boolean
  image: ImageItem | null
  priority?: number
  organizers?: number[]
  series?: number[]
}
export type ImportRow = {
  draft: Draft
  index: number
  matches: EventMatch[]
  hint?: Suggestion
  error?: string
  skip?: boolean
  done?: boolean
}
export const empty: Draft = {
  slug: '',
  title: '',
  city: '',
  country: '',
  event_date: '',
  organizer: '',
  series: '',
  description: '',
  official_url: '',
  region: '',
  category: '',
  image_id: '',
  lat: '',
  lon: '',
  km: '',
  status: 'upcoming',
}
export function edit(row: Row, copy = false): Draft {
  const fields = Object.fromEntries(Object.keys(empty).map((k) => [k, row[k as keyof Row] ?? '']))
  return {
    ...empty,
    ...fields,
    id: copy ? undefined : row.id,
    source: copy ? row.id : undefined,
    organizer_id: row.organizer_id,
    series_id: row.series_id,
    lat: String(row.lat ?? ''),
    lon: String(row.lon ?? ''),
    km: row.distances?.join('; ') ?? '',
    ...(copy ? { slug: '', event_date: '', status: 'upcoming' as const } : {}),
  }
}
const names = new Intl.DisplayNames('de', { type: 'region', fallback: 'none' })
export function parse(d: Draft) {
  const code = eventCountryCode(d.country.trim())
  const country = code && code !== 'ZZ' && names.of(code)
  const title = d.title.trim(),
    city = d.city.trim()
  const dt = d.event_date
  const validDate =
    /^\d{4}-\d\d-\d\d$/.test(dt) &&
    Number.isFinite(Date.parse(dt)) &&
    new Date(dt).toISOString().slice(0, 10) === dt
  const distances = [...new Set(d.km.split(/[;,/|]/).map((s) => Number(s.trim())))].sort((a, b) => a - b)
  const url = normalizeEventOfficialUrl(d.official_url)
  const errors: string[] = []
  if (!title) errors.push('Titel fehlt')
  if (!validDate) errors.push('Datum prüfen')
  if (!city) errors.push('Ort fehlt')
  if (!country) errors.push('Land prüfen')
  if (
    distances.some((n) => !Number.isFinite(n) || n <= 0) ||
    ((!d.id || dt >= calendarToday()) && !distances.some((n) => n >= 4))
  )
    errors.push('Strecken prüfen · mindestens einmal 4 km')
  if (url.error) errors.push(url.error)
  if (d.series.trim() && !d.organizer.trim()) errors.push('Veranstalter fehlt')
  if (
    !!d.lat !== !!d.lon ||
    [d.lat, d.lon].some((x, i) => x && (!Number.isFinite(+x) || Math.abs(+x) > (i ? 180 : 90)))
  )
    errors.push('Koordinaten prüfen')
  let slug =
    d.slug ||
    [title, city, dt]
      .join('-')
      .toLowerCase()
      .normalize('NFD')
      .replace(/ß/g, 'ss')
      .replace(/\p{M}/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  while (calendarEventAlias(slug)) slug += '-uhl'
  return {
    errors,
    warning: url.warning,
    value: {
      ...d,
      slug,
      title,
      city,
      country: country || '',
      country_code: code,
      event_date: validDate ? dt : '',
      brand: d.organizer.trim(),
      official_url: url.url,
      distances,
    },
  }
}
export function photo(i: ImageItem): CalendarPhoto {
  return {
    title: i.title,
    author: i.author,
    license: i.license,
    edits: i.edits,
    source: i.source_url,
    sourceLabel: URL.canParse(i.source_url) ? new URL(i.source_url).hostname : 'Quelle',
    file: supabase.storage.from(calendarPublicImageBucket).getPublicUrl(i.id + '.webp').data.publicUrl,
  }
}
export async function query<T>(mode: string, q: unknown) {
  const { data, error } = await supabase.rpc('uhl_admin_events', { mode, q })
  if (error) throw Error(error.code === '42501' ? 'Kein Adminzugriff' : error.message)
  return data as T
}
export async function save(d: Draft, expected?: Row) {
  const { value, errors } = parse(d)
  if (errors.length) throw Error(errors.join(' · '))
  const { data, error } = await supabase.rpc('uhl_admin_save_event', { v: value, expected: expected ?? null })
  if (error)
    throw Error(
      (
        {
          review_assignment_in_use: 'Bewertete Zuordnung ist geschützt.',
          review_target_exists: 'Bitte einen vorhandenen Eintrag wählen.',
        } as Record<string, string>
      )[error.message] || error.message,
    )
  return data as number
}
export async function review(rows: ImportRow[]) {
  const values = rows.map(({ draft, index }) => ({ ...parse(draft).value, key: 'CSV-Zeile ' + index }))
  const checked: ImportRow[] = []
  for (let i = 0; i < rows.length; i += 30) {
    const batch = values.slice(i, i + 30)
    const [suggestions, near] = await Promise.all([
      query<Suggestion[]>('suggest', batch),
      query<ExistingCandidate[]>('near', batch.map((x) => x.event_date).filter(Boolean)),
    ])
    batch.forEach((v, j) => {
      const row = rows[i + j]
      const matches = v.event_date
        ? findEventMatches(v, [
            ...near.filter((e) => e.key !== String(v.id)),
            ...values.filter((e, k) => e.key !== v.key && !rows[k].done),
          ])
        : []
      const hint = suggestions[j]
      const draft =
        !row.draft.series && hint.reuse && !row.draft.id
          ? { ...row.draft, series: hint.reuse.name, series_id: hint.reuse.id }
          : row.draft
      checked.push({ ...row, draft, hint, matches, skip: row.done || matches.length > 0 || row.skip })
    })
  }
  return checked
}
export function csv(text: string): ImportRow[] {
  const result = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: 'greedy',
    transformHeader: (h) => h.trim().toLowerCase(),
  })
  if (
    !result.data.length ||
    !['title', 'event_date', 'country', 'city', 'distances'].every((k) => result.meta.fields?.includes(k))
  )
    throw Error('Bitte die CSV-Vorlage verwenden.')
  return result.data.map((r, i) => ({
    draft: {
      ...empty,
      lat: r.latitude ?? '',
      lon: r.longitude ?? '',
      title: r.title ?? '',
      city: r.city ?? '',
      event_date: r.event_date ?? '',
      country: r.country ?? '',
      organizer: r.organizer || r.brand || '',
      km: r.distances ?? '',
      description: r.description ?? '',
      official_url: r.official_url ?? '',
      region: r.region ?? '',
      category: r.category ?? '',
      series: r.series ?? '',
    },
    index: i + 2,
    matches: [],
    error: result.errors.find((e) => e.row === i)?.message,
  }))
}
