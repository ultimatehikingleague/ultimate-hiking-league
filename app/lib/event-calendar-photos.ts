import { supabase } from './supabase'
import { calendarPublicImageBucket } from './calendar-image-storage'
import { calendarPhotoLicenses, type CalendarPhoto } from './event-calendar-preview-photos'

type PhotoResult = {
  slug: string
  image_id: string
  title: string
  author: string
  license: CalendarPhoto['license']
  source_url: string
  edits: string
  priority: number
}

export async function getCalendarPhotos(slugs: string[]) {
  const batches: string[][] = []
  for (let start = 0; start < slugs.length; start += 100) batches.push(slugs.slice(start, start + 100))
  const results = await Promise.all(batches.map(batch => supabase.rpc('calendar_event_photos', { p_slugs: batch })))
  const photos = new Map<string, CalendarPhoto>()
  for (const { data, error } of results) {
    // The calendar remains usable while the image library is unavailable.
    if (error) {
      if (error.code !== 'PGRST202' && error.code !== '42883') console.error('Calendar photo lookup:', error.code)
      continue
    }
    for (const item of (data ?? []) as PhotoResult[]) {
      if (!Object.hasOwn(calendarPhotoLicenses, item.license)) continue
      let source: URL
      try { source = new URL(item.source_url) } catch { continue }
      if (source.protocol !== 'https:' || source.username || source.password) continue
      photos.set(item.slug, {
        file: supabase.storage.from(calendarPublicImageBucket).getPublicUrl(`${item.image_id}.webp`).data.publicUrl,
        title: item.title,
        author: item.author,
        source: source.href,
        sourceLabel: source.hostname,
        license: item.license,
        edits: item.edits,
        illustrative: item.priority >= 5,
      })
    }
  }
  return photos
}
