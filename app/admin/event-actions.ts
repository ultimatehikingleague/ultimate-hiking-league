'use server'

import { createSupabaseForAccessToken } from '../lib/supabase'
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

export async function insertCalendarEvent(accessToken: string, event: EventInsert) {
  const { url, error, warning } = normalizeEventOfficialUrl(event.official_url)
  if (error) return { data: null, error, warning }
  if (!accessToken) return { data: null, error: 'Bitte erneut anmelden.', warning }

  const client = createSupabaseForAccessToken(accessToken)
  const { data, error: insertError } = await client
    .from('events_master')
    .insert({
      slug: event.slug,
      title: event.title,
      city: event.city,
      country: event.country,
      country_code: event.country_code,
      event_date: event.event_date,
      brand: event.brand,
      description: event.description,
      official_url: url,
      status: event.status,
      is_featured: event.is_featured,
    })
    .select('id, slug, title, city, country, country_code, event_date')
    .single()

  return { data, error: insertError?.message ?? null, warning }
}
