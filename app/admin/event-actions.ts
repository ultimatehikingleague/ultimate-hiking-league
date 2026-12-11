'use server'

import { calendarEventAlias } from '../lib/calendar-event-redirect'
import { findEventMatches, type EventCandidate, type ExistingCandidate } from './event-duplicate-matching'
import { createSupabaseForAccessToken, supabase } from '../lib/supabase'
import { calendarMinimumDistanceError, meetsCalendarMinimumDistance } from './calendar-event-distance'
import { normalizeEventOfficialUrl } from './event-official-url'

type EventInsert = {
  slug: string
  title: string
  city: string | null
  country: string | null
  country_code: string | null
  event_date: string
  brand: string | null
  description: string | null
  official_url: string | null
  status?: 'upcoming'
  is_featured?: boolean
}

export async function previewEventOfficialUrls(values: string[]) {
  return values.map(normalizeEventOfficialUrl)
}

async function adminClient(accessToken: string) {
  if (!accessToken) throw new Error('Bitte erneut anmelden.')
  const { data: { user }, error } = await supabase.auth.getUser(accessToken)
  if (error || !user) throw new Error('Bitte erneut anmelden.')
  const client = createSupabaseForAccessToken(accessToken)
  const { data: admin } = await client.from('admin_users').select('user_id').eq('user_id', user.id).maybeSingle()
  if (!admin) throw new Error('Keine Admin-Berechtigung.')
  return client
}

async function eventCandidates(client: Awaited<ReturnType<typeof adminClient>>, date?: string) {
  const events: ExistingCandidate[] = []
  const pageSize = 250
  for (let offset = 0; ; offset += pageSize) {
    let query = client.from('events_master')
      .select('id, slug, title, city, country, country_code, event_date, brand, official_url, event_distances(distance_km)')
    if (date) {
      const bound = (days: number) => new Date(Date.parse(date) + days * 86400000).toISOString().slice(0, 10)
      query = query.lte('event_date', bound(2)).gte('event_date', bound(-2))
    }
    const { data, error } = await query.order('id').range(offset, offset + pageSize - 1)
    if (error) throw new Error('Vorhandene Events konnten nicht geprüft werden.')
    events.push(...data.map(({ id, event_distances, ...event }) => ({
      ...event, key: String(id), distances: event_distances.map(distance => Number(distance.distance_km)),
    })))
    if (data.length < pageSize) return events
  }
}

export async function previewCalendarDuplicates(accessToken: string, rows: (EventCandidate & { rowNumber: number })[]) {
  const client = await adminClient(accessToken)
  const events = await eventCandidates(client)
  const incoming = rows.map(({ rowNumber, ...row }) => ({
    ...row, key: `CSV-Zeile ${rowNumber}`, rowNumber,
  }))
  return incoming.map(row => ({
    rowNumber: row.rowNumber,
    matches: [
      ...findEventMatches(row, events),
      ...findEventMatches(row, incoming.filter(other => other.rowNumber !== row.rowNumber)),
    ],
  }))
}

export async function insertCalendarEvent(
  accessToken: string,
  event: EventInsert,
  distances: number[] = [],
  reviewed: string[] = [],
  source: 'manual' | 'csv' = 'manual',
) {
  const { url, error, warning } = normalizeEventOfficialUrl(event.official_url)
  if (error) return { data: null, error, warning }
  if (!accessToken) return { data: null, error: 'Bitte erneut anmelden.', warning }

  const client = await adminClient(accessToken)
  if (!Array.isArray(distances) || !meetsCalendarMinimumDistance(distances)
    || distances.some(distance => !Number.isFinite(distance) || distance <= 0)) {
    return { data: null, error: calendarMinimumDistanceError, warning }
  }

  const candidate = { ...event, official_url: url, distances }
  const matches = findEventMatches(candidate, await eventCandidates(client, event.event_date))
  if (matches.some(match => !reviewed.includes(match.key))) {
    return { data: null, error: null, warning, matches }
  }

  let slug = event.slug
  for (let suffix = 2; ; suffix += 1) {
    const { data: occupied, error: slugError } = await client.from('events_master')
      .select('id').eq('slug', slug).maybeSingle()
    if (slugError) return { data: null, error: slugError.message, warning }
    if (!occupied && !calendarEventAlias(slug)) break
    slug = `${event.slug}-${suffix}`
  }
  const distanceLabels = distances.map(distance => {
    const label = source === 'csv' && !Number.isInteger(distance)
      ? distance.toFixed(1).replace(/\.0$/, '')
      : String(distance)
    return `${label} km`
  })
  const { data, error: insertError } = await client.rpc('uhl_create_calendar_event', {
    p_event: { ...event, slug, official_url: url },
    p_distances: distances,
    p_labels: distanceLabels,
  }).single<{ id: number; slug: string }>()

  return {
    data,
    error: insertError?.details === calendarMinimumDistanceError
      ? calendarMinimumDistanceError
      : insertError?.message ?? null,
    warning,
  }
}
