'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'
import { fetchActiveHikers, fetchSkyscraperRanking, rankingResult, SKYSCRAPER_THRESHOLD } from '../lib/rankings'
import { getSeasonYear } from '../lib/season'
import SeasonRefresh from '../components/SeasonRefresh'
import FullSportRanking, { type SportRankedProfile } from '../components/FullSportRanking'

export default function SkyscraperPage() {
  const t = useTranslations('skyscraper')
  const year = getSeasonYear()
  const [result, setResult] = useState<{ year: number; rows: SportRankedProfile[] | null } | null>(null)
  const current = result?.year === year ? result : null

  useEffect(() => {
    let cancelled = false
    const participants = fetchActiveHikers(undefined, { weekly: true, profileImages: true })
    void rankingResult('Skyscraper', fetchSkyscraperRanking(year, participants)).then(data => {
      if (!cancelled) setResult({ year, rows: data?.map(hiker => ({ ...hiker, value: hiker.totalElevation })) ?? null })
    })
    return () => { cancelled = true }
  }, [year])

  return (
    <>
      <SeasonRefresh />
      <FullSportRanking identity="skyscraper" unit="hm"
        description={`${t('intro')} ${SKYSCRAPER_THRESHOLD} hm ${t('seasonElevation', { year: String(year) })}.`}
        scope={t('elevationBadge')} rows={current?.rows ?? []} loading={current === null}
        failed={current?.rows === null} scoreDetail={t('elevationGain')}
      />
    </>
  )
}
