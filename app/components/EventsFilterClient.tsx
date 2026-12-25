'use client'

import { useLocale, useTranslations } from 'next-intl'
import { calendarToday } from '../lib/event-calendar-date'
import {
  blank,
  normalizeDates,
  useTabValue,
  useExplorerPosition,
  useBatches,
  resetView,
} from './explorer-state'
import { useEffect, useRef, useMemo, useState, type CSSProperties } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import DateWheel from './DateWheel'
import ExplorerMap from './ExplorerMap'
import { useEventFavorites, favoriteKeys } from './useEventFavorites'
import { ChevronDown, CalendarDays, Heart, SlidersHorizontal } from 'lucide-react'
import { eventAdIndex, type PartnerAd } from '../lib/partnerBookings'
import EventCalendarAction, { useEventCalendar } from './EventCalendarAction'
import EventCard, { type EventCardItem } from './EventCard'
import EventCardBatches from './EventCardBatches'
import type { loadEventCardDetails } from '../events/card-details'
import { countryToFlag } from '../lib/event-country'

const iconStyle =
  'inline-grid size-11 shrink-0 place-items-center rounded-full text-stone-100 hover:text-amber-200 aria-pressed:text-[#efca80] focus-visible:outline-2 focus-visible:outline-amber-200 '
const roundIconStyle = iconStyle + 'border border-white/20 bg-black/25'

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
  return month >= 1 && month <= 12 ? seasonAccents[Math.floor((month % 12) / 3)] : '#A8A29E'
}

function getMonthLabel(date: string, locale: string, missing: string) {
  return date
    ? new Intl.DateTimeFormat(locale, {
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(new Date(date))
    : missing
}

function profileKey(event: EventCardItem) {
  return event.organizer ? String(event.organizer.id) : event.organizerSlug
}
function OrganizerSearch({
  events,
  value,
  select,
}: {
  events: EventCardItem[]
  value: string
  select: (key: string) => void
}) {
  const locale = useLocale(),
    t = useTranslations('eventCalendar')
  const [query, search] = useState('')
  const profiles = useMemo(() => {
    const map = new Map<string, string>()
    for (const e of events) {
      const key = profileKey(e),
        name = e.organizer?.name || e.organizerLabel
      if (key && name) map.set(key, name)
    }
    return map
  }, [events])
  const needle = query.trim().toLocaleLowerCase(locale)
  const results = needle
    ? [...profiles]
        .filter(([, name]) => name.toLocaleLowerCase(locale).includes(needle))
        .sort((a, b) => a[1].localeCompare(b[1], locale))
        .slice(0, 6)
    : []
  return (
    <div className="w-full max-w-md">
      {value ? (
        <button
          className="flex min-h-12 w-full items-center justify-between rounded-xl border border-amber-100/30 px-4 text-left text-amber-100"
          onClick={() => select('')}
        >
          {profiles.get(value)} <span>×</span>
        </button>
      ) : (
        <>
          <input
            type="search"
            className="min-h-12 w-full rounded-xl border border-white/15 bg-white/5 px-4"
            aria-label={t('findOrganizer')}
            placeholder={t('findOrganizer')}
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') search('')
              if (e.key === 'Enter' && results.length) {
                select(results[0][0])
                search('')
              }
            }}
          />
          {needle && (
            <div className="max-h-52 overflow-y-auto overscroll-contain">
              {results.map(([key, name]) => (
                <button
                  key={key}
                  className="block min-h-12 w-full border-b border-white/10 px-4 text-left hover:text-amber-100"
                  onClick={() => {
                    select(key)
                    search('')
                  }}
                >
                  {name}
                </button>
              ))}
              {!results.length && <p className="p-3 text-sm">{t('noneMatch')}</p>}
            </div>
          )}
        </>
      )}
    </div>
  )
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
  const [selectedCountry, setSelectedCountry] = useTabValue('country', '')
  const [searchQuery, setSearchQuery] = useTabValue('query', '')
  const { userId, ready } = useEventCalendar()
  const [open, setOpen] = useTabValue('open', false)
  const [stored, save] = useTabValue('filters', blank)
  const [today, setToday] = useState(calendarToday)
  useEffect(() => {
    const update = () => setToday(calendarToday())
    // Berlin midnight always falls on a full minute, including DST changes.
    let timer: ReturnType<typeof setTimeout>
    function tick() {
      update()
      timer = setTimeout(tick, 60000 - (Date.now() % 60000))
    }
    timer = setTimeout(tick, 60000 - (Date.now() % 60000))
    window.addEventListener('focus', update)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('focus', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [])
  const f = useMemo(() => normalizeDates(stored, today), [stored, today])
  function set(next: typeof blank) {
    save(normalizeDates(next))
  }
  const batches = useBatches()
  const { keys, busy, failed, toggle } = useEventFavorites(userId)
  useExplorerPosition(f.favorites && ((!ready && !userId) || (!!userId && !keys && !failed)))
  const login = t('favoriteLogin')
  const picker = useRef<HTMLDetailsElement>(null)
  function selectCountry(code: string) {
    setSelectedCountry(code)
    if (picker.current) picker.current.open = false
  }
  function favorite(event: EventCardItem, organizer = false) {
    const name = organizer ? event.organizer?.name || event.organizerLabel : event.title
    if (!name) return null
    const key = organizer ? 'o' + event.organizer?.id : 'e' + event.id
    const saved = !!keys?.has(key)
    const label = (saved ? t('removeFavorite') : t(organizer ? 'saveOrganizer' : 'saveEvent')) + ' · ' + name
    const className = organizer ? iconStyle : roundIconStyle
    const icon = <Heart size={21} aria-hidden fill={saved ? 'currentColor' : 'none'} />
    if (!userId)
      return (
        <Link
          className={className}
          href="/login"
          title={label + ' · ' + login}
          aria-label={label + ' · ' + login}
        >
          {icon}
        </Link>
      )
    const disabled = !keys || busy || (organizer && !event.organizer)
    const text = failed || (organizer && !event.organizer) ? t('favoriteError') : label
    return (
      <button
        type="button"
        className={className}
        title={text}
        aria-label={text}
        aria-pressed={saved}
        disabled={disabled}
        onClick={() => toggle(key, organizer ? name : name + ' · ' + event.date)}
      >
        {icon}
      </button>
    )
  }
  const selectedProfile = f.organizer ? events.find((e) => profileKey(e) === f.organizer) : undefined
  const countries = useMemo(() => {
    const codes = new Set(
      events.map((event) => event.countryCode?.trim().toUpperCase()).filter((code) => code?.length === 2),
    )
    return [...codes].sort((a, b) =>
      countryNameFromCode(a, locale).localeCompare(countryNameFromCode(b, locale), locale),
    )
  }, [events, locale])

  const filterKeys = f.favorites ? keys : undefined
  const filteredEvents = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    return events.filter((event) => {
      const matchesCountry = !selectedCountry || event.countryCode?.trim().toUpperCase() === selectedCountry

      const matchesSearch =
        !normalizedQuery ||
        event.city.toLowerCase().includes(normalizedQuery) ||
        event.country.toLowerCase().includes(normalizedQuery) ||
        event.title.toLowerCase().includes(normalizedQuery) ||
        (event.organizer?.name || event.organizerLabel)?.toLowerCase().includes(normalizedQuery) ||
        event.brand.toLowerCase().includes(normalizedQuery) ||
        event.distances.join(' / ').toLowerCase().includes(normalizedQuery)

      const date = event.date.slice(0, 10)
      const end = f.range ? f.end : f.start
      return (
        date >= today &&
        matchesCountry &&
        (!f.organizer || profileKey(event) === f.organizer) &&
        matchesSearch &&
        (!f.start || date >= f.start) &&
        (!end || date <= end) &&
        ((!f.min && !f.max) ||
          event.km?.some((km) => km >= Number(f.min) && (!f.max || km <= Number(f.max)))) &&
        (!userId || !f.favorites || favoriteKeys(event).some((key) => filterKeys?.has(key)))
      )
    })
  }, [events, selectedCountry, searchQuery, f, userId, filterKeys, today])

  const adsByEvent = useMemo(() => eventAdIndex(partnerAds), [partnerAds])
  const featuredEvents = useMemo(
    () => filteredEvents.filter((event) => adsByEvent.has(event.id)),
    [filteredEvents, adsByEvent],
  )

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

    return Array.from(groups.values()).sort((a, b) => a.key.localeCompare(b.key))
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

        <div className="flex flex-wrap items-center gap-3">
          <button
            aria-expanded={open}
            onClick={() => setOpen(!open)}
            className="flex items-center gap-3 rounded-xl bg-[#ebcf98] px-5 py-3 font-semibold text-stone-950"
          >
            <SlidersHorizontal size={18} />
            {t('filters')} {open ? '−' : '+'}
          </button>
          {userId ? (
            <button
              disabled={!keys}
              aria-pressed={f.favorites}
              onClick={() => set({ ...f, favorites: !f.favorites })}
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-3 aria-pressed:text-amber-200"
            >
              <Heart size={17} fill={f.favorites ? 'currentColor' : 'none'} />
              {t('favorites')}
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-12 items-center gap-2 rounded-xl border border-white/20 px-3"
              title={login}
            >
              <Heart size={17} />
              {t('favorites')}
            </Link>
          )}
          <button
            className="ml-auto text-sm underline"
            onClick={() => {
              resetView()
              setOpen(false)
              set(blank)
              setSelectedCountry('')
              setSearchQuery('')
            }}
          >
            {t('reset')}
          </button>
        </div>
        {userId && f.favorites && keys && keys.size > 0 && (
          <div className="flex max-h-44 flex-wrap gap-2 overflow-auto">
            {[...keys].map(([key, label]) => (
              <button
                key={key}
                className="rounded-xl border border-amber-100/25 px-3 py-2 text-sm text-amber-100"
                disabled={busy}
                onClick={() => toggle(key)}
              >
                {label} ×
              </button>
            ))}
          </div>
        )}
        {failed && userId && <p role="alert">{t('favoriteError')}</p>}
        {open && (
          <>
            <label>
              <input
                type="checkbox"
                checked={f.range}
                onChange={(e) => set({ ...f, range: e.target.checked, end: '' })}
              />{' '}
              {t('period')}
            </label>
            <div className="relative grid grid-cols-2 gap-3 md:grid-cols-4">
              <DateWheel
                label={f.range ? t('from') : t('date')}
                minimum={today}
                value={f.start}
                lastYear={Number(events.at(-1)?.date.slice(0, 4)) || 0}
                onChange={(start) => set({ ...f, start })}
              />
              {f.range && (
                <DateWheel
                  label={t('to')}
                  minimum={f.start || today}
                  value={f.end}
                  lastYear={Number(events.at(-1)?.date.slice(0, 4)) || 0}
                  onChange={(end) => set({ ...f, end })}
                />
              )}
              {(['min', 'max'] as const).map((key, i) => (
                <label key={key} className="min-w-0 text-sm">
                  {t(i ? 'to' : 'from')} km
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    className="mt-1 block w-full min-w-0 rounded-xl bg-white/10 p-3 [color-scheme:dark]"
                    value={f[key]}
                    onChange={(e) => set({ ...f, [key]: e.target.value })}
                  />
                </label>
              ))}
            </div>
            <details
              ref={picker}
              className="w-full max-w-md rounded-2xl border border-white/15 bg-white/[.035]"
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  e.currentTarget.open = false
                  e.currentTarget.querySelector('summary')?.focus()
                }
              }}
              onBlur={(e) => {
                if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
                  e.currentTarget.open = false
              }}
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 px-4 text-[#ebcf98] [&::-webkit-details-marker]:hidden">
                {selectedCountry ? (
                  <>
                    <span>{countryToFlag(selectedCountry)}</span>
                    {countryNameFromCode(selectedCountry, locale)}
                  </>
                ) : (
                  t('allCountries')
                )}
                <ChevronDown className="ml-auto" size={18} />
              </summary>
              <div className="max-h-60 overflow-y-auto overscroll-contain border-t border-white/10">
                {['', ...countries].map((country) => (
                  <button
                    type="button"
                    className="flex min-h-12 w-full items-center gap-3 px-4 text-left hover:bg-white/5 aria-pressed:bg-amber-100/10 aria-pressed:text-[#ebcf98]"
                    key={country}
                    aria-pressed={country === selectedCountry}
                    onClick={() => {
                      selectCountry(country)
                      picker.current?.querySelector('summary')?.focus({ preventScroll: true })
                    }}
                  >
                    {country ? (
                      <>
                        <span>{countryToFlag(country)}</span>
                        {countryNameFromCode(country, locale)}
                      </>
                    ) : (
                      t('allCountries')
                    )}
                  </button>
                ))}
              </div>
            </details>
            <div className="flex items-center gap-2">
              <OrganizerSearch
                events={events}
                value={f.organizer}
                select={(organizer) => set({ ...f, organizer })}
              />
              {selectedProfile && favorite(selectedProfile, true)}
            </div>
          </>
        )}
      </div>
      <ExplorerMap
        events={filteredEvents}
        selected={selectedCountry}
        available={countries}
        heart={(event) => favorite(event)}
        initialDetails={initialDetails}
        choose={selectCountry}
      />

      <div className="mb-4 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-stone-500">
        <span>{selectedCountry ? countryNameFromCode(selectedCountry, locale) : t('allCountries')}</span>
        <span>{t('eventCount', { count: filteredEvents.length })}</span>
      </div>

      {featuredEvents.length > 0 && (
        <div className="mb-8">
          <EventCardBatches
            {...batches('featured')}
            events={featuredEvents}
            initialDetails={initialDetails}
            eager
            renderCard={(event) => (
              <EventCard
                favorites={favorite(event)}
                key={event.id}
                event={event}
                ads={adsByEvent.get(event.id)}
              >
                <EventCalendarAction
                  eventId={event.id}
                  allowRemove={false}
                  explorer={{ title: event.title, login, className: roundIconStyle }}
                />
              </EventCard>
            )}
          />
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
                  <h3
                    id={`month-title-${group.key}`}
                    className="text-2xl font-bold capitalize tracking-tight text-stone-50 sm:text-3xl lg:text-4xl"
                  >
                    {group.label}
                  </h3>
                  <span className="calendar-month-count rounded-full px-3 py-1.5 text-sm font-semibold tabular-nums sm:px-4">
                    {t('eventCount', { count: group.count })}
                  </span>
                </div>

                {group.events.length > 0 && (
                  <EventCardBatches
                    {...batches(group.key)}
                    events={group.events}
                    monthly
                    initialDetails={initialDetails}
                    eager={group === groupedEvents[0]}
                    renderCard={(event) => (
                      <EventCard favorites={favorite(event)} key={event.id} event={event}>
                        <EventCalendarAction
                          eventId={event.id}
                          allowRemove={false}
                          explorer={{ title: event.title, login, className: roundIconStyle }}
                        />
                      </EventCard>
                    )}
                  />
                )}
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
