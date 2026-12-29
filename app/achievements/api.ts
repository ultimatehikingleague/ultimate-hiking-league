import { yearUnit } from './yearUnit'
import { supabase } from '../lib/supabase'
import type { categories } from './copy'
export type Win = { country?: string | null; season: number; date: string; unit: string | null; value: number | null; unread: boolean }
export type Award = {
  family?: { key: string; title: string }
  code: string
  category: (typeof categories)[number]
  competition: string | null
  difficulty: number
  tier: number
  emblem: string
  overlay: string
  text: { family?: string; title: string; description: string; requirements: string }
  rarity: number | null
  progress: number | null
  awards: Win[]
}
export type Owned = Win & {
  code: string
  title: string
  name: string
  photo: string | null
  emblem: string
  overlay: string
  difficulty: number
}
export async function owned(code: string, season: number, lang: string, mark = false): Promise<Owned> {
  const { data, error } = await supabase.rpc('uhl_owned_award', {
    p_code: code,
    p_season: season,
    lang,
    mark_seen: mark,
  })
  if (error || !data || data.code !== code || data.season !== season) throw Error('Award unavailable')
  return data
}
export function line(w: Win, lang: string) {
  return [
    w.season || new Intl.DateTimeFormat(lang, { timeZone: 'Europe/Berlin' }).format(new Date(w.date)),
    w.country,
    w.value != null
      ? new Intl.NumberFormat(lang, { maximumFractionDigits: 3 }).format(w.value) +
        ' ' +
        yearUnit(w.unit, lang)
      : '',
  ]
    .filter(Boolean)
    .join(' · ')
}
