import EventCalendarMessages from '../events/scoped-layout'
import { getTranslations } from 'next-intl/server'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatDistanceKm } from '../lib/activity/display'
import { supabase } from '../lib/supabase'
import EventCalendarAction from '../components/EventCalendarAction'
import EventCalendarScope from '../components/EventCalendarScope'
import { calendarToday, isUpcomingOrToday } from '../lib/event-calendar-date'
import EventCard from '../components/EventCard'
import { countryToFlag } from '../lib/event-country'
import { getCalendarPhotos } from '../lib/event-calendar-photos'

type SearchPageProps = {
  searchParams: Promise<{
    q?: string | string[]
    page?: string | string[]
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

function formatDistances(distances: EventDistanceResult[] | undefined) {
  const labels = (distances ?? [])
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
    .filter((label): label is string => label !== null)
  return labels.length ? labels : ['—']
}

export default async function SearchPage({
  searchParams,
}: SearchPageProps) {
  const [t, ui, pagination] = await Promise.all([
    getTranslations('publicSearch'), getTranslations('ui'), getTranslations('skyscraper'),
  ])
  const params = await searchParams
  const query = typeof params.q === 'string' ? params.q.trim() : ''
  const pageSize = 30
  const requestedPage = typeof params.page === 'string' ? Number(params.page) : 1
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 1_000_000
    ? requestedPage : 1
  const first = (page - 1) * pageSize
  const pageLink = (target: number) => '/search?' + new URLSearchParams({ q: query, page: String(target) })

  const hikerPromise = query
    ? supabase
        .from('hikers')
        .select('id, display_name, country, total_km, division')
        .eq('profile_status', 'active')
        .ilike('display_name', `%${query}%`)
        .order('total_km', { ascending: false })
        .limit(30)
    : Promise.resolve({ data: [] as HikerResult[] })

  const distanceKm = /^\d{1,4}(?:[.,]\d{1,2})?$/.test(query) ? Number(query.replace(',', '.')) : null
  const eventFields = 'id, slug, title, city, country, country_code, event_date, brand, event_distances(id, distance_km, label)'
  const eventPromise = (() => {
    if (!query) return Promise.resolve({ data: [] as EventResult[], count: 0, error: null })

    const eventQuery = supabase.from('events_master')
    const pattern = JSON.stringify(`%${query}%`)
    const matches = distanceKm !== null
      ? eventQuery.select(`${eventFields}, matching_distance:event_distances!inner()`, { count: 'exact' })
          .eq('matching_distance.distance_km', distanceKm)
      : eventQuery.select(eventFields, { count: 'exact' })
          .or(['title', 'city', 'country', 'brand'].map(field => `${field}.ilike.${pattern}`).join(','))

    return matches.order('event_date').order('id').range(first, first + pageSize - 1)
  })()

  const [{ data: hikers }, { data: events, count, error }] = await Promise.all([hikerPromise, eventPromise])
  if (error) throw new Error(error.message)
  const total = count ?? 0
  const today = calendarToday()
  const photos = await getCalendarPhotos((events ?? []).map(event => event.slug))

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
                    {total} {ui('eventSearchResult')}
                  </div>
                </div>

                {(events ?? []).length > 0 ? (
                  <EventCalendarMessages>
                    <EventCalendarScope>
                      <div className="grid gap-4 lg:grid-cols-2">
                        {(events ?? []).map(event => (
                          <EventCard key={event.id} stretchedLink event={{
                            id: event.id,
                            slug: event.slug,
                            title: event.title?.trim() || t('untitledEvent'),
                            city: event.city ?? t('unknownLocation'),
                            country: event.country ?? '—',
                            countryCode: event.country_code ?? '',
                            date: event.event_date ?? '',
                            distances: formatDistances(event.event_distances),
                            brand: event.brand ?? '',
                            photo: photos.get(event.slug),
                          }}>
                            {isUpcomingOrToday(event.event_date, today) && <EventCalendarAction eventId={event.id} />}
                          </EventCard>
                        ))}
                      </div>
                    </EventCalendarScope>
                  </EventCalendarMessages>
                ) : (
                  <div className="rounded-2xl border border-white/10 bg-black/10 p-4 text-sm text-stone-400">
                    {t('noEvents')}
                  </div>
                )}
                {(page > 1 || first + pageSize < total) && (
                  <div className="mt-4 flex flex-wrap gap-3">
                    {page > 1 && <Link href={pageLink(page - 1)} className="rounded-full border border-white/10 px-4 py-2 text-sm">{pagination('previous')}</Link>}
                    {first + pageSize < total && <Link href={pageLink(page + 1)} className="rounded-full border border-white/10 px-4 py-2 text-sm">{pagination('next')}</Link>}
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