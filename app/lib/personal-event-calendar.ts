import { readEventPages } from './event-query-pages'
import { supabase } from './supabase'

export const personalCalendarChanged = 'uhl:event-calendar-changed'

export async function loadSavedCalendarEvents(userId: string) {
  try {
    const data = await readEventPages<{ event_master_id: number }>((from, to) => supabase
      .from('user_event_calendar').select('event_master_id').eq('user_id', userId)
      .order('event_master_id').range(from, to))
    return { data, error: null }
  } catch (error) {
    return { data: null, error }
  }
}

export async function addCalendarEvent(userId: string, eventId: number) {
  const result = await supabase.from('user_event_calendar').upsert({
    user_id: userId,
    event_master_id: eventId,
    status: 'planned',
  }, { onConflict: 'user_id,event_master_id', ignoreDuplicates: true })
  if (!result.error) window.dispatchEvent(new Event(personalCalendarChanged))
  return result
}

export async function removeCalendarEvent(entry: { id: number } | { userId: string; eventId: number }) {
  const query = supabase.from('user_event_calendar').delete()
  const result = 'id' in entry
    ? await query.eq('id', entry.id)
    : await query.eq('user_id', entry.userId).eq('event_master_id', entry.eventId)
  if (!result.error) window.dispatchEvent(new Event(personalCalendarChanged))
  return result
}
