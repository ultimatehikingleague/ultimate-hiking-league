import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type { EventCardItem } from './EventCard'

export function useEventFavorites(userId: string | null) {
  const [saved, setSaved] = useState<{ owner: string; keys: Map<string, string> }>()
  const [failed, setFailed] = useState(false)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    let current = true
    if (userId)
      void (async () => {
        const keys = new Map<string, string>()
        for (let i = 0; ; i += 500) {
          const { data, error } = await supabase
            .rpc('my_explorer_favorites')
            .order('event_id')
            .order('organizer_id')
            .range(i, i + 499)
          if (!current) return
          setFailed(Boolean(error))
          if (!data) return
          for (const row of data)
            keys.set(row.event_id ? 'e' + row.event_id : 'o' + row.organizer_id, row.label)
          if (data.length < 500) break
        }
        setSaved({ owner: userId, keys })
      })()
    return () => {
      current = false
    }
  }, [userId])
  const keys = saved?.owner === userId ? saved.keys : undefined
  async function toggle(key: string, label = key) {
    if (!keys || !userId || busy) return
    setBusy(true)
    const column = key.startsWith('e') ? 'event_id' : 'organizer_id'
    const id = Number(key.slice(1))
    const table = supabase.from('event_favorites')
    const { error } = await (keys.has(key)
      ? table.delete().eq('user_id', userId).eq(column, id)
      : table.insert({ user_id: userId, [column]: id }))
    setBusy(false)
    setFailed(!!error)
    if (!error)
      setSaved((prev) => {
        if (!prev || prev.owner !== userId) return prev
        const next = new Map(prev.keys)
        if (next.has(key)) next.delete(key)
        else next.set(key, label)
        return { owner: userId, keys: next }
      })
  }
  return { keys, busy, failed, toggle }
}
export function favoriteKeys(e: EventCardItem) {
  return ['e' + e.id, ...(e.organizer ? ['o' + e.organizer.id] : [])]
}
