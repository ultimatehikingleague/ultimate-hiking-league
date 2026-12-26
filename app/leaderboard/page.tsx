import { guide } from './hoty/guide'
import { getSeasonYear, underReview } from '../lib/season'
import { firstYear } from './hoty/data'
import { labels } from './hoty/labels'
import EventCalendarMessages from '../events/scoped-layout'
import ReviewRankingCards from '../components/reviews/ReviewRankingCards'
import { getLocale, getTranslations } from 'next-intl/server'
import { LiveBrandPlacement } from '../components/PartnerPlacements'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatRankingDistance } from '../../i18n/display'
import BrandHeader from '../components/BrandHeader'
import { supabase } from '../lib/supabase'
import { readEventCatalog } from '../lib/event-query-pages'
import { calendarToday } from '../lib/event-calendar-date'
import { loadEventCardDetails } from '../events/card-details'
import PastEventLeaderboardFilters, { type PastEventCard } from '../components/PastEventLeaderboardFilters'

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

const rankingCards = [
  {
    title: "overallRanking",
    href: '/leaderboard/overall',
    description:
      "overallDescription",
    badge: 'overall',
    badgeClass:
      'border border-stone-300/25 bg-stone-300/10 text-stone-100',
  },
  {
    title: "countryRanking",
    href: '/leaderboard/country',
    description:
      "countryDescription",
    badge: 'country',
    badgeClass:
      'border border-emerald-400/30 bg-emerald-400/12 text-emerald-200',
  },
  {
    title: "skyscraperRanking",
    href: '/skyscraper',
    description:
      "elevationDescription",
    badge: 'elevation',
    badgeClass:
      'border border-sky-400/30 bg-sky-400/12 text-sky-200',
  },
] as const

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
  const past = await readEventCatalog<EventRow>((after, limit) => supabase
    .from('events_master')
    .select('id, slug, title, city, country, country_code, event_date, brand, event_distances(label, distance_km)')
    .lt('event_date', today)
    .gt('id', after)
    .order('id')
    .limit(limit), true)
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



export default async function LeaderboardHubPage() {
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

          <Link
            href="/"
            className="inline-block text-sm text-stone-300 transition hover:text-white"
          >{t("backArrow")}</Link>

          <div className="mt-6 max-w-3xl rounded-[2rem] border border-white/10 bg-black/25 p-6 shadow-2xl shadow-black/20 backdrop-blur-sm md:p-8">
            <div className="text-sm font-semibold uppercase tracking-[0.24em] text-stone-300">{t("rankings")}</div>

            <h1 className="mt-2 text-4xl font-bold tracking-tight text-white md:text-5xl">{t("rankingHub")}</h1>
            {underReview(getSeasonYear()-1) && <p className="mt-2 text-amber-200">{getSeasonYear()-1} · {guide(locale).provisional}</p>}

            <p className="mt-3 text-sm leading-6 text-stone-300 md:text-base">{t("rankingChoices")}</p>
          </div>
        </div>
      </section>

      <section className="px-6 py-10 md:px-10 md:py-12">
        <LiveBrandPlacement surface="rankings" />
        <div className="mx-auto max-w-5xl">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">{t("availableRankings")}</h2>
              <p className="mt-1 text-sm text-stone-400">{t("futureRankings")}</p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">{t("rankingsShort")}</div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">

              <Link href="/leaderboard/hoty" className="rounded border-l-4 border-amber-300 bg-gradient-to-br from-stone-800 to-black p-6 transition hover:brightness-125 active:brightness-95">
                <span className="text-xs font-bold tracking-widest text-amber-200">HOTY · {Math.max(firstYear,getSeasonYear())}</span>
                <h3 lang="en" translate="no" className="mt-4 text-2xl font-black uppercase italic">Hiker of the Year</h3>
                <p className="mt-2 text-sm text-stone-300">{labels(locale).summary}</p>
              </Link>
            {rankingCards.map((card) => (
              <Link
                key={card.href}
                href={card.href}
                className="group rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-xl shadow-black/10 transition duration-300 hover:-translate-y-1 hover:border-white/20 hover:bg-white/[0.06]"
              >
                <div
                  className={`inline-flex rounded-full px-3 py-1.5 text-sm ${card.badgeClass}`}
                >
                  {t(card.badge)}
                </div>

                <h3 className="mt-4 text-2xl font-bold text-white">
                  {t(card.title)}
                </h3>

                <p className="mt-3 text-sm leading-6 text-stone-400">
                  {t(card.description)}
                </p>

                <div className="mt-5 text-sm font-medium text-stone-300 transition group-hover:text-white">{t("viewRanking")}</div>
              </Link>
            ))}
          </div>
          <ReviewRankingCards locale={locale} placement="hub" />
        </div>
      </section>

      <section className="px-6 pb-12 md:px-10 md:pb-16">
        <div className="mx-auto max-w-5xl">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">{t("pastRankings")}</h2>
              <p className="mt-1 text-sm text-stone-400">{t("pastRankingsDescription")}</p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">{t("eventLeaderboards")}</div>
          </div>

          {pastEvents.length > 0 ? (
            <EventCalendarMessages>
              <PastEventLeaderboardFilters pastEvents={pastEvents} initialDetails={initialDetails} />
            </EventCalendarMessages>
          ) : (
            <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-4 text-sm text-stone-400">{t("noPastRankings")}</div>
          )}
        </div>
      </section>
    </main>
  )
}