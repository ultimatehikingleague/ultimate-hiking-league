'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../../lib/supabase'
import FullSportRanking, { CountryRankingScope, RankingCountrySelect, countryOptions, rankingCountryCode, type SportRankedProfile } from '../../components/FullSportRanking'

type HikerRow = {
  id: number
  display_name: string | null
  country: string | null
  division: string | null
  total_km: number | null
  profile_status: string | null
  profile_image: string | null
}
type NationalParticipant = Omit<SportRankedProfile, 'rank'>

async function fetchNationalParticipants() {
  const rows: NationalParticipant[] = []
  const pageSize = 1000
  for (let from = 0; ; from += pageSize) {
    const { data, error } = await supabase.from('hikers')
      .select('id, display_name, country, division, total_km, profile_status, profile_image')
      .order('id').range(from, from + pageSize - 1).returns<HikerRow[]>()
    if (error) throw error
    if (!data?.length) return rows
    for (const hiker of data) {
      const country = rankingCountryCode(hiker.country)
      if (country && typeof hiker.total_km === 'number' && hiker.total_km > 0) rows.push({
        id: hiker.id,
        display_name: hiker.display_name,
        country,
        division: hiker.division,
        value: hiker.total_km,
        profile_image: hiker.profile_status === 'active' ? hiker.profile_image : null,
      })
    }
    if (data.length < pageSize) return rows
  }
}

export default function CountryLeaderboardPage() {
  const t = useTranslations('ui')
  const [participants, setParticipants] = useState<NationalParticipant[] | null>(null)
  const [selected, setSelected] = useState('')
  const [failed, setFailed] = useState(false)
  const all = useMemo(() => participants ?? [], [participants])
  const defaultCountry = useMemo(() => countryOptions(all, 'de')[0]?.code ?? '', [all])
  const country = selected || defaultCountry
  const rows = useMemo(() => all.filter(hiker => hiker.country === country)
    .sort((a, b) => b.value - a.value)
    .map((hiker, index) => ({ ...hiker, rank: index + 1 })), [all, country])

  useEffect(() => {
    let cancelled = false
    void fetchNationalParticipants().then(rows => {
      if (!cancelled) setParticipants(rows)
    }).catch(error => {
      console.error('Country ranking load error:', error)
      if (!cancelled) {
        setFailed(true)
        setParticipants([])
      }
    })
    return () => { cancelled = true }
  }, [])

  return (
    <FullSportRanking key={country} identity="country" title={t('countryRanking')}
      description={t('countryDetails')} scope={<CountryRankingScope code={country} />}
      rows={rows} loading={participants === null} failed={failed} countryNames showDivision scoreDetail={t('totalPerformance')}
      controls={<RankingCountrySelect rows={all} value={country} onChange={setSelected} required />}
    />
  )
}
