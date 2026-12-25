'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ChevronDown } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { explorerDetails as loadEventCardDetails } from './explorer-details'
import type { EventCardItem } from './EventCard'

type Details = Awaited<ReturnType<typeof loadEventCardDetails>>

function EventCardBatch({
  events,
  renderCard,
  initialDetails,
  eager,
  remember,
}: {
  events: EventCardItem[]
  renderCard: (event: EventCardItem) => ReactNode
  initialDetails?: Details
  eager?: boolean
  remember?: (limit: number) => void
}) {
  const section = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(Boolean(eager))
  const [details, setDetails] = useState<Details>({})

  useEffect(() => {
    if (visible || !section.current) return
    if (eager) {
      const frame = requestAnimationFrame(() => setVisible(true))
      return () => cancelAnimationFrame(frame)
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible(true)
      },
      { rootMargin: '400px' },
    )
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [visible, eager])

  useEffect(() => {
    if (visible) remember?.(24)
  }, [visible, remember])
  useEffect(() => {
    if (!visible) return

    const missing = events.filter((event) => !initialDetails || !(event.id in initialDetails))
    if (missing.length === 0) return
    let current = true
    loadEventCardDetails(missing.map(({ id, slug }) => ({ id, slug })))
      .then((result) => {
        if (current) setDetails(result)
      })
      .catch((error) => console.error('Event card details could not be loaded', error))
    return () => {
      current = false
    }
  }, [events, initialDetails, visible])

  return (
    <div ref={section} className="grid gap-4 xl:grid-cols-2">
      {visible ? (
        events.map((event) =>
          renderCard({
            ...event,
            ...initialDetails?.[event.id],
            ...details[event.id],
          }),
        )
      ) : (
        <div aria-hidden="true" className="min-h-64" />
      )}
    </div>
  )
}

const batchSize = 24

export default function EventCardBatches({
  events,
  renderCard,
  initialDetails,
  eager,
  monthly,
  limit: restoredLimit,
  remember,
  visited,
}: {
  events: EventCardItem[]
  renderCard: (event: EventCardItem) => ReactNode
  initialDetails?: Details
  eager?: boolean
  remember?: (limit: number) => void
  monthly?: boolean
  limit?: number
  visited?: boolean
}) {
  const t = useTranslations('eventCalendar')

  const [localLimit, setLocalLimit] = useState(batchSize)
  const limit = restoredLimit ?? localLimit
  const nextBatchStart = useRef<number | null>(null)
  const shown = Math.min(events.length, limit)
  const remaining = events.length - shown
  const progressText = monthly ? t('monthProgress', { shown, total: events.length }) : ''

  function loadMore() {
    if (monthly) nextBatchStart.current = shown
    if (remember) remember(limit + batchSize)
    else setLocalLimit(limit + batchSize)
  }
  const batches = useMemo(() => {
    const result = []
    for (let start = 0; start < Math.min(events.length, limit); start += batchSize) {
      result.push(events.slice(start, start + batchSize))
    }
    return result
  }, [events, limit])

  return (
    <>
      {batches.map((batch, index) => (
        <div
          key={batch[0].id}
          className={index ? 'mt-4 scroll-mt-32 focus:outline-none' : undefined}
          tabIndex={monthly && index > 0 ? -1 : undefined}
          ref={(node) => {
            if (node && nextBatchStart.current === index * batchSize) {
              nextBatchStart.current = null
              node.focus()
            }
          }}
        >
          <EventCardBatch
            events={batch}
            renderCard={renderCard}
            initialDetails={initialDetails}
            remember={remember}
            eager={visited || eager || index > 0}
          />
        </div>
      ))}
      {monthly && (
        <span className="sr-only" role="status">
          {progressText}
        </span>
      )}
      {monthly && remaining > 0 && (
        <div className="calendar-month-footer mt-5 flex flex-col items-center gap-4 rounded-2xl px-4 py-6 text-center sm:px-7">
          <div className="w-full max-w-sm">
            <p className="mb-2.5 text-sm font-medium tabular-nums text-stone-300" aria-hidden="true">
              {progressText}
            </p>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/15" aria-hidden="true">
              <div
                className="calendar-month-progress h-full rounded-full"
                style={{ width: `${(shown / events.length) * 100}%` }}
              />
            </div>
          </div>
          <button
            type="button"
            onClick={loadMore}
            className="calendar-month-load inline-flex min-h-11 max-w-full items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            {t('loadMoreMonthEvents')}
            <ChevronDown aria-hidden="true" className="size-4 shrink-0" />
          </button>
        </div>
      )}
      {!monthly && remaining > 0 && (
        <button
          type="button"
          onClick={loadMore}
          className="mt-4 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-stone-200 hover:border-white/20 hover:bg-white/[0.06]"
        >
          {t('loadMoreEvents')}
        </button>
      )}
    </>
  )
}
