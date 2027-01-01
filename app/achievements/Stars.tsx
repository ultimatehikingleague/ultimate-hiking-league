'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
const metals = {
  silver: '/awards/stars/silver.svg',
  gold: '/awards/stars/gold.svg',
  platinum: '/awards/stars/platinum.svg',
  skyscraper: '/awards/stars/skyscraper.svg',
}
type Star = { hiker_id: number; season: number; competition: keyof typeof metals }
type Listener = (s: Star[]) => void
const batch = new Map<number, Set<Listener>>()
async function flush() {
  const entries = Array.from(batch.entries())
  batch.clear()
  for (let n = 0; n < entries.length; n += 200) {
    const group = entries.slice(n, n + 200)
    const { data } = await supabase.rpc('uhl_title_stars', { ids: group.map(([id]) => id) })
    for (const [id, list] of group)
      for (const cb of list) cb((data ?? []).filter((s: Star) => s.hiker_id === id))
  }
}
export default function Stars({ id, round = false }: { id: number | null; round?: boolean }) {
  const [rows, set] = useState<Star[]>([])
  useEffect(() => {
    if (!id) return
    if (!batch.size) queueMicrotask(flush)
    const list = batch.get(id) ?? new Set<Listener>()
    batch.set(id, list)
    list.add(set)
    return () => {
      list.delete(set)
    }
  }, [id])
  const stars = rows.filter((s) => s.hiker_id === id)
  if (!stars.length) return null
  const count = stars.length
  // Arc length sampling follows the avatar, including the rounded profile corners.
  const path = round ? 'circle(50% at center)' : 'inset(0 round 24%)'
  const step = Math.min(round ? 11 : 10, 100 / count)
  const size = 'min(25.2px, ' + Math.min(32.2, (round ? 295 : 330) / count) + 'cqw)'
  return (
    <span
      data-stars={count}
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 2,
        containerType: 'inline-size',
      }}
    >
      {stars.map((s, i) => (
        <span
          key={s.competition + s.season}
          role="img"
          aria-label={s.competition + ' Champion ' + s.season}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            offsetPath: path,
            offsetDistance: (round ? 25 : 50) + (i - (count - 1) / 2) * step + '%',
            offsetRotate: '0deg',
            width: size,
            height: size,
            background: 'center / contain no-repeat url(' + metals[s.competition] + ')',
          }}
        />
      ))}
    </span>
  )
}
