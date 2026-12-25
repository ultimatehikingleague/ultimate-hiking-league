'use client'

import Link from '@/i18n/prototype/LocalizedLink'
import { CalendarDays, CalendarPlus, CalendarCheck } from 'lucide-react'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { addCalendarEvent, loadSavedCalendarEvents, personalCalendarChanged, removeCalendarEvent } from '../lib/personal-event-calendar'

type CalendarLabels = {
  add: string
  saved: string
  loading: string
  remove: string
  error: string
}

const useCalendarState = (labels: CalendarLabels) => {
  const [calendar, setCalendar] = useState<{ userId: string | null; saved: Set<number> }>({
    userId: null,
    saved: new Set(),
  })
  const [ready, setReady] = useState(false)
  const [pending, setPending] = useState<Set<number>>(new Set())
  const [errors, setErrors] = useState<Set<number>>(new Set())
  const writes = useRef(new Set<number>())
  const revision = useRef(0)

  useEffect(() => {
    let active = true
    async function load() {
      if (writes.current.size) return
      const request = ++revision.current
      const isCurrent = () => active && request === revision.current
      const { data: { session } } = await supabase.auth.getSession()
      if (!isCurrent()) return
      const userId = session?.user.id ?? null
      if (!userId) {
        setCalendar({ userId: null, saved: new Set() })
        setReady(true)
        return
      }

      const { data, error } = await loadSavedCalendarEvents(userId)
      if (!isCurrent()) return
      setReady(!error)
      setCalendar(current => ({
        userId,
        saved: error && current.userId === userId
          ? current.saved
          : new Set((data ?? []).map(row => Number(row.event_master_id))),
      }))
    }

    void load()
    window.addEventListener('focus', load)
    window.addEventListener('pageshow', load)
    window.addEventListener(personalCalendarChanged, load)
    return () => {
      active = false
      window.removeEventListener('focus', load)
      window.removeEventListener('pageshow', load)
      window.removeEventListener(personalCalendarChanged, load)
    }
  }, [])

  async function toggle(eventId: number, canRemove: boolean) {
    const { userId, saved } = calendar
    const removing = saved.has(eventId)
    if (!userId || !ready || writes.current.has(eventId) || (removing && !canRemove)) return

    writes.current.add(eventId)
    revision.current++
    setPending(new Set(writes.current))
    setErrors(current => new Set([...current].filter(id => id !== eventId)))
    try {
      const { error } = removing
        ? await removeCalendarEvent({ userId, eventId })
        : await addCalendarEvent(userId, eventId)

      if (error) throw error
      setCalendar(current => {
        if (current.userId !== userId) return current
        const next = new Set(current.saved)
        if (removing) next.delete(eventId)
        else next.add(eventId)
        return { userId, saved: next }
      })
    } catch {
      setErrors(current => new Set(current).add(eventId))
    } finally {
      writes.current.delete(eventId)
      setPending(new Set(writes.current))
    }
  }

  return { ...calendar, ready, pending, errors, toggle, labels }
}

const CalendarContext = createContext<ReturnType<typeof useCalendarState> | null>(null)

export function EventCalendarProvider({ children, labels }: { children: ReactNode; labels: CalendarLabels }) {
  const calendar = useCalendarState(labels)
  return <CalendarContext.Provider value={calendar}>{children}</CalendarContext.Provider>
}

export function useEventCalendar() {
  const calendar = useContext(CalendarContext)
  if (!calendar) throw new Error('Event calendar provider missing')
  return calendar
}

export default function EventCalendarAction({ eventId, allowRemove = true, explorer }: {
  eventId: number
  allowRemove?: boolean
  explorer?: { title: string; login: string; className: string }
}) {
  const { userId, saved, ready, pending, errors, toggle, labels } = useEventCalendar()
  const isSaved = saved.has(eventId)
  const busy = pending.has(eventId)
  const label = !ready || busy ? labels.loading : isSaved ? labels.saved : labels.add
  if (explorer) {
    const Icon = isSaved ? CalendarCheck : CalendarPlus
    const text = [userId ? label : labels.add, explorer.title, !userId && explorer.login].filter(Boolean).join(' · ')
    if (!userId) return (
      <Link href="/login" title={text} aria-label={text} className={explorer.className}>
        <CalendarPlus aria-hidden size={21} />
      </Link>
    )
    const blocked = !ready || busy || (isSaved && !allowRemove)
    return (
      <>
        <button
          type="button"
          className={explorer.className}
          title={text}
          aria-label={text}
          aria-pressed={isSaved}
          aria-disabled={blocked}
          aria-busy={busy}
          onClick={() => { if (!blocked) void toggle(eventId, allowRemove) }}
        >
          <Icon aria-hidden size={21} />
        </button>
        {errors.has(eventId) && <p role="alert" className="text-sm text-rose-200">{labels.error}</p>}
      </>
    )
  }
  if (!userId) return null
  return (
    <div className="relative z-10 w-fit max-w-full">
      <button
        type="button"
        onClick={() => void toggle(eventId, allowRemove)}
        disabled={!ready || busy || (isSaved && !allowRemove)}
        aria-label={isSaved && allowRemove && !busy && ready ? `${labels.saved} · ${labels.remove}` : label}
        title={isSaved && allowRemove && !busy && ready ? labels.remove : undefined}
        aria-busy={busy}
        className={`inline-flex min-h-11 max-w-full items-center gap-2 rounded-2xl border px-4 py-2 text-left text-sm font-medium transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-200 disabled:cursor-default ${
          isSaved
            ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-200 enabled:hover:bg-emerald-400/20'
            : 'border-white/15 bg-white/5 text-stone-100 enabled:hover:bg-white/10'
        }`}
      >
        {allowRemove && <CalendarDays aria-hidden="true" className="size-4 shrink-0" />}
        <span>{label}</span>
        {ready && !busy && isSaved && allowRemove && (
          <span aria-hidden="true" className="shrink-0 text-base leading-none">×</span>
        )}
      </button>
      {errors.has(eventId) && <p role="alert" className="mt-2 text-sm text-rose-200">{labels.error}</p>}
    </div>
  )
}
