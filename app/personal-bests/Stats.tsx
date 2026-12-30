'use client'
import { useEffect, useState, useRef, type ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { recordNames } from './terms'
import { boards, profileMetrics, singleMetrics, seasonMetrics } from './metrics'
import { createPortal } from 'react-dom'
import {
  Award,
  Activity,
  Medal,
  Footprints,
  Mountain,
  CalendarDays,
  Gauge,
  Timer,
  Route,
  TrendingUp,
  Flag,
  Trophy,
  Crown,
  Layers,
  MapPin,
  Compass,
  Zap,
} from 'lucide-react'
import Link from '@/i18n/prototype/LocalizedLink'
import { supabase } from '../lib/supabase'
import WeeklyRankingMovement from '../components/WeeklyRankingMovement'
import { weeklyMovement, type WeeklyReference } from '../lib/weekly-ranking'
import { ProfileStatCard } from '../components/ProfilePresentation'
import FullSportRanking from '../components/FullSportRanking'
import styles from '../components/HomeRankingPreview.module.css'
import { useRouter } from 'next/navigation'
import { words, sectionNames } from './terms'
import { getSeasonYear, SEASON_RANKINGS_START } from '../lib/season'

type Best = {
  country?: string
  km?: number
  gain?: number
  sec?: number
  k: number
  v: number
  yr?: number
  day?: string
  id?: number
  pos?: number
  division?: string
}
type Stats = {
  season: number
  km: number
  gain: number
  n: number
  editions: number
  speed: number
  ev: number
  trail: number
  intensity: number
  duration: number
  partial_time: boolean
  partial_gain: boolean
  partial_events: boolean
}
type Data = {
  stats?: Stats[]
  best?: Best[]
  archive?: Best[]
  placements?: Best[]
  overall?: number
  national?: number
  hoty?: number
}
type Entry = {
  image: string | null
  country: string | null
  division: string | null
  h: number
  name: string
  v: number
  pos: number
  yr?: number
}
function useResults<T>(person: number, metric: number | null, refresh = 0) {
  const [result, set] = useState<{ key: string; value: T | null }>()
  const key = [person, metric, refresh].join('/')
  useEffect(() => {
    let alive = true
    void supabase.rpc('uhl_personal_bests', { person, metric }).then(({ data, error }) => {
      if (alive) set({ key, value: error ? null : data })
    })
    return () => {
      alive = false
    }
  }, [person, metric, key])
  return result?.key === key ? result.value : undefined
}
function useLabels() {
  const lang = useLocale(),
    t = useTranslations('ui')
  const [rank, season, km, up, n, events, speed, priv, time, single, national] = words(lang)
  const [template, most, fast, intensity] = recordNames(lang)
  const placement = (position: number) => template.replace('X', position.toLocaleString(lang))
  const fmt = new Intl.NumberFormat(lang, { maximumFractionDigits: 2 })
  const metrics = [
    km,
    up,
    n,
    events,
    'Ø ' + speed,
    'Ø ' + speed + ' · ' + t('event'),
    'Ø ' + speed + ' · ' + priv,
    'Ø hm/km',
    time,
  ]
  const names = [
    km,
    up,
    fast,
    intensity,
    km,
    up,
    n,
    most,
    'Silver',
    'Gold',
    'Platinum',
    'Skyscraper',
    national,
    'HOTY',
  ]
  const units = ['km', 'hm', 'km/h', 'hm/km', 'km', 'hm', '', '', '', '', '', '', '', '']
  function show(x: number | null | undefined, u: string) {
    if (x == null) return '—'
    if (u === 'h') {
      const s = Math.round(x)
      return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
        .map((y) => String(y).padStart(2, '0'))
        .join(':')
    }
    return fmt.format(x) + (u ? ' ' + u : '')
  }
  return { placement, lang, t, rank, season, national, metrics, names, units, show, single }
}

const icons = [Footprints, Mountain, Activity, CalendarDays, Gauge, Flag, Route, TrendingUp, Timer]
const records = [
  Footprints,
  Mountain,
  Gauge,
  TrendingUp,
  Route,
  Mountain,
  Activity,
  CalendarDays,
  Medal,
  Medal,
  Medal,
  Mountain,
  Flag,
  Crown,
]
const grid = 'grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6'
const minimum = (id: number) => (id === 3 ? '≥ 25 km' : id === 4 ? '≥ 10 km' : null)
const link = 'block px-2 py-2 text-sm font-medium text-amber-200 hover:underline'
export function RecordsBoard({ metric, focus }: { metric: number; focus: number }) {
  const { rank, lang, names, units, show } = useLabels()
  const [, single, season] = sectionNames(lang)
  const router = useRouter()
  const result = useResults<Entry[]>(0, metric)
  const annual = seasonMetrics.includes(metric)
  const options = annual ? seasonMetrics : singleMetrics
  const index = boards.indexOf(metric)
  const group = annual ? season : single
  const rows = (result ?? []).map((r) => ({
    id: r.h,
    rank: r.pos,
    value: r.v,
    display_name: r.name,
    division: r.division,
    profile_image: r.image,
    country: r.country,
  }))
  return (
    <FullSportRanking
      key={[metric, focus, !!result].join('/')}
      identity="all"
      title="Personal Bests"
      description={
        <>
          {rank} · {group} · {names[index]} {minimum(metric) && <small>{minimum(metric)}</small>}
        </>
      }
      rows={rows}
      showDivision
      loading={result === undefined}
      failed={result === null}
      personalBest={{ focus, format: (v) => show(v, units[index]) }}
      controls={
        <div className="min-w-0 flex-auto">
          <nav aria-label="Personal Bests" className={styles.fullSwitch}>
            {[single, season].map((label, i) => (
              <Link
                key={i}
                href={'/leaderboard/overall?pb=' + (i ? 7 : 1)}
                aria-current={annual === !!i ? 'page' : undefined}
              >
                {label}
              </Link>
            ))}
          </nav>
          <label className={styles.fullFilter}>
            <select
              aria-label={group}
              value={metric}
              onChange={(e) => router.push(location.pathname + '?pb=' + e.target.value)}
            >
              {options.map((id) => (
                <option value={id} key={id}>
                  {names[boards.indexOf(id)]}
                </option>
              ))}
            </select>
          </label>
        </div>
      }
    />
  )
}
export function ProfileStats({
  person,
  division,
  weekly,
  divRank,
  sky,
  refresh,
  children,
  selectYear,
}: {
  person: number
  division: string | null
  weekly?: WeeklyReference
  divRank?: number | null
  sky?: number | null
  refresh?: number
  children: ReactNode
  selectYear?: (n: number) => void
}) {
  const data = useResults<Data>(person, null, refresh)
  const { lang, t, placement, season, national, metrics, names, units, show, single } = useLabels()
  const [picked, pick] = useState<number>()
  const year = getSeasonYear()
  const [archive, singles, seasons, placesLabel] = sectionNames(lang)
  const [mount, setMount] = useState<HTMLElement | null>(null)
  useEffect(() => setMount(document.getElementById('personal-records')), [])
  const [source, setSource] = useState<Best>()
  const box = useRef<HTMLDetailsElement>(null)
  function change(y: number) {
    if (y < year) pick(y)
    selectYear?.(y)
  }
  if (data === undefined) return <p>…</p>
  if (!data) return <>{children}</>
  const years = Array.from(
    new Set([
      getSeasonYear(),
      ...(data.placements ?? []).map((r) => r.yr ?? 0).filter(Boolean),
      ...(data.stats ?? []).map((r) => r.season).filter(Boolean),
    ]),
  ).sort((a, b) => b - a)
  const history = years.filter((y) => y < year)
  const past = picked ?? history[0]
  const places = data.placements?.filter((r) => r.yr === past) ?? []
  function stats(y: number) {
    const r = data?.stats?.find((s) => s.season === y)
    const values = r ? [r.km, r.gain, r.n, r.editions, r.speed, r.ev, r.trail, r.intensity, r.duration] : []
    const partial = [
      false,
      r?.partial_gain,
      false,
      r?.partial_events,
      false,
      false,
      false,
      false,
      r?.partial_time,
    ]
    return (
      <div
        className={
          y !== year && y !== 0
            ? 'grid grid-cols-2 gap-2 lg:grid-cols-3'
            : 'grid grid-cols-1 gap-2 lg:grid-cols-3'
        }
      >
        {metrics.map((label, i) => (
          <ProfileStatCard
            key={i}
            division={division}
            label={label}
            value={
              (partial[i] && values[i] != null ? '≥ ' : '') +
              show(
                i === 3 && r?.partial_events && !values[i] ? null : values[i],
                ['km', 'hm', '', '', 'km/h', 'km/h', 'km/h', 'hm/km', 'h'][i],
              )
            }
            icon={icons[i]}
            prominent={i < 2}
          />
        ))}
      </div>
    )
  }
  const rows = [...(data.best ?? []), ...(data.archive ?? [])]
  const groups = [
    { title: singles, ids: singleMetrics },
    { title: seasons, ids: [...seasonMetrics, 9, 10] },
    { title: placesLabel, ids: profileMetrics.slice(8) },
  ]
    .map(({ title, ids }) => ({
      title,
      entries: ids.flatMap((id) => {
        const r = rows.find((row) => row.k === id)
        if (!r || !Number.isFinite(r.v) || r.v <= 0) return []
        if (id >= 11 && (!r.yr || r.yr >= year || !Number.isInteger(r.v) || (id === 15 && !r.country)))
          return []
        return [{ i: profileMetrics.indexOf(id), r }]
      }),
    }))
    .filter((g) => g.entries.length > 0)
  return (
    <div className="mt-5 space-y-3">
      <div className={grid}>
        {[
          t('division'),
          t('rankingPosition') + ' · ' + t('division'),
          t('allTimeRank'),
          'Skyscraper',
          national,
          'HOTY',
        ].map((label, i) => {
          const v = [division?.toUpperCase(), divRank, data.overall, sky, data.national, data.hoty][i]
          const board = i === 1 ? 'division' : i === 2 ? 'all' : i === 3 ? 'skyscraper' : undefined
          const trend = weekly && board && typeof v === 'number'
            ? weeklyMovement(weekly, board, v, board === 'division' && year < SEASON_RANKINGS_START ? undefined : year)
            : undefined
          const value = v ? (i ? '#' : '') + v : '—'
          return (
            <ProfileStatCard
              key={i}
              label={label}
              icon={[Layers, Medal, Trophy, Mountain, MapPin, Crown][i]}
              division={division}
              value={trend?.places ? (
                <span className="inline-flex max-w-full flex-wrap items-center gap-x-1.5 gap-y-0.5">
                  <span>{value}</span>
                  <WeeklyRankingMovement movement={trend} />
                </span>
              ) : value}
            />
          )
        })}
      </div>

      <div className="grid grid-cols-2 gap-2 lg:gap-5" id="profile-season">
        <section>
          <h3 className="mb-2 font-semibold">
            {season} {year}
          </h3>
          {stats(year)}
        </section>
        <section>
          <h3 className="mb-2 font-semibold">All Time</h3>
          {stats(0)}
        </section>
      </div>
      {history.length > 0 && (
        <details ref={box} id="profile-history" className="border-t border-white/10">
          <summary className="py-3 cursor-pointer text-stone-300">{archive}</summary>
          <div className="flex flex-wrap gap-3 items-center mb-3">
            <select
              className="bg-stone-900 border border-white/20 rounded-lg p-2"
              aria-label={season}
              value={past}
              onChange={(e) => change(Number(e.target.value))}
            >
              {history.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            {places.map((p) => (
              <span key={p.k}>
                {names[profileMetrics.indexOf(p.k)]} {p.country} · #{p.v}
              </span>
            ))}
          </div>
          <div className="mt-2">{stats(past)}</div>
        </details>
      )}
      {groups.length > 0 &&
        mount &&
        createPortal(
          <section className="mt-6 border-t border-amber-300/20 pt-4 text-white">
            <h2 className="flex gap-2 items-center text-xl font-bold text-amber-200">
              <Award size={22} />
              Personal Bests
            </h2>
            {groups.map(({ title, entries }) => (
              <section key={title}>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                  {entries.map(({ i, r }) => {
                    const card = (
                      <>
                        <ProfileStatCard
                          label={names[i]}
                          icon={records[i]}
                          division={division}
                          value={(i >= 8 ? '#' : '') + show(r.v, units[i])}
                        />
                        {minimum(r.k) && <small className="block text-xs">{minimum(r.k)}</small>}
                      </>
                    )
                    return (
                      <div
                        key={i}
                        className="min-w-0 grow basis-[calc(50%-0.25rem)] lg:basis-[calc(25%-0.375rem)] rounded-2xl bg-amber-300/[0.04] ring-1 ring-amber-200/15 [&_small]:px-2 [&_small]:text-stone-300 [&>[data-account-stat]]:border-0 [&_svg]:text-amber-200/70"
                      >
                        {r?.yr ? (
                          <a
                            className="block hover:text-amber-200"
                            href={
                              r.id
                                ? '#activity-' + r.id
                                : r.yr < year
                                  ? '#profile-history'
                                  : '#profile-season'
                            }
                            onClick={(e) => {
                              if (r.yr && r.yr >= 2026) change(r.yr)
                              else if (r.id) selectYear?.(0)
                              if (!r.id && r.yr && r.yr < year && box.current) box.current.open = true
                              if (r.id) {
                                e.preventDefault()
                                requestAnimationFrame(() => {
                                  const el = document.getElementById('activity-' + r.id)
                                  if (el) el.scrollIntoView({ block: 'center' })
                                  else setSource(r)
                                })
                              }
                            }}
                          >
                            {card}
                            <small>
                              {r.day ? new Date(r.day + 'T12:00:00').toLocaleDateString(lang) : r.yr}{' '}
                              {r.country}
                            </small>
                          </a>
                        ) : (
                          card
                        )}
                        {source?.id && source.k === r?.k && (
                          <small className="block">
                            {single} #{source.id} · {show(source.km, 'km')} · {show(source.gain, 'hm')} ·{' '}
                            {show(source.sec, 'h')}
                          </small>
                        )}
                        {boards.includes(r.k) && r.pos && r.pos > 0 ? (
                          <Link
                            className={link}
                            href={'/leaderboard/overall?pb=' + r.k + '&hiker=' + person}
                          >
                            {placement(r.pos)} ›
                          </Link>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              </section>
            ))}
          </section>,
          mount,
        )}
    </div>
  )
}
