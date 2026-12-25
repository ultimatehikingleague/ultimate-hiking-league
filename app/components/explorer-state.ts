'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { calendarToday } from '../lib/event-calendar-date'

const prefix = 'uhl:explorer:v1:'
const memory = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()

function read<T>(key: string, initial: T): T {
  if (!memory.has(key)) {
    let value = initial
    try {
      const raw = sessionStorage.getItem(prefix + key)
      if (raw) value = JSON.parse(raw)
    } catch {}
    memory.set(key, value)
  }
  return memory.get(key) as T
}
function write<T>(key: string, value: T) {
  memory.set(key, value)
  try {
    sessionStorage.setItem(prefix + key, JSON.stringify(value))
  } catch {
    /* In-memory state still works when storage is disabled. */
  }
  listeners.get(key)?.forEach((fn) => fn())
}

export function useTabValue<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    (fn) => {
      const set = listeners.get(key) ?? new Set()
      listeners.set(key, set)
      set.add(fn)
      return () => {
        set.delete(fn)
        if (!set.size) listeners.delete(key)
      }
    },
    () => read(key, initial),
    () => initial,
  )
  return [value, (next: T) => write(key, next)] as const
}

export const blank = { organizer: '', start: '', end: '', range: false, min: '', max: '', favorites: false }
export function normalizeDates(f: typeof blank, today = calendarToday()) {
  const valid = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0, 10) === value
  const start = valid(f.start) ? (f.start < today ? today : f.start) : ''
  const end = f.range && valid(f.end) ? (f.end < (start || today) ? start || today : f.end) : ''
  return start === f.start && end === f.end ? f : { ...f, start, end }
}

export const home = { x: 438, y: 357, z: 1 }
type Batches = Record<string, number>
const empty: Batches = {}
export function useBatches() {
  const [counts, save] = useTabValue('batches', empty)
  return (month: string) => ({
    limit: Math.max(24, counts[month] || 0),
    visited: !!counts[month],
    remember: (limit: number) => {
      const current = read('batches', empty)
      if ((current[month] || 0) < limit) save({ ...current, [month]: limit })
    },
  })
}
type Position = { y: number; preview?: number; event?: string; top?: number }
export function resetView() {
  write('preview', null)
  write('previewLimit', 12)
  write('map', home)
  write('batches', empty)
  write('position', null)
}

export function useExplorerPosition(wait: boolean) {
  useEffect(() => {
    if (wait) return
    const path = location.pathname
    const target = read<Position | null>('position', null)
    let frame = 0
    let observer: ResizeObserver | undefined
    let stopped = false
    function stop() {
      stopped = true
      cancelAnimationFrame(frame)
      observer?.disconnect()
    }
    function restore() {
      if (!target || stopped || location.pathname !== path) return
      const card =
        target.event &&
        document.querySelector<HTMLElement>(`[data-explorer-id="${CSS.escape(target.event)}"]`)
      const y = card ? window.scrollY + card.getBoundingClientRect().top - (target.top ?? 0) : target.y
      window.scrollTo({ top: y, behavior: 'instant' })
      const preview = document.querySelector<HTMLElement>('[data-explorer-preview]')
      if (preview && target.preview != null) preview.scrollTop = target.preview
    }
    if (target) {
      frame = requestAnimationFrame(() => {
        restore()
        observer = new ResizeObserver(restore)
        observer.observe(document.body)
      })
    }
    const timer = setTimeout(stop, 3000)
    function capture(e: MouseEvent) {
      const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href]') : null
      if (!link || !link.pathname.startsWith(path + '/') || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return
      stop()
      const card = link.closest<HTMLElement>('[data-explorer-id]')
      write('position', {
        y: window.scrollY,
        preview: document.querySelector<HTMLElement>('[data-explorer-preview]')?.scrollTop,
        event: card?.dataset.explorerId,
        top: card?.getBoundingClientRect().top,
      })
    }
    function save() {
      if (location.pathname !== path) return
      const card = [...document.querySelectorAll<HTMLElement>('[data-explorer-id]')].find((el) => {
        const rect = el.getBoundingClientRect()
        return rect.bottom > 100 && rect.top < innerHeight
      })
      write('position', {
        y: window.scrollY,
        preview: document.querySelector<HTMLElement>('[data-explorer-preview]')?.scrollTop,
        event: card?.dataset.explorerId,
        top: card?.getBoundingClientRect().top,
      })
    }
    const inputs = ['pointerdown', 'wheel', 'touchstart', 'keydown']
    inputs.forEach((name) => window.addEventListener(name, stop, { passive: true }))
    document.addEventListener('click', capture, true)
    window.addEventListener('pagehide', save)
    return () => {
      stop()
      clearTimeout(timer)
      inputs.forEach((name) => window.removeEventListener(name, stop))
      document.removeEventListener('click', capture, true)
      window.removeEventListener('pagehide', save)
    }
  }, [wait])
}
