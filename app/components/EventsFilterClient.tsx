'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import Image from 'next/image'
import { ArrowUpRight, CalendarDays, MapPin } from 'lucide-react'
import { EventSponsors } from './PartnerPlacements'
import { eventAdIndex, type PartnerAd } from '../lib/partnerBookings'
import EventCalendarAction, { useEventCalendar } from './EventCalendarAction'
import type { ReviewSummary } from '../lib/event-reviews'
import { ReviewBadge } from './reviews/ReviewDisplay'
import type { CalendarPhoto } from '../lib/event-calendar-preview-photos'
import EventPhotoCredits from './EventPhotoCredits'

type EventItem = {
  id: number
  slug: string
  title: string
  city: string
  country: string
  countryCode: string
  date: string
  distances: string[]
  brand: string
  special?: string
  review?: ReviewSummary
  photo?: CalendarPhoto
}

type CountryOption = {
  code: string
  label: string
  count: number
}

type MonthGroup = {
  key: string
  label: string
  events: EventItem[]
}

function countryToFlag(countryCode: string | null) {
  if (!countryCode) return ''
  const code = countryCode.trim().toUpperCase()
  if (code.length !== 2) return ''
  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0))
  )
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

function getMonthLabel(date: string, locale: string, missing: string) {
  return date ? new Intl.DateTimeFormat(locale, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(date)) : missing
}

function EventCard({
  event,
  ads,
}: {
  event: EventItem
  ads?: PartnerAd[]
}) {
  const t = useTranslations('eventCalendar')
  const locale = useLocale()
  const photo = event.photo
  const date = event.date ? new Intl.DateTimeFormat(locale, {
    dateStyle: 'medium',
    timeZone: 'UTC',
  }).format(new Date(event.date)) : '—'

  return (
    <article className={'relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl border p-5 sm:p-6 ' +
      (photo ? 'pb-12 sm:pb-12 ' : '') +
      (ads?.[0]?.package_code === 'D' ? 'border-amber-200/50 bg-[#372e1d]' : ads ? 'border-emerald-200/35 bg-[#213125]' : 'border-white/10 bg-[#181a19]')}>
      {photo && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 -z-10 w-full sm:w-[78%]">
          <Image
            src={photo.file}
            alt=""
            fill
            unoptimized
            loading="lazy"
            sizes="(min-width: 1280px) 460px, (min-width: 640px) 75vw, 100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,#181a19_0%,#181a19ed_24%,#181a19ba_47%,#181a197a_68%,#181a1926_91%,#181a190c_100%),linear-gradient(0deg,#181a19c7_0%,#181a1966_19%,transparent_55%)]" />
        </div>
      )}

      {ads && <div className="mb-4"><EventSponsors ads={ads} /></div>}
      <div className="text-shadow-[0_1px_3px_#181a19,0_0_10px_#181a19]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-amber-100">
          <time dateTime={event.date || undefined}>
            <span className="sr-only">{t('date')}{' '}</span>{date}
          </time>
          {event.special && <span className="text-xs font-medium text-amber-100/85">{event.special}</span>}
        </div>

        <h3 className="mt-2 text-pretty break-words text-[1.7rem] leading-[1.12] font-bold tracking-tight text-white sm:text-[1.9rem]">
          {event.title}
        </h3>

        <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-stone-200">
          <span className="inline-flex items-center gap-1.5">
            <MapPin aria-hidden="true" className="size-4 shrink-0 text-amber-100/90" />
            <span className="font-semibold">{event.city}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true">{countryToFlag(event.countryCode)}</span>
            {event.country}
          </span>
        </div>
        {event.brand && <p className="mt-1 break-words text-sm text-stone-300">{event.brand}</p>}
      </div>

      {event.review?.review_count ? <div className="mt-3"><ReviewBadge {...event.review} locale={locale} /></div> : null}
      <ul aria-label={t('distances')} className="mt-4 mb-5 flex flex-wrap gap-1.5">
        {event.distances.map((distance, index) => (
          <li key={index} className="max-w-full break-words rounded-md bg-black/35 px-2.5 py-1 text-sm font-semibold text-white ring-1 ring-white/15 ring-inset">
            {distance}
          </li>
        ))}
      </ul>

      <div className="mt-auto flex flex-wrap items-start gap-2">
        <Link
          href={`/events/${event.slug}`}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          {t('openEvent')}
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </Link>

        <EventCalendarAction eventId={event.id} allowRemove={false} />
      </div>

      {photo && <EventPhotoCredits photo={photo} />}
    </article>
  )
}

export default function EventsFilterClient({
  events,
  partnerAds = [],
}: {
  events: EventItem[]
  partnerAds?: PartnerAd[]
}) {
  const t = useTranslations('eventCalendar')
  const locale = useLocale()
  const [selectedCountry, setSelectedCountry] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const { userId } = useEventCalendar()

  const countries = useMemo<CountryOption[]>(() => {
    const groupedCountries = new Map<string, number>()

    events.forEach((event) => {
      const code = event.countryCode?.trim().toUpperCase()
      if (!code || code.length !== 2) return

      const current = groupedCountries.get(code) ?? 0
      groupedCountries.set(code, current + 1)
    })

    return Array.from(groupedCountries.entries())
      .map(([code, count]) => ({
        code,
        label: countryNameFromCode(code),
        count,
      }))
      .sort((a, b) => a.label.localeCompare(b.label, 'de'))
  }, [events])

  const filteredEvents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    return events.filter((event) => {
      const matchesCountry =
        !selectedCountry || event.countryCode?.toUpperCase() === selectedCountry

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
  const featuredEvents = filteredEvents.filter(event => adsByEvent.has(event.id))

  const groupedEvents = useMemo<MonthGroup[]>(() => {
    const groups = new Map<string, MonthGroup>()

    filteredEvents.forEach((event) => {
      if (adsByEvent.has(event.id)) return
      const key = getMonthKey(event.date)
      const label = getMonthLabel(event.date, locale, t('noDate'))

      if (!groups.has(key)) {
        groups.set(key, {
          key,
          label,
          events: [],
        })
      }

      groups.get(key)?.events.push(event)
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
                key={country.code}
                type="button"
                onClick={() => setSelectedCountry(country.code)}
                className={`inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm transition ${
                  selectedCountry === country.code
                    ? 'border-stone-100 bg-stone-100 text-stone-950'
                    : 'border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                <span className="text-base">{countryToFlag(country.code)}</span>
                <span>{countryNameFromCode(country.code, locale)}</span>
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
        <div className="mb-8 grid gap-4 xl:grid-cols-2">
          {featuredEvents.map(event => (
            <EventCard key={event.id} event={event} ads={adsByEvent.get(event.id)} />
          ))}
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
                className="scroll-mt-32 pt-6 first:pt-0"
              >
                <div className="mb-6 flex items-center justify-between">
                  <h3 className="text-2xl font-bold capitalize text-white">
                    {group.label}
                  </h3>
                  <span className="text-xs uppercase tracking-[0.2em] text-stone-500">
                    {t('eventCount', { count: group.events.length })}
                  </span>
                </div>

                <div className="grid gap-4 xl:grid-cols-2">
                  {group.events.map((event) => (
                    <EventCard
                      key={event.id}
                      event={event}
                    />
                  ))}
                </div>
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