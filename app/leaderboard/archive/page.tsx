import { getLocale, getMessages, getTranslations } from 'next-intl/server'
import { getSeasonYear } from '../../lib/season'
import { underReview } from '../../lib/season-review'
import EventCalendarMessages from '../../events/scoped-layout'
import { LiveBrandPlacement } from '../../components/PartnerPlacements'
import { formatRankingDistance } from '../../../i18n/display'
import BrandHeader from '../../components/BrandHeader'
import { supabase } from '../../lib/supabase'
import { readEventCatalog } from '../../lib/event-query-pages'
import { calendarToday } from '../../lib/event-calendar-date'
import { loadEventCardDetails } from '../../events/card-details'
import PastEventLeaderboardFilters, { type PastEventCard } from '../../components/PastEventLeaderboardFilters'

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

function getBrand(event: EventRow) {
  if (event.brand) return event.brand

  const title = event.title?.toLowerCase() ?? ''

  if (title.includes('ultramarsch')) return 'Ultramarsch'
  if (title.includes('mammutmarsch')) return 'Mammutmarsch'
  if (title.includes('megamarsch')) return 'Megamarsch'

  return 'Event'
}

async function getPastEvents(locale: string, unknownLabel: string) {
  const today = calendarToday()
  const past = await readEventCatalog<EventRow>(
    (after, limit) =>
      supabase
        .from('events_master')
        .select(
          'id, slug, title, city, country, country_code, event_date, brand, event_distances(label, distance_km)',
        )
        .lt('event_date', today)
        .gt('id', after)
        .order('id')
        .limit(limit),
    true,
  )
  const rows: PastEventCard[] = past.map((event) => {
    const eventDate = event.event_date ? new Date(event.event_date) : null

    return {
      id: event.id,
      slug: event.slug,
      title: event.title ?? event.city ?? 'Event',
      city: event.city ?? '—',
      country: event.country ?? '—',
      countryCode: event.country_code ?? '',
      brand: getBrand(event),
      date: event.event_date ?? '',
      monthKey: eventDate
        ? `${eventDate.getFullYear()}-${String(eventDate.getMonth() + 1).padStart(2, '0')}`
        : 'unknown',
      monthLabel: eventDate
        ? eventDate.toLocaleDateString(locale, {
            month: 'long',
            year: 'numeric',
          })
        : unknownLabel,
      distances:
        event.event_distances && event.event_distances.length > 0
          ? event.event_distances
              .slice()
              .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
              .map((d) => d.label ?? `${formatRankingDistance(d.distance_km, locale) ?? '—'} km`)
          : ['—'],
    }
  })

  return rows
}

export default async function EventArchive() {
  const [t, locale] = await Promise.all([getTranslations('ui'), getLocale()])
  const pastEvents = await getPastEvents(locale, t('unknown'))
  const initialDetails = await loadEventCardDetails(pastEvents.slice(0, 24))

  return (
    <main className="min-h-screen bg-[#141312] text-stone-100">
      <section
        className="relative overflow-hidden border-b border-white/10"
        style={{
          backgroundImage:
            "linear-gradient(to bottom, rgba(20,19,18,0.28), rgba(20,19,18,0.82)), url('/leaderboard-hero.png')",
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="mx-auto max-w-6xl px-6 py-12 md:px-10 md:py-16">
          <BrandHeader />

          <h1 className="text-3xl font-bold tracking-tight md:text-5xl">{t('pastRankings')}</h1>
          {(await underReview(getSeasonYear() - 1)) && (
            <p className="mt-2 text-amber-200">
              {getSeasonYear() - 1} · {(await getMessages()).hotyGuide.provisional}
            </p>
          )}
          <p className="mt-3 text-stone-300">{t('pastRankingsDescription')}</p>
        </div>
      </section>
      <section className="px-5 py-8">
        <LiveBrandPlacement surface="rankings" />
        <div className="mx-auto max-w-5xl">
          {pastEvents.length > 0 ? (
            <EventCalendarMessages>
              <PastEventLeaderboardFilters pastEvents={pastEvents} initialDetails={initialDetails} />
            </EventCalendarMessages>
          ) : (
            <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-4 text-sm text-stone-400">
              {t('noPastRankings')}
            </div>
          )}
        </div>
      </section>
    </main>
  )
}
