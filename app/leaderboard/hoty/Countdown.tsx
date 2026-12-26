'use client'
import { useState, useEffect } from 'react'

import s from './hoty.module.css'

export default function Countdown({
  target,
  initial,
  units,
}: {
  target: number
  initial: number
  units: string[]
}) {
  const [now, setNow] = useState(initial)
  useEffect(() => {
    const tick = () => setNow(Date.now())
    const timer = setInterval(tick, 1000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  const remaining = Math.ceil((target - now) / 1000)
  if (remaining <= 0) return null
  const values = [
    Math.floor(remaining / 86400),
    Math.floor(remaining / 3600) % 24,
    Math.floor(remaining / 60) % 60,
    remaining % 60,
  ]
  return (
    <div role="timer" className={s.clock}>
      {values.map((n, i) => (
        <div key={i}>
          <b>{String(n).padStart(2, '0')}</b>
          <span>{units[i]}</span>
        </div>
      ))}
    </div>
  )
}
