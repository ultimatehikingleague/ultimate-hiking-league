import 'server-only'
import { supabase } from './supabase'
import { FIRST_SEASON_YEAR, nextSeasonStart } from './season'

// Berlin is on CET on 1 January. A deadline alone is never evidence of closure.
export async function underReview(year: number, now = new Date()) {
  const elapsed = now.getTime() - nextSeasonStart(year)
  if (year < FIRST_SEASON_YEAR || elapsed < 0) return false
  if (elapsed < 18 * 3600000) return true
  const { data, error } = await supabase.rpc('uhl_season_closed', { p_year: year })
  return !!error || data !== true
}
