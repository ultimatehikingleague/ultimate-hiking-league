import { supabase } from '../../lib/supabase'
import { getSeasonYear } from '../../lib/season'
export const firstYear = 2027
export type Result = {
  id: number
  title: string
  date: string
  distance: number
  speed: number
  ascent: number
  points: number
}
type Entry = {
  id: number
  name: string | null
  country: string | null
  rank: number
  points: number
  count: number
  events: Result[] | null
}
export async function standings(year: number, id?: number): Promise<Entry[] | null> {
  if (!Number.isInteger(year) || year < firstYear || year > getSeasonYear()) return []
  const { data, error } = await supabase.rpc('uhl_hoty', { p_year: year, p_hiker: id ?? null })
  if (error || !Array.isArray(data)) return null
  return data
}
export const formatter = (locale: string) =>
  new Intl.NumberFormat(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format
