'use client'

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import { loadEventCardDetails } from '../events/card-details'
import type { EventCardItem } from './EventCard'

type Details = Awaited<ReturnType<typeof loadEventCardDetails>>

function EventCardBatch({ events, renderCard, initialDetails, eager }: {
  events: EventCardItem[]
  renderCard: (event: EventCardItem) => ReactNode
  initialDetails?: Details
  eager?: boolean
}) {
  const section = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(Boolean(eager))
  const [details, setDetails] = useState<Details>({})

  useEffect(() => {
    if (visible || !section.current) return
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) setVisible(true)
    }, { rootMargin: '400px' })
    observer.observe(section.current)
    return () => observer.disconnect()
  }, [visible])

  useEffect(() => {
    if (!visible) return
    const missing = events.filter(event => !initialDetails || !(event.id in initialDetails))
    if (missing.length === 0) return
    let current = true
    loadEventCardDetails(missing.map(({ id, slug }) => ({ id, slug })))
      .then(result => { if (current) setDetails(result) })
      .catch(error => console.error('Event card details could not be loaded', error))
    return () => { current = false }
  }, [events, initialDetails, visible])

  return (
    <div ref={section} className="grid gap-4 xl:grid-cols-2">
      {visible ? events.map(event => renderCard({
        ...event, ...initialDetails?.[event.id], ...details[event.id],
      })) : <div aria-hidden="true" className="min-h-64" />}
    </div>
  )
}

export default function EventCardBatches({ events, renderCard, initialDetails, eager }: {
  events: EventCardItem[]
  renderCard: (event: EventCardItem) => ReactNode
  initialDetails?: Details
  eager?: boolean
}) {
  const t = useTranslations('eventCalendar')
  const [limit, setLimit] = useState(24)
  const batches = useMemo(() => {
    const result = []
    for (let start = 0; start < Math.min(events.length, limit); start += 24) {
      result.push(events.slice(start, start + 24))
    }
    return result
  }, [events, limit])

  return (
    <>
      {batches.map((batch, index) => (
        <div key={batch[0].id} className={index ? 'mt-4' : undefined}>
          <EventCardBatch events={batch} renderCard={renderCard} initialDetails={initialDetails} eager={eager || index > 0} />
        </div>
      ))}
      {events.length > limit && (
        <button type="button" onClick={() => setLimit(value => value + 24)}
          className="mt-4 rounded-full border border-white/10 bg-white/[0.04] px-4 py-2 text-sm text-stone-200 hover:border-white/20 hover:bg-white/[0.06]">
          {t('loadMoreEvents')}
        </button>
      )}
    </>
  )
}
