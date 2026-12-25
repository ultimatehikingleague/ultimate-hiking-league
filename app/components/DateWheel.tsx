import { useEffect, useRef, useState } from 'react'
import { useLocale } from 'next-intl'
import { calendarToday } from '../lib/event-calendar-date'
import { CalendarDays } from 'lucide-react'

function Reel({ labels, index, select }: { labels: string[]; index: number; select: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = index * 44
    return () => clearTimeout(timer.current)
  }, [index])
  return (
    <div
      className="h-[132px] snap-y snap-mandatory overflow-y-scroll overscroll-contain py-[44px] [scrollbar-width:none]"
      ref={ref}
      onScroll={(e) => {
        const i = Math.round(e.currentTarget.scrollTop / 44)
        clearTimeout(timer.current)
        if (i !== index && labels[i]) timer.current = setTimeout(() => select(i), 130)
      }}
    >
      {labels.map((label, i) => (
        <button
          type="button"
          className="block h-[44px] w-full snap-center text-stone-400 aria-pressed:bg-amber-100/10 aria-pressed:text-amber-100"
          key={label}
          aria-pressed={i === index}
          onClick={() => select(i)}
        >
          {label}
        </button>
      ))}
    </div>
  )
}
export default function DateWheel({
  label,
  value,
  onChange,
  lastYear,
  minimum,
}: {
  label: string
  value: string
  onChange: (date: string) => void
  lastYear: number
  minimum: string
}) {
  const locale = useLocale()
  const [draft, setDraft] = useState('')
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    function close(e: PointerEvent) {
      if (!container.current?.contains(e.target as Node)) setDraft('')
    }
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  const [year, minMonth, minDay] = minimum.split('-').map(Number)
  const chosen = draft || value || minimum
  const [y, m, d] = (chosen < minimum ? minimum : chosen).split('-').map(Number)
  const firstMonth = y === year ? minMonth : 1
  const firstDay = y === year && m === minMonth ? minDay : 1
  const length = (y: number, m: number) => new Date(y, m, 0).getDate()
  function change(y: number, m: number, d: number) {
    const date = [y, m, Math.min(length(y, m), d)].map((n) => String(n).padStart(2, '0')).join('-')
    const today = calendarToday()
    const lower = today > minimum ? today : minimum
    setDraft(date < lower ? lower : date)
  }
  return (
    <div
      ref={container}
      className="min-w-0 text-sm"
      onKeyDown={(e) => {
        if (e.key === 'Escape') setDraft('')
      }}
    >
      <button
        className="w-full text-left"
        aria-expanded={!!draft}
        onClick={() => (draft ? setDraft('') : change(y, m, d))}
      >
        {label}
        <span className="mt-1 flex items-center justify-between rounded-xl bg-white/10 p-3">
          <CalendarDays size={16} />
          {value ? new Date(value + 'T12:00').toLocaleDateString(locale) : '—'}
        </span>
      </button>
      {draft && (
        <div className="absolute left-0 right-0 z-20 mt-2 rounded-xl border border-white/15 bg-stone-900 p-3 shadow-xl sm:right-auto sm:w-80">
          <div className="grid grid-cols-[1fr_2fr_1fr]">
            <Reel
              labels={Array.from({ length: length(y, m) - firstDay + 1 }, (_, i) => String(i + firstDay))}
              index={d - firstDay}
              select={(i) => change(y, m, i + firstDay)}
            />
            <Reel
              labels={Array.from({ length: 13 - firstMonth }, (_, i) =>
                new Date(year, i + firstMonth - 1, 1).toLocaleString(locale, { month: 'long' }),
              )}
              index={m - firstMonth}
              select={(i) => change(y, i + firstMonth, d)}
            />
            <Reel
              labels={Array.from({ length: Math.max(5, lastYear - year + 1) }, (_, i) => String(year + i))}
              index={y - year}
              select={(i) => change(year + i, m, d)}
            />
          </div>
          <div className="mt-3 flex justify-between">
            <button className="px-4" onClick={() => setDraft('')}>
              ✕
            </button>
            <button
              className="rounded-xl bg-amber-100 px-6 py-3 text-black"
              onClick={() => {
                onChange(draft < minimum ? minimum : draft)
                setDraft('')
              }}
            >
              ✓ {new Date((draft < minimum ? minimum : draft) + 'T12:00').toLocaleDateString(locale)}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
