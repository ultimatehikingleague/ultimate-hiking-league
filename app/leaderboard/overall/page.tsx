'use client'
import { boards } from '../../personal-bests/metrics'

import { useTranslations } from 'next-intl'
import { RecordsBoard } from '../../personal-bests/Stats'
import { Suspense, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import Link from '@/i18n/prototype/LocalizedLink'
import { fetchDistanceRanking, rankingResult } from '../../lib/rankings'
import { getSeasonYear, SEASON_RANKINGS_START } from '../../lib/season'
import SeasonRefresh from '../../components/SeasonRefresh'
import FullSportRanking, { type SportRankedProfile } from '../../components/FullSportRanking'
import styles from '../../components/HomeRankingPreview.module.css'

function OverallLeaderboard() {
  const seasonRequested = useSearchParams().get('season') === 'current'
  const t = useTranslations('ui')
  const year = getSeasonYear()
  const seasonAvailable = year >= SEASON_RANKINGS_START
  const useSeason = seasonAvailable && seasonRequested
  const key = useSeason ? year : 0
  const [result, setResult] = useState<{ key: number; rows: SportRankedProfile[] | null } | null>(null)
  const current = result?.key === key ? result : null

  useEffect(() => {
    let cancelled = false
    void rankingResult('Overall', fetchDistanceRanking(useSeason ? year : undefined, undefined, { weekly: !useSeason, profileImages: true }))
      .then(data => {
        if (!cancelled) setResult({ key, rows: data?.map(hiker => ({ ...hiker, value: hiker.total_km })) ?? null })
      })
    return () => { cancelled = true }
  }, [key, useSeason, year])

  return (
    <>
      <SeasonRefresh />
      <FullSportRanking key={key} identity="all" title={useSeason ? t('seasonRanking', { year }) : undefined}
        description={t(useSeason ? 'seasonRankingDescription' : 'overallDescription')}
        rows={current?.rows ?? []} loading={current === null} failed={current?.rows === null}
        showDivision scoreDetail={t('totalPerformance')}
        extraNavigation={(
          <nav className={styles.fullSwitch} aria-label={t('rankings')}>
            <Link href="/leaderboard/overall" aria-current={!useSeason ? 'page' : undefined}>{t('allTimeRanking')}</Link>
            {seasonAvailable && <Link href="/leaderboard/overall?season=current" aria-current={useSeason ? 'page' : undefined}>{t('seasonRanking', { year })}</Link>}
            <Link href="/leaderboard/overall?pb=1">Personal Bests</Link>
          </nav>
        )}
      />
    </>
  )
}

function RankingSelection(){
  const query=useSearchParams()
  const metric=Number(query.get('pb'))
  return boards.includes(metric) ? <RecordsBoard metric={metric} focus={Number(query.get('hiker'))}/> : <OverallLeaderboard/>
}

export default function OverallLeaderboardPage() {
  return <Suspense><RankingSelection /></Suspense>
}
