'use client'

import { useEffect, useMemo, useState } from 'react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { fetchDistanceRanking, LEAGUE_DIVISIONS, rankingResult } from '../lib/rankings'
import { getSeasonYear, SEASON_RANKINGS_START } from '../lib/season'
import SeasonRefresh from './SeasonRefresh'
import FullSportRanking, { CountryRankingScope, RankingCountrySelect, rankingCountryCode, type SportRankedProfile } from './FullSportRanking'
import { identities } from './ChampionshipRanking'
import styles from './HomeRankingPreview.module.css'

type Division = typeof LEAGUE_DIVISIONS[number]
const descriptions = { platinum: 'platinumDescription', gold: 'goldDescription', silver: 'silverDescription' } as const

export default function DivisionSportRanking({ division }: { division: Division }) {
  const t = useTranslations('ui')
  const year = getSeasonYear()
  const useSeason = year >= SEASON_RANKINGS_START
  const key = useSeason ? year : 0
  const [result, setResult] = useState<{ key: number; rows: SportRankedProfile[] | null } | null>(null)
  const [country, setCountry] = useState('')
  const current = result?.key === key ? result : null
  const rows = useMemo(() => current?.rows ?? [], [current])
  const filtered = useMemo(() => country
    ? rows.filter(row => rankingCountryCode(row.country) === country).map((row, index) => ({
      ...row, rank: index + 1, movement: undefined,
    }))
    : rows, [country, rows])

  useEffect(() => {
    let cancelled = false
    void rankingResult(division, fetchDistanceRanking(useSeason ? year : undefined, division, { weekly: true, profileImages: true }))
      .then(data => {
        if (!cancelled) setResult({ key, rows: data?.map(hiker => ({ ...hiker, value: hiker.total_km })) ?? null })
      })
    return () => { cancelled = true }
  }, [division, key, useSeason, year])

  return (
    <>
      <SeasonRefresh />
      <FullSportRanking key={`${key}:${country}`} identity={division} description={t(descriptions[division])}
        rows={filtered} loading={current === null} failed={current?.rows === null}
        scope={<>{useSeason && <span>{t('seasonRanking', { year })} </span>}<CountryRankingScope code={country} /></>}
        scoreDetail={division}
        controls={<RankingCountrySelect rows={rows} value={country} onChange={setCountry} />}
        extraNavigation={
          <nav className={styles.fullSwitch} aria-label={t('divisions')}>
            {LEAGUE_DIVISIONS.map(item => (
              <Link key={item} href={identities[item].href} aria-current={item === division ? 'page' : undefined}>
                {identities[item].name}
              </Link>
            ))}
          </nav>
        }
      />
    </>
  )
}
