'use client'
import { useEffect, useState } from 'react'
import { UsersRound, RefreshCw } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import s from './events.module.css'
export default function DashboardEvents() {
  const [count, setCount] = useState<{ n: number; time: string }>()
  const [failed, setFailed] = useState(false)
  const [refresh, setRefresh] = useState(0)
  useEffect(() => {
    let active = true,
      loading = false
    const update = async () => {
      if (document.hidden || loading) return
      loading = true
      try {
        const { data, error } = await supabase.rpc('uhl_admin_auth_count')
        if (!active) return
        if (error || typeof data !== 'number') {
          setFailed(true)
          if (error?.code === '42501') setCount(undefined)
          return
        }
        setCount({ n: data, time: new Date().toLocaleTimeString('de-DE') })
        setFailed(false)
      } finally {
        loading = false
      }
    }
    void update()
    const timer = setInterval(update, 60000)
    document.addEventListener('visibilitychange', update)
    return () => {
      active = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [refresh])
  return (
    <div className={s.dashboard}>
      <UsersRound aria-hidden />
      <div>
        <small>Registrierte Nutzer</small>
        <strong aria-live="polite">{count?.n.toLocaleString('de-DE') ?? '—'}</strong>
      </div>
      <div>
        <small>{failed ? 'Aktualisierung fehlgeschlagen' : 'Zuletzt aktualisiert'}</small>
        {count?.time ?? '—'}
      </div>
      <button aria-label="Nutzerzahl aktualisieren" onClick={() => setRefresh((x) => x + 1)}>
        <RefreshCw size={17} />
      </button>
    </div>
  )
}
