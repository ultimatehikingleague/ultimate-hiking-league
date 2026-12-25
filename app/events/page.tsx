import { Suspense } from 'react'
import { unstable_cache } from 'next/cache'
import { eventReviewSummaries } from '../lib/event-reviews'
import type { EventCardItem } from '../components/EventCard'
import centres from './centres.json'
import ReviewRefresh from '@/app/components/reviews/ReviewRefresh'
import ReviewRankingCards from '../components/reviews/ReviewRankingCards'
import { getLocale, getTranslations } from 'next-intl/server'
import { eventAdIndex, getPartnerAds } from '../lib/partnerBookings'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatDistanceKm } from '../lib/activity/display'
import { supabase } from '../lib/supabase'
import EventsFilterClient from '../components/EventsFilterClient'
import EventCalendarScope from '../components/EventCalendarScope'
import { readEventCatalog } from '../lib/event-query-pages'
import { calendarToday } from '../lib/event-calendar-date'
import { loadEventCardDetails } from './card-details'

export const dynamic = 'force-dynamic'

type EventDistanceRow = {
  label: string | null
  distance_km: number | null
}

type EventRow = {
  id: number
  slug: string
  title: string | null
  city: string | null
  country: string | null
  country_code: string | null
  event_date: string | null
  brand: string | null
  event_distances: EventDistanceRow[] | null
}

// Cache only public rows. The Berlin date is part of the key, even across midnight.
const getEvents = unstable_cache(
  async (today: string) => {
    return readEventCatalog<EventRow>((after, limit) =>
      supabase
        .from('events_master')
        .select(
          'id, slug, title, city, country, country_code, event_date, brand, event_distances(label, distance_km)',
        )
        .gte('event_date', today)
        .gt('id', after)
        .order('id')
        .limit(limit),
    )
  },
  ['explorer-catalog-v1'],
  { revalidate: 60 },
)

const getInfo = unstable_cache(
  async (ids: number[]) => {
    const { data, error } = await supabase.rpc('event_explorer_info', { ids })
    if (error) throw error
    return data
  },
  ['explorer-info-v1'],
  { revalidate: 60 },
)

function getBrand(event: EventRow, fallback: string) {
  if (event.brand) return event.brand

  const title = event.title?.toLowerCase() ?? ''

  if (title.includes('ultramarsch')) return 'Ultramarsch'
  if (title.includes('mammutmarsch')) return 'Mammutmarsch'
  if (title.includes('megamarsch')) return 'Megamarsch'

  return fallback
}

function mapEventToCard(event: EventRow, locale: string): EventCardItem {
  const italian = locale === 'it'
  const spanish = locale === 'es'
  const distances = event.event_distances
    ?.slice()
    .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
    .map((d) => d.label ?? `${formatDistanceKm(d.distance_km) ?? '—'} km`)

  return {
    id: event.id,
    slug: event.slug,
    title: event.title?.trim() || event.city || '—',
    city: event.city ?? '—',
    country: event.country ?? '—',
    countryCode: event.country_code ?? '',
    date: event.event_date ?? '',
    km: event.event_distances?.flatMap((d) => (d.distance_km == null ? [] : [d.distance_km])),
    distances: distances?.length ? distances : ['—'],
    brand: getBrand(event, italian || spanish ? 'Evento' : 'Event'),
    special:
      event.country_code && event.country_code !== 'DE'
        ? italian
          ? 'Internazionale'
          : spanish
            ? 'Internacional'
            : 'International'
        : undefined,
  }
}

// Local preview before the Explorer migration. Never derive organizer IDs from names.
const previewProfiles = unstable_cache(
  async (ids: number[]) => {
    const rows = await eventReviewSummaries(ids)
    return [...rows.values()].map(({ event_id, organizer_name, organizer_slug }) => ({
      event_id,
      organizer_name,
      organizer_slug,
    }))
  },
  ['explorer-preview-profiles'],
  { revalidate: 600 },
)

function ExplorerLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      className="mb-5 grid h-[360px] place-items-center rounded-3xl border border-white/10 bg-[radial-gradient(ellipse_at_top,#10344e,#020a15)] sm:h-[620px]"
    >
      <div className="flex items-center gap-3 text-sm text-[#ebcf98]">
        <span className="size-2 rounded-full bg-[#ffdf9a] shadow-[0_0_13px_#ffc260] motion-safe:animate-pulse" />
        {label}
      </div>
    </div>
  )
}

async function Explorer({ locale, empty }: { locale: string; empty: string }) {
  const [events, partnerAds] = await Promise.all([getEvents(calendarToday()), getPartnerAds('events')])

  const upcomingEvents = events.map((event) => mapEventToCard(event, locale))
  type Info = {
    event_id: number
    organizer_id: number | null
    organizer_name: string
    latitude: number | null
    longitude: number | null
  }
  const info = new Map<number, Info>()
  const ads = eventAdIndex(partnerAds)
  const firstMonth = upcomingEvents[0]?.date.slice(0, 7)
  const featured = upcomingEvents.filter((event) => ads.has(event.id)).slice(0, 24)
  const firstCards = upcomingEvents
    .filter((event) => !ads.has(event.id) && event.date.slice(0, 7) === firstMonth)
    .slice(0, 24)
  const [initialDetails, response] = await Promise.all([
    loadEventCardDetails([...featured, ...firstCards]),
    getInfo(events.map((e) => e.id)).then(
      (data) => ({ data, error: null }),
      (error) => ({ data: null, error }),
    ),
  ])
  const { data, error } = response

  if (process.env.NODE_ENV === 'development' && error?.code === 'PGRST202') {
    const byId = new Map(upcomingEvents.map((e) => [e.id, e]))
    const batches = Array.from({ length: Math.ceil(events.length / 450) }, (_, i) =>
      events.slice(i * 450, i * 450 + 450).map((e) => e.id),
    )
    for (let i = 0; i < batches.length; i += 3) {
      const results = await Promise.all(batches.slice(i, i + 3).map((ids) => previewProfiles(ids)))
      for (const profile of results.flat()) {
        const event = byId.get(profile.event_id)
        if (event) {
          event.organizerLabel = profile.organizer_name
          event.organizerSlug = profile.organizer_slug
        }
      }
    }
  } else if (error) console.warn('Explorer', error.code)
  for (const row of (data ?? []) as Info[]) info.set(row.event_id, row)
  for (const event of upcomingEvents) {
    const row = info.get(event.id)
    event.point =
      row && row.latitude != null && row.longitude != null
        ? [row.latitude, row.longitude]
        : row
          ? undefined
          : (centres as Record<string, number[]>)[event.countryCode + '|' + event.city]
    if (row?.organizer_id) event.organizer = { id: row.organizer_id, name: row.organizer_name }
  }
  return upcomingEvents.length > 0 ? (
    <EventCalendarScope>
      <EventsFilterClient events={upcomingEvents} partnerAds={partnerAds} initialDetails={initialDetails} />
    </EventCalendarScope>
  ) : (
    <div className="rounded-2xl border border-white/8 bg-black/10 px-4 py-4 text-sm text-stone-400">
      {empty}
    </div>
  )
}

export default async function EventsPage() {
  const [t, locale, calendar] = await Promise.all([
    getTranslations('eventList'),
    getLocale(),
    getTranslations('eventCalendar'),
  ])
  return (
    <main className="min-h-screen bg-[#141312] text-stone-100">
      <ReviewRefresh />
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <img
            src="/mountain-hero.jpg"
            alt={t('hero')}
            className="h-full w-full object-cover object-[50%_20%]"
          />
        </div>

        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,10,14,0.28)_0%,rgba(10,12,16,0.48)_28%,rgba(12,12,12,0.74)_65%,#141312_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_30%)]" />
        <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-b from-transparent to-[#141312]" />

        <div className="relative z-10 mx-auto max-w-7xl px-6 pb-14 pt-10 md:px-10 md:pb-20 md:pt-14">
          <header>
            <div className="mb-0 flex justify-center">
              <img
                src="/ultimate-logo-transparent-weiss.png"
                alt="Ultimate Hiking League"
                className="h-[190px] w-[190px] object-contain opacity-95 drop-shadow-[0_0_24px_rgba(255,255,255,0.08)] md:h-[210px] md:w-[210px]"
              />
            </div>

            <div className="mx-auto max-w-5xl text-center">
              <div
                lang="en"
                translate="no"
                className="notranslate mb-4 text-sm font-semibold uppercase tracking-[0.30em] text-stone-200 md:text-base"
              >
                Ultimate European Hiking League
              </div>

              <h1 className="text-3xl font-bold tracking-tight text-white md:text-5xl">{t('title')}</h1>

              <p className="mx-auto mt-5 max-w-3xl text-lg font-medium text-stone-200">{t('intro')}</p>
            </div>

            <div className="mt-6 flex justify-center">
              <Link
                href="/"
                className="inline-block rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-stone-200 transition hover:border-white/20 hover:bg-white/10"
              >
                {t('backHome')}
              </Link>
            </div>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pb-10 sm:px-6 md:px-10">
        <ReviewRankingCards locale={locale} placement="calendar" />
        <section className="mb-12">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.22em] text-[#ebcf98]">
                UHL Event Explorer
              </p>
              <h2 className="text-2xl font-bold text-white">{t('upcoming')}</h2>
              <p className="mt-1 text-sm text-stone-400">{t('upcomingOnly')}</p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">
              {t('events')}
            </div>
          </div>

          <Suspense fallback={<ExplorerLoading label={calendar('loadingCalendar')} />}>
            <Explorer locale={locale} empty={t('noneListed')} />
          </Suspense>
        </section>
      </div>
    </main>
  )
}
