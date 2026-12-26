import { getCalendarPhotos } from './event-calendar-photos'
import { supabase } from './supabase'
import type { EventCardItem } from '../components/EventCard'

export type CardMedia = Pick<EventCardItem, 'photo' | 'organizerLabel' | 'point'>

export async function eventCardMedia(events: { id: number; slug: string }[]) {
  const media = new Map<number, CardMedia>()
  if (!events.length) return media
  const [photos, info] = await Promise.all([
    getCalendarPhotos(events.map(e => e.slug)),
    supabase.rpc('event_explorer_info', { ids: events.map(e => e.id) }),
  ])
  for (const event of events) media.set(event.id, { photo: photos.get(event.slug) })
  if (info.error) console.warn('Event metadata', info.error.code)
  for (const row of info.data ?? []) {
    const item = media.get(row.event_id)
    if (!item) continue
    item.organizerLabel = row.organizer_name ?? undefined
    if (row.latitude != null && row.longitude != null) item.point = [row.latitude, row.longitude]
  }
  return media
}
