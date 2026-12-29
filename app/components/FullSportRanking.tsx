'use client'

import type { ReactNode } from 'react'
import { useMemo, useState, useEffect, useRef } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import { formatRankingDistance } from '@/i18n/display'
import { formatElevationMeters } from '../lib/activity/display'
import { countryToFlag } from '../lib/event-country'
import { LiveBrandPlacement } from './PartnerPlacements'
import BrandHeader from './BrandHeader'
import { WeeklyRankingPeriod } from './WeeklyRankingMovement'
import { identities, RankingHeader, RankingLeader, RankingRow, type RankedProfile, type RankingIdentity } from './ChampionshipRanking'
import styles from './HomeRankingPreview.module.css'

export type SportRankedProfile = RankedProfile & { id: number; rank: number; division?: string | null }

const PAGE_SIZE = 50

export function rankingCountryCode(country: string | null) {
  const code = country?.trim().toUpperCase() ?? ''
  return /^[A-Z]{2}$/.test(code) ? code : ''
}

export function countryOptions(rows: { country: string | null }[], locale: string) {
  const names = new Intl.DisplayNames([locale], { type: 'region' })
  return [...new Set(rows.map(row => rankingCountryCode(row.country)).filter(Boolean))]
    .map(code => ({ code, label: names.of(code) ?? code }))
    .sort((a, b) => a.label.localeCompare(b.label, locale))
}

function pageNumbers(current: number, total: number) {
  if (total <= 7) return Array.from({ length: total }, (_, index) => index + 1)
  const begin = Math.max(2, current - 1)
  const end = Math.min(total - 1, current + 1)
  return [1, ...(begin > 2 ? [-1] : []),
    ...Array.from({ length: end - begin + 1 }, (_, index) => begin + index),
    ...(end < total - 1 ? [-1] : []), total]
}

export function RankingCountrySelect({ rows, value, onChange, required = false }: {
  rows: { country: string | null }[]
  value: string
  onChange: (value: string) => void
  required?: boolean
}) {
  const t = useTranslations('ui')
  const locale = useLocale()
  const options = useMemo(() => countryOptions(rows, locale), [rows, locale])
  return (
    <label className={styles.fullFilter}>
      <span>{t('chooseCountries')}</span>
      <select value={value} onChange={event => onChange(event.target.value)} disabled={!options.length}>
        {!required && <option value="">{t('allCountries')}</option>}
        {options.map(option => <option value={option.code} key={option.code}>{option.label}</option>)}
      </select>
    </label>
  )
}

export default function FullSportRanking({
  identity,
  title,
  description,
  rows,
  loading,
  failed,
  scope,
  controls,
  extraNavigation,
  unit = 'km',
  countryNames = false,
  showDivision = false,
  scoreDetail, personalBest,
}: {
  identity: RankingIdentity
  title?: string
  description: ReactNode
  rows: SportRankedProfile[]
  loading: boolean
  failed?: boolean
  scope?: ReactNode
  controls?: ReactNode
  extraNavigation?: ReactNode
  unit?: 'km' | 'hm'
  countryNames?: boolean
  showDivision?: boolean
  scoreDetail?: string
  personalBest?: { focus:number; format:(v:number)=>string }
}) {
  const t = useTranslations('ui')
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const selected=personalBest?.focus
  const index=selected?rows.findIndex(r=>r.id===selected):-1
  const [currentPage, setCurrentPage] = useState(()=>index<0?1:1+Math.floor(index/PAGE_SIZE))
  const container=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(index<0||query||currentPage!==1+Math.floor(index/PAGE_SIZE))return
    const el=container.current?.querySelectorAll<HTMLElement>('[data-rank-row]')[index%PAGE_SIZE]
    if(!el)return
    el.dataset.personalFocus='true'
    el.scrollIntoView({block:'center'})
    return ()=>{delete el.dataset.personalFocus}
  },[index,selected,currentPage,query])
  const names = useMemo(() => new Intl.DisplayNames([locale], { type: 'region' }), [locale])
  const normalized = query.trim().toLowerCase()
  const filtered = useMemo(() => normalized
    ? rows.filter(row => row.display_name?.toLowerCase().includes(normalized))
    : rows, [rows, normalized])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const page = Math.min(currentPage, totalPages)
  const visible = normalized ? filtered : filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
  const leader = page === 1 && (!personalBest || visible[0]?.rank===1) ? visible[0] : undefined
  const rest = leader ? visible.slice(1) : visible
  const titleText = title ?? identities[identity].name
  const number = (value: number) => personalBest ? personalBest.format(value) : unit === 'hm' ? formatElevationMeters(value, true, locale) : formatRankingDistance(value, locale)
  const start = normalized ? undefined : rows[0]?.movement?.start
  const detail = (row: SportRankedProfile) => {
    const code = rankingCountryCode(row.country)
    const country = code ? (countryNames ? names.of(code) : code) : null
    return (country || (showDivision && row.division)) ? (
      <>{country && <span>{country}</span>}{showDivision && row.division && <span className={styles.divisionTag}>{row.division}</span>}</>
    ) : null
  }
  const participant = (row: SportRankedProfile) => normalized ? { ...row, movement: undefined } : row
  const row = (entry: SportRankedProfile) => <RankingRow key={entry.id} hiker={participant(entry)}
    rank={entry.rank} score={number(entry.value)} unit={personalBest?undefined:unit} detail={detail(entry)} scoreDetail={scoreDetail} />

  return (
    <main className={styles.fullCanvas} data-full-sport-ranking={identity}>
      <div className={styles.fullPage}>
        <div className={styles.fullNav}>
          <div className={styles.fullBrand}><BrandHeader /></div>
          {extraNavigation}
        </div>
        <LiveBrandPlacement surface="rankings" />
        <section ref={container} data-record-board={personalBest?true:undefined} className={`${styles.ranking} ${styles.spotlight} ${styles.fullRanking} ${identities[identity].style}`}>
          <RankingHeader title={titleText} fixed={!title} as="h1">
            <p className={styles.fullDescription}>{description}</p>
          </RankingHeader>
          <div className={styles.fullToolbar}>
            <div className={styles.fullInputs}>
              {controls}
              <label className={styles.fullFilter}>
                <span>{t('searchHikers')}</span>
                <input type="search" value={query} placeholder={t('namePlaceholder')} onChange={event => {
                  setQuery(event.target.value)
                  setCurrentPage(1)
                }} />
              </label>
            </div>
            <div className={styles.fullContext}>
              {scope && <strong>{scope}</strong>}
              {!loading && !failed && <span>{normalized ? t('found', { count: filtered.length })
                : `${t('numberOfHikers', { count: rows.length })} · ${t('pageOf', { current: page, count: totalPages })}`}</span>}
              <WeeklyRankingPeriod start={start} />
            </div>
          </div>
          {loading || failed || !visible.length ? (
            <p className={styles.fullEmpty} role="status">{t(loading ? 'loadingRankings' : failed ? 'rankingUnavailable' : normalized ? 'noHikers' : 'rankingEmpty')}</p>
          ) : (
            <>
              {leader && (
                <div className={styles.rankingBody}>
                  <RankingLeader hiker={participant(leader)} rank={leader.rank}
                    score={number(leader.value)} unit={personalBest?undefined:unit} compact={false} detail={detail(leader)} />
                  {rest.length > 0 && <ol className={styles.rows} start={rest[0].rank}>{rest.slice(0, 9).map(row)}</ol>}
                </div>
              )}
              {rest.length > (leader ? 9 : 0) && (
                <ol className={`${styles.rows} ${styles.fullRows}`} start={rest[leader ? 9 : 0].rank}>
                  {rest.slice(leader ? 9 : 0).map(row)}
                </ol>
              )}
            </>
          )}
          {!loading && !normalized && totalPages > 1 && (
            <nav aria-label={t('paginationHint')} className={styles.fullPagination}>
              <button type="button" disabled={page === 1} onClick={() => setCurrentPage(page - 1)}>{t('back')}</button>
              {pageNumbers(page, totalPages).map((number, index) => number < 0
                ? <span key={index} aria-hidden="true">…</span>
                : <button type="button" key={index} aria-current={page === number ? 'page' : undefined}
                    onClick={() => setCurrentPage(number)}>{number}</button>)}
              <button type="button" disabled={page === totalPages} onClick={() => setCurrentPage(page + 1)}>{t('next')}</button>
            </nav>
          )}
        </section>
      </div>
    </main>
  )
}

export function CountryRankingScope({ code }: { code: string }) {
  const locale = useLocale()
  return code ? <>{countryToFlag(code)} {new Intl.DisplayNames([locale], { type: 'region' }).of(code)}</> : null
}
