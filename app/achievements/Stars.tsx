'use client'
import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
const colors = { silver: '#cbd4da', gold: '#edcc81', platinum: '#b995ef', skyscraper: '#85d5ff' }
type Star = { hiker_id: number; season: number; competition: keyof typeof colors }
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
  const step = Math.min(8, 100 / count)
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
            lineHeight: 1,
            fontSize: 'min(18px, ' + Math.min(23, 290 / count) + 'cqw)',
            textShadow: '0 0 2px #000',
            color: colors[s.competition],
          }}
        >
          <svg
            aria-hidden="true"
            width="1em"
            height="1em"
            viewBox="0 0 24 24"
            style={{ overflow: 'visible' }}
          >
            <path
              d="M12 0 15.1 8.45 24 8.7 17 14.4 19.4 23 12 18 4.6 23 7 14.4 0 8.7 8.9 8.45Z"
              fill="currentColor"
              stroke="#131115"
              strokeWidth="2.6"
              strokeLinejoin="round"
              paintOrder="stroke"
            />
          </svg>
        </span>
      ))}
    </span>
  )
}
