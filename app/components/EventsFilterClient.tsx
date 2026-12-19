'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState, type CSSProperties } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import { CalendarDays } from 'lucide-react'
import { eventAdIndex, type PartnerAd } from '../lib/partnerBookings'
import EventCalendarAction, { useEventCalendar } from './EventCalendarAction'
import EventCard, { type EventCardItem } from './EventCard'
import EventCardBatches from './EventCardBatches'
import type { loadEventCardDetails } from '../events/card-details'
import { countryToFlag } from '../lib/event-country'

type MonthGroup = {
  key: string
  label: string
  events: EventCardItem[]
  count: number
}

function countryNameFromCode(countryCode: string | null, locale = 'de') {
  if (!countryCode) return 'Unbekannt'
  const code = countryCode.trim().toUpperCase()

  const names = new Intl.DisplayNames([locale], { type: 'region' })
  return names.of(code) ?? code
}

function getMonthKey(date: string) {
  return date ? date.slice(0, 7) : 'unknown'
}

const seasonAccents = ['#7DAFCB', '#8FB58A', '#D4B56E', '#C28B60']

function getMonthAccent(key: string) {
  const month = Number(key.slice(5, 7))
  return month >= 1 && month <= 12
    ? seasonAccents[Math.floor((month % 12) / 3)]
    : '#A8A29E'
}

function getMonthLabel(date: string, locale: string, missing: string) {
  return date ? new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date)) : missing
}

export default function EventsFilterClient({
  events,
  partnerAds = [],
  initialDetails,
}: {
  events: EventCardItem[]
  partnerAds?: PartnerAd[]
  initialDetails: Awaited<ReturnType<typeof loadEventCardDetails>>
}) {
  const t = useTranslations('eventCalendar')
  const locale = useLocale()
  const [selectedCountry, setSelectedCountry] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const { userId } = useEventCalendar()

  const countries = useMemo(() => {
    const codes = new Set(events.map(event => event.countryCode?.trim().toUpperCase())
      .filter(code => code?.length === 2))
    return [...codes].sort((a, b) => countryNameFromCode(a).localeCompare(countryNameFromCode(b), 'de'))
  }, [events])

  const filteredEvents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    return events.filter((event) => {
      const matchesCountry =
        !selectedCountry || event.countryCode?.trim().toUpperCase() === selectedCountry

      const matchesSearch =
        !normalizedQuery ||
        event.city.toLowerCase().includes(normalizedQuery) ||
        event.country.toLowerCase().includes(normalizedQuery) ||
        event.brand.toLowerCase().includes(normalizedQuery) ||
        event.distances.join(' / ').toLowerCase().includes(normalizedQuery)

      return matchesCountry && matchesSearch
    })
  }, [events, selectedCountry, searchQuery])

  const adsByEvent = useMemo(() => eventAdIndex(partnerAds), [partnerAds])
  const featuredEvents = useMemo(() => filteredEvents.filter(event => adsByEvent.has(event.id)), [filteredEvents, adsByEvent])

  const groupedEvents = useMemo<MonthGroup[]>(() => {
    const groups = new Map<string, MonthGroup>()

    filteredEvents.forEach((event) => {
      const key = getMonthKey(event.date)
      const label = getMonthLabel(event.date, locale, t('noDate'))

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label,
          events: [],
          count: 0,
        })
      }

      const group = groups.get(key)!
      group.count += 1
      if (!adsByEvent.has(event.id)) group.events.push(event)
    })

    return Array.from(groups.values()).sort((a, b) =>
      a.key.localeCompare(b.key)
    )
  }, [filteredEvents, adsByEvent, locale, t])

  return (
    <>
      {userId ? (
        <div className="mb-6 flex justify-end">
          <Link
            href="/account/calendar"
            className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-white/15 bg-white/[0.07] px-5 py-3 text-sm font-semibold text-stone-100 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-white/25 hover:bg-white/[0.12] hover:shadow-lg active:translate-y-0 active:scale-[0.98]"
          >
            <CalendarDays className="h-5 w-5 transition-transform duration-200 group-hover:scale-110" />
            {t('myCalendar')}
          </Link>
        </div>
      ) : null}

      <div className="mb-6 flex flex-col gap-4">
        <div>
          <label className="mb-2 block text-xs uppercase tracking-[0.18em] text-stone-500">
            {t('searchEvents')}
          </label>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none transition placeholder:text-stone-500 focus:border-white/20 focus:bg-black/20"
          />
        </div>

        {countries.length > 0 ? (
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setSelectedCountry('')}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                selectedCountry === ''
                  ? 'border-stone-100 bg-stone-100 text-stone-950'
                  : 'border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
              }`}
            >
              <span>{t('allCountries')}</span>
            </button>

            {countries.map((country) => (
              <button
                key={country}
                type="button"
                onClick={() => setSelectedCountry(country)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                  selectedCountry === country
                    ? 'border-stone-100 bg-stone-100 text-stone-950'
                    : 'border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                <span className="text-base">{countryToFlag(country)}</span>
                <span>{countryNameFromCode(country, locale)}</span>
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <div className="mb-4 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-stone-500">
        <span>
          {selectedCountry ? countryNameFromCode(selectedCountry, locale) : t('allCountries')}
        </span>
        <span>{t('eventCount', { count: filteredEvents.length })}</span>
      </div>

      {featuredEvents.length > 0 && (
        <div className="mb-8">
          <EventCardBatches events={featuredEvents} initialDetails={initialDetails} eager renderCard={event => (
            <EventCard key={event.id} event={event} ads={adsByEvent.get(event.id)}>
              <EventCalendarAction eventId={event.id} allowRemove={false} />
            </EventCard>
          )} />
        </div>
      )}

      {groupedEvents.length > 0 ? (
        <>
          <div className="sticky top-0 z-20 mb-8 -mx-2 px-2 py-2">
            <div className="overflow-x-auto md:overflow-visible">
              <div className="flex w-max gap-2 rounded-[1.5rem] border border-white/10 bg-[#141312]/85 p-2 backdrop-blur-xl md:w-auto md:flex-wrap md:p-3">
                {groupedEvents.map((group) => (
                  <a
                    key={group.key}
                    href={`#month-${group.key}`}
                    className="whitespace-nowrap rounded-full border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs text-stone-200 transition hover:border-white/20 hover:bg-white/[0.08] md:px-4 md:py-2 md:text-sm"
                  >
                    {group.label}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-14">
            {groupedEvents.map((group) => (
              <section
                key={group.key}
                id={`month-${group.key}`}
                aria-labelledby={`month-title-${group.key}`}
                style={{ '--month-accent': getMonthAccent(group.key) } as CSSProperties}
                className="scroll-mt-32"
              >
                <div className="calendar-month-banner mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl px-5 py-5 sm:mb-6 sm:px-7 sm:py-6">
                  <h3 id={`month-title-${group.key}`} className="text-2xl font-bold capitalize tracking-tight text-stone-50 sm:text-3xl lg:text-4xl">
                    {group.label}
                  </h3>
                  <span className="calendar-month-count rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums sm:px-4">
                    {t('eventCount', { count: group.count })}
                  </span>
                </div>

                {group.events.length > 0 && <EventCardBatches key={JSON.stringify([selectedCountry, searchQuery])}
                  events={group.events} monthly initialDetails={initialDetails} eager={group === groupedEvents[0]}
                  renderCard={event => (
                    <EventCard key={event.id} event={event}>
                      <EventCalendarAction eventId={event.id} allowRemove={false} />
                    </EventCard>
                  )} />}
              </section>
            ))}
          </div>
        </>
      ) : featuredEvents.length === 0 ? (
        <div className="rounded-2xl border border-white/8 bg-black/10 px-4 py-4 text-sm text-stone-400">
          {t('noneMatch')}
        </div>
      ) : null}
    </>
  )
}