import ReviewRefresh from '@/app/components/reviews/ReviewRefresh'
import { useLocale, useTranslations } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatRankingDistance } from '../i18n/display'
import { clientScope } from '../i18n/client-scope'
import Image from 'next/image'
import { supabase } from './lib/supabase'
import EventEntry from './components/EventEntry'
import Nav from './components/Nav'
import HomeRankingPreview, { type HomePreview } from './components/HomeRankingPreview'
import previewStyles from './components/HomeRankingPreview.module.css'
import EventCard from './components/EventCard'
import { weeklyMovement } from './lib/weekly-ranking'
import { getCalendarPhotos } from './lib/event-calendar-photos'
import { formatDistanceKm } from './lib/activity/display'
import HomeRegistrationCta from './components/HomeRegistrationCta'
import SeasonRefresh from './components/SeasonRefresh'
import HomeMilestoneShop from './components/HomeMilestoneShop'
import { getSeasonYear, SEASON_RANKINGS_START } from './lib/season'
import { fetchActiveHikers, fetchSeasonRows, fetchSkyscraperRanking, rankDistance, rankingResult } from './lib/rankings'
import { getPartnerAds } from './lib/partnerBookings'
import { BrandPlacement, HomePartnerPlacements } from './components/PartnerPlacements'
import ChristmasChallengeJoinButton from './components/ChristmasChallengeJoinButton'
import LatestEventReviews from './components/reviews/LatestEventReviews'
import { latestEventReviews } from './lib/event-reviews'
import { CalendarDays, Trophy, CircleCheck } from 'lucide-react'

const HomeMilestoneMessages = clientScope('homeMilestoneShop')
const HomeCalendarMessages = clientScope('eventCalendar')

type HomeEventItem = {
  id: number
  slug: string
  title: string | null
  country: string | null
  event_date: string | null
  is_featured?: boolean | null
  city?: string | null
  country_code?: string | null
  brand?: string | null
  event_distances?: { label: string | null; distance_km: number | null }[] | null
}

async function fetchUpcomingHomeEvents(preview: HomePreview | null): Promise<HomeEventItem[]> {
  const today = new Date().toISOString().slice(0, 10)

  const { data, error } = await supabase
    .from('events_master')
    .select(preview
      ? 'id, slug, title, country, event_date, is_featured, city, country_code, brand, event_distances(label, distance_km)'
      : 'id, slug, title, country, event_date, is_featured')
    .gte('event_date', today)
    .order('event_date', { ascending: true })
    .limit(preview === 'championship' ? 6 : 5)
    .returns<HomeEventItem[]>()

  if (error || !data) {
    return []
  }

  return data
}

export const dynamic = 'force-dynamic'

function countryToFlag(country: string | null) {
  if (!country) return ''
  const code = country.trim().toUpperCase()
  if (code.length !== 2) return ''
  return String.fromCodePoint(
    ...[...code].map((char) => 127397 + char.charCodeAt(0))
  )
}

function getDivisionTitleClass(division: string) {
  switch (division) {
    case 'platinum':
      return 'text-fuchsia-200'
    case 'gold':
      return 'text-yellow-200'
    case 'silver':
      return 'text-slate-200'
    default:
      return 'text-white'
  }
}

function getDivisionDotClass(division: string) {
  switch (division) {
    case 'platinum':
      return 'bg-fuchsia-300'
    case 'gold':
      return 'bg-yellow-300'
    case 'silver':
      return 'bg-slate-200'
    default:
      return 'bg-white'
  }
}

function formatLeagueKm(value: number | null | undefined, locale: string) {
  const safeValue = typeof value === 'number' && !Number.isNaN(value) ? value : 0
  return Math.round(safeValue).toLocaleString(locale)
}

function RankingColumn({
  title,
  href,
  hikers,
  unit = 'km',
  divisionStyle,
  divisionDotClass,
}: {
  title: string
  href: string
  hikers: { id: number; display_name: string | null; country: string | null; value: number }[] | null
  unit?: 'km' | 'hm'
  divisionStyle?: string
  divisionDotClass?: string
}) {
  const t = useTranslations('ui')
  const locale = useLocale()
  return (
    <section className="rounded-3xl border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/10 backdrop-blur-sm transition-all duration-300 hover:border-white/15 hover:bg-white/[0.07]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className={`flex items-center text-lg font-semibold ${divisionStyle ?? 'text-white'}`}>
          {divisionDotClass ? (
            <span className={`mr-2 inline-block h-4 w-4 rounded-full ${divisionDotClass}`} />
          ) : null}
          {title}
        </h3>

        <Link
          href={href}
          className="text-xs font-medium uppercase tracking-[0.18em] text-stone-400 transition hover:text-white"
        >{t("more")}</Link>
      </div>

      <div className="space-y-2">
        {!hikers?.length && <p className="text-sm text-stone-400">{t(hikers ? 'rankingEmpty' : 'rankingUnavailable')}</p>}
        {hikers?.slice(0, 10).map((hiker, index) => {
          const isTop3 = index < 3

          return (
            <Link
              key={hiker.id}
              href={`/${hiker.id}`}
              className={`flex items-center gap-3 rounded-2xl border px-3 py-3 transition-all duration-300 ${
                isTop3
                  ? 'border-white/12 bg-white/[0.07] hover:border-white/25 hover:bg-white/[0.11]'
                  : 'border-white/8 bg-black/10 hover:border-white/15 hover:bg-white/5'
              }`}
            >
              <div
                className={`w-7 text-sm font-semibold ${
                  isTop3 ? 'text-white' : 'text-stone-300'
                }`}
              >
                {index + 1}.
              </div>

              <div className="w-6 text-center text-base">
                {countryToFlag(hiker.country) || '—'}
              </div>

              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-white">
                  {hiker.display_name}
                </div>
                <div className="text-xs text-stone-400">
                  {unit === 'hm' ? hiker.value.toLocaleString(locale) : formatRankingDistance(hiker.value, locale)} {unit}
                </div>
              </div>
            </Link>
          )
        })}
      </div>
    </section>
  )
}

type HomeProps = { searchParams?: Promise<{ homePreview?: string | string[]; divisionLeaders?: string | string[] }> }

export default async function Home({ searchParams }: HomeProps = {}) {
  const localOptions = process.env.NODE_ENV === 'development' ? await searchParams : undefined
  const request = localOptions?.homePreview
  const preview: HomePreview | null = request === 'dashboard' ? 'dashboard' : 'championship'
  const dashboardHero = preview === 'dashboard'
  const year = getSeasonYear()
  const useSeason = year >= SEASON_RANKINGS_START
  const [t, locale] = await Promise.all([getTranslations('ui'), getLocale()])
  const [{ data: christmasChallenge }, { data: siteStatsRow, error: siteStatsError }] = await Promise.all([
    supabase
    .from('challenges')
    .select(
      'id, slug, title, registration_start, registration_end, challenge_start, challenge_end, min_distance_km, status'
    )
    .eq('slug', 'christmas-challenge-2026')
    .single(),
    supabase
    .from('site_stats')
    .select('key, value_numeric')
    .eq('key', 'total_km')
    .single(),
  ])

    const { data: christmasParticipants } = christmasChallenge
      ? await supabase
          .from('challenge_participants')
          .select('hiker_id')
          .eq('challenge_id', christmasChallenge.id)
      : { data: [] }
    const christmasParticipantIds =
      christmasParticipants?.map((participant) => participant.hiker_id) ?? []

    const { data: christmasParticipantHikers } =
      christmasParticipantIds.length > 0
        ? await supabase
            .from('hikers')
            .select('id, display_name, country, profile_status')
            .in('id', christmasParticipantIds)
            .eq('profile_status', 'active')
        : { data: [] }

  const totalLeagueKm = siteStatsError
    ? 0
    : parseFloat(String(siteStatsRow?.value_numeric ?? '0'))

  const activeHikers = fetchActiveHikers(undefined, { profileImages: !!preview, weekly: preview === 'championship' })
  const seasonRows = fetchSeasonRows(year)
  const [hikers, season, skyscraper, homeEvents, partnerAds, reviews] = await Promise.all([
    rankingResult('Active hikers', activeHikers),
    useSeason ? rankingResult('Season', seasonRows) : undefined,
    rankingResult('Skyscraper', fetchSkyscraperRanking(year, activeHikers, seasonRows)),
    fetchUpcomingHomeEvents(preview),
    getPartnerAds('home'),
    latestEventReviews(),
  ])

  const distanceRows = (ranking: ReturnType<typeof rankDistance>) =>
    ranking.map(hiker => ({ ...hiker, value: hiker.total_km }))
  const divisionRows = (division: string) => hikers && season !== null
    ? distanceRows(rankDistance(hikers.filter(hiker => hiker.division === division), season, useSeason)).map(hiker => ({
      ...hiker,
      movement: weeklyMovement(hiker, 'division', hiker.rank, useSeason ? year : undefined),
    }))
    : null

  const allTimeCard = (
    <RankingColumn
      title={t('allTimeRanking')}
      href="/leaderboard/overall"
      hikers={hikers && distanceRows(rankDistance(hikers))}
    />
  )
  const previewPhotos = preview ? await getCalendarPhotos(homeEvents.map(event => event.slug)) : null
  const middleAds = partnerAds.filter(ad => ad.booking_type === 'brand_partner' && ad.package_code === 'A')
  const topAds = partnerAds.filter(ad => ad.booking_type !== 'brand_partner' || ad.package_code !== 'A')

  return (
    <main className="min-h-screen bg-[#141312] text-stone-100" data-home-concept={preview ?? undefined}>
      <ReviewRefresh />
      <SeasonRefresh year={year} />
      <section className="relative overflow-hidden">
        <div className="absolute inset-0">
          <picture>
            <source type="image/avif" srcSet="/images/home/mountain-hero.avif" />
            <source type="image/webp" srcSet="/images/home/mountain-hero.webp" />
            <img
              src="/mountain-hero.jpg"
              alt={t("mountains")}
              width={1024}
              height={1536}
              loading="eager"
              fetchPriority="high"
              className="h-full w-full object-cover object-[72%_18%] md:object-[72%_16%] xl:object-[72%_14%]"
            />
          </picture>
        </div>

        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,10,14,0.26)_0%,rgba(10,12,16,0.42)_28%,rgba(12,12,12,0.70)_62%,#141312_100%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.08),transparent_30%)]" />
        <div className="absolute inset-x-0 bottom-0 h-64 bg-gradient-to-b from-transparent to-[#141312]" />

        <div className={`relative z-10 mx-auto max-w-7xl px-6 pt-10 pb-16 md:px-10 md:pt-14 md:pb-20 ${dashboardHero ? previewStyles.heroInner : ""}`}>
          <header>
            <div className={`mb-0 flex justify-center ${dashboardHero ? previewStyles.heroLogo : ""}`}>
              <img
                src="/ultimate-logo-transparent-weiss.png"
                alt="Ultimate Hiking League"
                className="h-[230px] w-[230px] object-contain opacity-95 drop-shadow-[0_0_24px_rgba(255,255,255,0.08)]"
              />
            </div>

            <div className={`mx-auto max-w-5xl text-center ${dashboardHero ? previewStyles.heroTitle : ""}`}>
              <div lang="en" translate="no" className="notranslate mb-0 text-sm font-semibold uppercase tracking-[0.30em] text-stone-200 md:text-base">
                Ultimate European Hiking League
              </div>

              <h1 lang="en" translate="no" className="notranslate text-3xl font-bold tracking-tight text-white md:text-5xl">
                Show us who you are.
              </h1>

              <p className="mx-auto mt-5 max-w-3xl text-lg font-medium text-stone-200">{t("leagueTagline")}</p>
              <HomeRegistrationCta />
            </div>

            <div className={`mx-auto mt-8 max-w-7xl ${dashboardHero ? previewStyles.heroNav : ""}`}>
              <Nav compactOnMobile={dashboardHero || topAds.length > 0} />
              <HomePartnerPlacements ads={topAds} />
            </div>

            <div className={`mx-auto mt-7 grid w-fit max-w-full grid-cols-2 items-start justify-items-stretch gap-0 text-center sm:gap-5 ${dashboardHero ? previewStyles.shops : ""}`}>
              <Link
                href="/shop"
                aria-label={t("openStore")}
                className="group inline-flex flex-col items-center rounded-full px-3 pb-3 outline-offset-4 transition-transform duration-300 hover:-translate-y-1 focus-visible:outline-2 focus-visible:outline-cyan-300 motion-reduce:transform-none"
              >
                <Image
                  src="/shop/ultimate-outdoor-shop-icon.png"
                  alt={t("storeImage")}
                  width={1287}
                  height={1222}
                  sizes="(min-width: 768px) 210px, 170px"
                  className="h-auto w-[170px] max-w-full drop-shadow-[0_8px_24px_rgba(0,229,213,0.16)] transition-[filter] duration-300 group-hover:drop-shadow-[0_8px_32px_rgba(0,229,213,0.32)] md:w-[210px]"
                />
                <span className="mt-2 text-sm font-semibold tracking-wide text-cyan-200 transition-colors group-hover:text-white">{t("toStore")}{' '}<span aria-hidden="true">→</span></span>
              </Link>
              <HomeMilestoneMessages>
                <HomeMilestoneShop />
              </HomeMilestoneMessages>
            </div>
          </header>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6 pb-8 md:px-10">
                {christmasChallenge && christmasChallenge.status !== 'archived' ? (
                  <section
                    className="mb-8 overflow-hidden rounded-[2rem] border border-white/15 shadow-2xl shadow-black/30"
                    style={{
                      backgroundImage:
                        "linear-gradient(90deg, rgba(14,13,13,0.94) 0%, rgba(18,16,17,0.82) 48%, rgba(18,16,17,0.42) 100%), url('/images/home/christmas-challenge-2026-hero.webp')",
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    <div className="px-6 py-10 md:px-10 md:py-12">
                      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.28em] text-amber-200">
                        <span className="text-base">✦</span>{t("christmasSpecial")}</div>

                      <h2 className="mt-3 max-w-3xl text-3xl font-bold text-white md:text-4xl">
                        Christmas Challenge 2026
                      </h2>

                      <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-300 md:text-base">{t("christmasDescription")}</p>

                      <div className="mt-5 grid max-w-[760px] gap-3 md:grid-cols-3">
                        <div className="flex min-h-[74px] items-center gap-3 rounded-2xl border border-white/40 bg-white/[0.04] px-4 py-3 backdrop-blur-sm">
                          <CalendarDays
                            size={17}
                            strokeWidth={1.8}
                            className="text-stone-300"
                          />
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-stone-500">{t("period")}</div>
                            <div className="text-sm font-semibold text-white">{t("christmasDates")}</div>
                          </div>
                        </div>

                        <div className="flex min-h-[74px] items-center gap-3 rounded-2xl border border-amber-300/30 bg-amber-300/[0.07] px-4 py-3 backdrop-blur-sm">
                          <Trophy
                            size={17}
                            strokeWidth={1.8}
                            className="text-amber-200"
                          />
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-200/70">{t("grandPrize")}</div>
                            <div className="text-sm font-semibold text-white">
                              Garmin Venu Sq
                            </div>
                          </div>
                        </div>

                        <div className="flex min-h-[74px] items-center gap-3 rounded-2xl border border-emerald-300/30 bg-emerald-300/[0.06] px-4 py-3 backdrop-blur-sm">
                          <CircleCheck
                            size={17}
                            strokeWidth={1.8}
                            className="text-emerald-200"
                          />
                          <div>
                            <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-200/70">{t("participation")}</div>
                            <div className="text-sm font-semibold text-white">{t("freeUntil")}</div>
                          </div>
                        </div>
                      </div>

                      <div className="mt-6 flex flex-wrap items-center gap-3">
                        <ChristmasChallengeJoinButton
                          challengeId={christmasChallenge.id}
                          challengeStatus={christmasChallenge.status}
                        />

                        <Link
                          href={`/challenges/${christmasChallenge.slug}`}
                          className="inline-flex min-h-[50px] items-center rounded-2xl border border-white/15 bg-black/30 px-6 py-3 font-semibold text-white transition hover:border-white/25 hover:bg-white/10"
                        >{t("viewChallenge")}</Link>

                        <div className="ml-1 text-sm text-stone-400">
                          {t('participantCount', { count: christmasParticipantHikers?.length ?? 0 })}
                        </div>
                      </div>
                    </div>
                  </section>
                ) : null}
               <section className="mb-8 rounded-[1.75rem] border border-white/8 bg-white/[0.03] px-6 py-5 shadow-lg shadow-black/10 backdrop-blur-sm">
                  <div className="text-center">
                    <div className="text-[11px] font-semibold uppercase tracking-[0.24em] text-stone-500">{t("leagueProgress")}</div>

                    <p className="mt-2 text-base text-stone-300 md:text-lg">
                      {t.rich('progress', {
                        kilometres: formatLeagueKm(totalLeagueKm, locale),
                        distance: chunks => <span className="font-semibold text-white">{chunks}</span>,
                      })}
                    </p>
                  </div>
                </section>

        {middleAds.length > 0 && <div className="mb-8"><BrandPlacement ads={middleAds} /></div>}
        {preview ? (
          <HomeRankingPreview
            variant={preview}
            compactDivisionLeaders={preview === 'championship' && localOptions?.divisionLeaders !== 'classic'}
            rankings={{
              all: hikers && distanceRows(rankDistance(hikers)).map(hiker => ({
                ...hiker, movement: weeklyMovement(hiker, 'all', hiker.rank),
              })),
              platinum: divisionRows('platinum'),
              gold: divisionRows('gold'),
              silver: divisionRows('silver'),
              skyscraper: skyscraper?.map(hiker => ({ ...hiker, value: hiker.totalElevation })) ?? null,
            }}
            seasonal={useSeason ? {
              year,
              hikers: hikers && season ? distanceRows(rankDistance(hikers, season)) : null,
            } : undefined}
            events={(
              <div className={previewStyles.events}>
                <div className={previewStyles.eventHeading}>
                  <h2>{t('upcomingEvents')}</h2>
                  <EventEntry>{t('allEvents')} <span aria-hidden="true">↗</span></EventEntry>
                </div>
                {homeEvents.length ? (
                  <HomeCalendarMessages>
                    <div className={previewStyles.eventGrid}>
                      {homeEvents.map(event => (
                        <EventCard key={event.id} stretchedLink event={{
                          id: event.id,
                          slug: event.slug,
                          title: event.title?.trim() || event.city || t('untitledEvent'),
                          city: event.city ?? '—',
                          country: event.country ?? '—',
                          countryCode: event.country_code ?? '',
                          date: event.event_date ?? '',
                          brand: event.brand ?? '',
                          special: event.is_featured ? t('featured') : undefined,
                          distances: (event.event_distances ?? []).slice()
                            .sort((a, b) => (a.distance_km ?? 0) - (b.distance_km ?? 0))
                            .map(distance => distance.label ?? `${formatDistanceKm(distance.distance_km) ?? '—'} km`),
                          photo: previewPhotos?.get(event.slug),
                        }} />
                      ))}
                    </div>
                  </HomeCalendarMessages>
                ) : <p className="text-sm text-stone-400">{t('noUpcomingEvents')}</p>}
                <LatestEventReviews rows={reviews} locale={locale} />
              </div>
            )}
          />
        ) : <>
        <section className="mb-12 rounded-[2rem] border border-white/10 bg-gradient-to-b from-white/[0.07] to-white/[0.03] p-6 shadow-2xl shadow-black/20 backdrop-blur-sm">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-white">{t("topRankings")}</h2>
              <p className="mt-1 text-sm text-stone-400">{t("homeRankingsDescription")}</p>
            </div>

            <div className="hidden text-xs uppercase tracking-[0.2em] text-stone-500 md:block">{t("rankingsShort")}</div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {useSeason ? (
              <RankingColumn
                title={t('topSeason', { year })}
                href="/leaderboard/overall?season=current"
                hikers={hikers && season ? distanceRows(rankDistance(hikers, season)) : null}
              />
            ) : allTimeCard}
            <RankingColumn
              title={t('topDivisionLabel', { division: 'Platinum' })}
              href="/division/platinum"
              hikers={divisionRows('platinum')}
              divisionStyle={getDivisionTitleClass('platinum')}
              divisionDotClass={getDivisionDotClass('platinum')}
            />
            <RankingColumn
              title={t('topDivisionLabel', { division: 'Gold' })}
              href="/division/gold"
              hikers={divisionRows('gold')}
              divisionStyle={getDivisionTitleClass('gold')}
              divisionDotClass={getDivisionDotClass('gold')}
            />
            <RankingColumn
              title={t('topDivisionLabel', { division: 'Silver' })}
              href="/division/silver"
              hikers={divisionRows('silver')}
              divisionStyle={getDivisionTitleClass('silver')}
              divisionDotClass={getDivisionDotClass('silver')}
            />
          </div>
        </section>

        <section className={`grid items-start gap-6 ${useSeason ? "lg:grid-cols-3" : "lg:grid-cols-2"}`}>
          <RankingColumn
            title={t('topDivisionLabel', { division: 'Skyscraper' })}
            href="/skyscraper"
            hikers={skyscraper?.map(hiker => ({ ...hiker, value: hiker.totalElevation })) ?? null}
            unit="hm"
          />
          {useSeason && allTimeCard}

          <div className="grid min-w-0 gap-6">
            <div className="rounded-[2rem] border border-white/10 bg-gradient-to-b from-[#26231f] to-[#1c1a17] p-6 shadow-xl shadow-black/20 backdrop-blur-sm">
              <div className="mb-5">
                <h3 className="text-xl font-bold text-white">{t("upcomingEvents")}</h3>
                <p className="mt-1 text-sm text-stone-400">{t("upcomingDescription")}</p>
              </div>

              <div className="space-y-3">
                {homeEvents.length > 0 ? (
                  homeEvents.map((event) => (
                    <Link
                      key={event.id}
                      href={`/events/${event.slug}`}
                      className={`block rounded-2xl px-4 py-4 transition ${
                        event.is_featured
                          ? 'border border-amber-400/25 bg-amber-400/10 hover:border-amber-300/40 hover:bg-amber-400/15'
                          : 'border border-white/8 bg-black/10 hover:border-white/15 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-sm font-semibold text-white">
                          {event.title ?? t('untitledEvent')}
                        </div>

                        {event.is_featured && (
                          <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-amber-200">{t("featured")}</span>
                        )}
                      </div>
                      <div className="text-xs text-stone-400">
                        {event.event_date
                          ? new Date(event.event_date).toLocaleDateString(locale, {
                              day: '2-digit',
                              month: 'long',
                            })
                          : t("datePending")}
                        {event.country ? ` · ${event.country}` : ''}
                      </div>
                    </Link>
                  ))
                ) : (
                  <div className="rounded-2xl border border-white/8 bg-black/10 px-4 py-4 text-sm text-stone-400">{t("noUpcomingEvents")}</div>
                )}
              </div>

              <div className="mt-6">
                <EventEntry
                  className="inline-block rounded-2xl bg-stone-100 px-5 py-3 text-sm font-medium text-stone-950 transition hover:-translate-y-0.5 hover:bg-white"
                >{t("allEvents")}</EventEntry>
              </div>
            </div>
            <LatestEventReviews rows={reviews} locale={locale} />
          </div>
        </section>
        </>}
      </div>
    </main>
  )
}
