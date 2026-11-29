import { getTranslations } from 'next-intl/server'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatDistanceKm } from '../lib/activity/display'
import { supabase } from '../lib/supabase'
import EventCalendarAction from '../components/EventCalendarAction'
import EventCalendarScope from '../components/EventCalendarScope'
import { isUpcomingOrToday } from '../lib/event-calendar-date'

type SearchPageProps = {
  searchParams: Promise<{
    q?: string
  }>
}

type HikerResult = {
  id: number
  display_name: string | null
  country: string | null
  total_km: number | null
  division: string | null
}

type EventDistanceResult = {
  id: number
  distance_km: number | null
  label: string | null
}

type EventResult = {
  id: number
  slug: string
  title: string | null
  city: string | null
  country: string | null
  country_code: string | null
  event_date: string | null
  brand: string | null
  event_distances?: EventDistanceResult[]
}

function countryToFlag(countryCode: string | null) {
  if (!countryCode) return ''
  const code = countryCode.trim().toUpperCase()
  if (code.length !== 2) return ''
  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0))
  )
}

function formatDate(dateText: string | null) {
  if (!dateText) return '—'
  return new Date(dateText).toLocaleDateString('de-DE')
}

function formatDistances(distances: EventDistanceResult[] | undefined) {
  if (!distances || distances.length === 0) return '—'

  return distances
    .slice()
    .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
    .map((distance) => {
      if (distance.label && distance.label.trim()) {
        return distance.label
      }

      if (typeof distance.distance_km === 'number') {
        return `${formatDistanceKm(distance.distance_km) ?? '—'} km`
      }

      return null
    })
    .filter(Boolean)
    .join(' / ')
}

export default async function SearchPage({
  searchParams,
}: SearchPageProps) {
  const [t, ui] = await Promise.all([getTranslations('publicSearch'), getTranslations('ui')])
  const params = await searchParams
  const query = params.q?.trim() ?? ''

  const hikerPromise = query
    ? supabase
        .from('hikers')
        .select('id, display_name, country, total_km, division')
        .eq('profile_status', 'active')
        .ilike('display_name', `%${query}%`)
        .order('total_km', { ascending: false })
        .limit(30)
    : Promise.resolve({ data: [] as HikerResult[] })

  const eventPromise = query
    ? supabase
        .from('events_master')
        .select(
          'id, slug, title, city, country, country_code, event_date, brand, event_distances(id, distance_km, label)'
        )
        .or(
          `title.ilike.%${query}%,city.ilike.%${query}%,country.ilike.%${query}%,brand.ilike.%${query}%`
        )
        .order('event_date', { ascending: true })
        .limit(30)
    : Promise.resolve({ data: [] as EventResult[] })

  const [{ data: hikers }, { data: events }] = await Promise.all([
    hikerPromise,
    eventPromise,
  ])

  return (
    <main className="min-h-screen bg-[#141312] px-6 py-12 text-stone-100 md:px-10">
      <div className="mx-auto max-w-5xl">
        <Link
          href="/"
          className="mb-6 inline-block text-sm text-stone-400 transition hover:text-white"
        >
          {t('back')}
        </Link>

        <section className="rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-xl shadow-black/10">
          <div className="mb-6">
            <div className="text-sm font-semibold uppercase tracking-[0.24em] text-stone-400">
              {t('title')}
            </div>
            <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">
              {t('intro')}
            </h1>
          </div>

          <form action="/search" method="get" className="mb-8">
            <div className="flex flex-col gap-3 sm:flex-row">
              <input
                type="text"
                name="q"
                defaultValue={query}
                placeholder={t('placeholder')}
                className="w-full rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-sm text-white outline-none placeholder:text-stone-500"
              />
              <button
                type="submit"
                className="rounded-2xl bg-stone-100 px-5 py-3 text-sm font-medium text-stone-950 transition hover:bg-white"
              >
                {ui('searchSubmit')}
              </button>
            </div>
          </form>

          {!query ? (
            <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-stone-400">
              {t('prompt')}
            </div>
          ) : (
            <div className="space-y-8">
              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-white">{t('profiles')}</h2>
                  <div className="text-sm text-stone-500">
                    {(hikers ?? []).length} {t('results')}
                  </div>
                </div>

                {(hikers ?? []).length > 0 ? (
                  <div className="space-y-3">
                    {(hikers ?? []).map((hiker) => (
                      <Link
                        key={hiker.id}
                        href={`/${hiker.id}`}
                        className="flex items-center gap-4 rounded-2xl border border-white/10 bg-black/10 p-4 transition hover:border-white/20 hover:bg-white/[0.05]"
                      >
                        <div className="text-xl">
                          {countryToFlag(hiker.country) || '🥾'}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="truncate font-semibold text-white">
                            {hiker.display_name ?? t('unknown')}
                          </div>
                          <div className="mt-1 text-sm text-stone-400">
                            {formatDistanceKm(hiker.total_km ?? 0)} km
                            {hiker.division ? ` · ${hiker.division}` : ''}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-stone-400">
                    {t('noProfiles')}
                  </div>
                )}
              </section>

              <section>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-xl font-bold text-white">{t('events')}</h2>
                  <div className="text-sm text-stone-500">
                    {(events ?? []).length} {ui('eventSearchResult')}
                  </div>
                </div>

                {(events ?? []).length > 0 ? (
                  <EventCalendarScope>
                    <div className="space-y-3">
                      {(events ?? []).map((event) => (
                        <article key={event.id} className="relative grid gap-3 rounded-2xl border border-white/10 bg-black/10 p-4 transition hover:border-white/20 hover:bg-white/[0.05]">
                          <Link
                            href={`/events/${event.slug}`}
                            className="block outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-stone-200"
                          >
                            <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                              <div className="min-w-0">
                                <div className="truncate font-semibold text-white">
                                  {event.city ?? t('unknownLocation')}
                                  {event.brand ? ` · ${event.brand}` : ''}
                                </div>

                                <div className="mt-1 text-sm text-stone-400">
                                  {event.title ?? t('untitledEvent')}
                                </div>

                                <div className="mt-1 text-sm text-stone-400">
                                  {countryToFlag(event.country_code)}{' '}
                                  {event.country ?? '—'}
                                </div>
                              </div>

                              <div className="text-left md:text-right">
                                <div className="text-sm text-stone-300">
                                  {formatDate(event.event_date)}
                                </div>
                                <div className="text-xs text-stone-500">
                                  {formatDistances(event.event_distances)}
                                </div>
                              </div>
                            </div>
                          </Link>
                          {isUpcomingOrToday(event.event_date) && <EventCalendarAction eventId={event.id} />}
                        </article>
                      ))}
                    </div>
                  </EventCalendarScope>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-stone-400">
                    {t('noEvents')}
                  </div>
                )}
              </section>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}