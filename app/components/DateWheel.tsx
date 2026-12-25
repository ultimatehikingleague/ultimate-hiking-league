import { useLayoutEffect, useRef, useState } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { calendarToday } from '../lib/event-calendar-date'
import { CalendarDays, Check, X } from 'lucide-react'
import styles from './DateWheel.module.css'

const step = 44
const arc = Math.PI / 7
const radius = step / arc

function Reel({
  labels,
  index,
  select,
  name,
}: {
  labels: string[]
  index: number
  select: (i: number) => void
  name: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const face = useRef<HTMLDivElement>(null)
  const clamp = (n: number) => Math.max(0, Math.min(labels.length - 1, n))
  // Keep the native snap targets flat. Only the visible type follows the cylinder.
  function paint(position: number) {
    Array.from(face.current!.children).forEach((el, i) => {
      const row = el as HTMLElement
      const angle = (i - position) * arc
      const depth = Math.max(0, Math.cos(angle))
      row.style.opacity = Math.abs(angle) >= Math.PI / 2 ? '0' : String(depth ** 2)
      row.style.transform = `translateY(${radius * Math.sin(angle)}px) rotateX(${-angle}rad) scale(${0.76 + 0.24 * depth})`
    })
  }
  useLayoutEffect(() => {
    const el = ref.current!
    if (Math.round(el.scrollTop / step) !== index) el.scrollTop = index * step
    paint(el.scrollTop / step)
  }, [index, labels.length])

  function go(i: number) {
    ref.current!.scrollTo({
      top: clamp(i) * step,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <div className={styles.column}>
      <div ref={face} aria-hidden="true" className={styles.face}>
        {labels.map((label, i) => (
          <span key={i} data-active={index === i}>
            {label}
          </span>
        ))}
      </div>
      <div
        ref={ref}
        className={styles.scroll}
        role="spinbutton"
        tabIndex={0}
        aria-label={name}
        aria-valuemin={0}
        aria-valuemax={labels.length - 1}
        aria-valuenow={index}
        aria-valuetext={labels[index]}
        onKeyDown={(e) => {
          const keys: Record<string, number> = {
            ArrowUp: index + 1,
            ArrowDown: index - 1,
            Home: 0,
            End: labels.length - 1,
            PageUp: index + 5,
            PageDown: index - 5,
          }
          if (Object.hasOwn(keys, e.key)) {
            e.preventDefault()
            go(keys[e.key])
          }
        }}
        onClick={(e) => {
          const rect = e.currentTarget.getBoundingClientRect()
          const offset = (e.clientY - rect.top - rect.height / 2) / radius
          if (Math.abs(offset) <= 1)
            go(Math.round(e.currentTarget.scrollTop / step + Math.asin(offset) / arc))
        }}
        onScroll={(e) => {
          const position = e.currentTarget.scrollTop / step
          paint(position)
          const next = clamp(Math.round(position))
          if (next !== index) select(next)
        }}
      >
        {labels.map((_, i) => (
          <div key={i} aria-hidden="true" />
        ))}
      </div>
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
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' })
  const [draft, setDraft] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const [closing, setClosing] = useState(false)
  const t = useTranslations('account')
  const fields = new Intl.DisplayNames(locale, { type: 'dateTimeField' })
  function close() {
    setClosing(true)
  }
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
  const formatted = (date: string) => new Date(date + 'T12:00').toLocaleDateString(locale)
  return (
    <div className="min-w-0 text-sm">
      <button
        type="button"
        className="w-full text-left"
        aria-haspopup="dialog"
        aria-expanded={!!draft}
        onClick={() => {
          change(y, m, d)
          dialog.current!.showModal()
        }}
      >
        {label}
        <span className="mt-1 flex items-center justify-between rounded-xl bg-white/10 p-3">
          <CalendarDays size={16} />
          {value ? formatted(value) : '—'}
        </span>
      </button>
      <dialog
        ref={dialog}
        className={styles.panel}
        aria-label={label}
        data-closing={closing}
        onCancel={(e) => {
          e.preventDefault()
          close()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) close()
        }}
        onAnimationEnd={(e) => {
          if (closing && e.target === e.currentTarget && !e.nativeEvent.pseudoElement) {
            dialog.current!.close()
            setDraft('')
            setClosing(false)
          }
        }}
      >
        {draft && (
          <div className={styles.body}>
            <div className={styles.header}>
              <CalendarDays size={20} />
              <strong>{label}</strong>
              <button type="button" aria-label={t('cancel')} onClick={close}>
                <X size={20} />
              </button>
            </div>
            <div className={styles.wheels}>
              <Reel
                name={fields.of('day')!}
                labels={Array.from({ length: length(y, m) - firstDay + 1 }, (_, i) => {
                  const day = i + firstDay
                  const short = weekday.format(Date.UTC(y, m - 1, day)).replace(/\.$/, '')
                  return `${day} ${short}`
                })}
                index={d - firstDay}
                select={(i) => change(y, m, i + firstDay)}
              />
              <Reel
                name={fields.of('month')!}
                labels={Array.from({ length: 13 - firstMonth }, (_, i) =>
                  new Date(year, i + firstMonth - 1, 1).toLocaleString(locale, { month: 'long' }),
                )}
                index={m - firstMonth}
                select={(i) => change(y, i + firstMonth, d)}
              />
              <Reel
                name={fields.of('year')!}
                labels={Array.from({ length: Math.max(5, lastYear - year + 1) }, (_, i) => String(year + i))}
                index={y - year}
                select={(i) => change(year + i, m, d)}
              />
            </div>
            <button
              type="button"
              className={styles.confirm}
              onClick={() => {
                const today = calendarToday()
                const lower = today > minimum ? today : minimum
                onChange(draft < lower ? lower : draft)
                close()
              }}
            >
              <Check size={19} />
              {formatted(draft)}
            </button>
          </div>
        )}
      </dialog>
    </div>
  )
}
