import {Suspense, type ReactNode} from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { formatRankingDistance } from '@/i18n/display'
import { ArrowUpRight } from 'lucide-react'
import { identities, RankingHeader, RankingLeader, RankingRow, type RankedProfile, type RankingIdentity } from './ChampionshipRanking'
import { WeeklyRankingPeriod } from './WeeklyRankingMovement'
import styles from './HomeRankingPreview.module.css'

import { getSeasonYear } from '../lib/season'
import { firstYear, formatter, standings } from '../leaderboard/hoty/data'
import {labels} from '../leaderboard/hoty/labels'
import {guide} from '../leaderboard/hoty/guide'
import hotyStyles from '../leaderboard/hoty/hoty.module.css'
import Unit from '../leaderboard/hoty/Unit'
import Banner from '../leaderboard/hoty/Banner'
import Empty from '../leaderboard/hoty/Empty'

const fullRankingLabels = {
  de: 'Vollständiges Ranking', en: 'Full ranking', fr: 'Classement complet',
  nl: 'Volledig klassement', it: 'Classifica completa', es: 'Clasificación completa',
  pl: 'Pełny ranking', cs: 'Úplný žebříček',
} as const

export type HomePreview = 'dashboard' | 'championship'

function Ranking({
  identity,
  hikers,
  spotlight = false,
  compactLeader = false,
  title,
  link,
}: {
  identity: RankingIdentity
  hikers: RankedProfile[] | null
  spotlight?: boolean
  compactLeader?: boolean
  title?: string
  link?: string
}) {
  const t = useTranslations('ui')
  const locale = useLocale()
  const fullRanking = fullRankingLabels[locale as keyof typeof fullRankingLabels] ?? fullRankingLabels.en
  const { name, href, style } = identities[identity]
  const heading = title ?? name
  const paired = identity === "all" && !title
  const altitude = identity === 'skyscraper'
  const unit = altitude ? 'hm' : 'km'
  const podium = hikers?.slice(0, 10)
  const leader = spotlight || compactLeader ? podium?.[0] : undefined
  const score = (value: number) => altitude ? value.toLocaleString(locale) : formatRankingDistance(value, locale)
  return (
    <section className={`${styles.ranking} ${style} ${spotlight ? styles.spotlight : ''}`}
      aria-label={heading} data-home-ranking={title ? undefined : identity}>
      <RankingHeader variant="home" title={heading} fixed={!title}>
        {!paired && <Link href={link ?? href} className={styles.more} aria-label={`${fullRanking} · ${heading}`}>
          <span>{fullRanking}</span><ArrowUpRight size={14} aria-hidden="true" />
        </Link>}
      </RankingHeader>
      {paired && <nav><Link href={link ?? href} className={hotyStyles.secondary} aria-label={fullRanking+" · "+heading}>{fullRanking}</Link></nav>}
      {podium?.length ? (
        <div className={styles.rankingBody}>
          {leader && <RankingLeader hiker={leader} score={score(leader.value)} unit={unit} compact={compactLeader} />}
          <ol className={styles.rows} start={leader ? 2 : 1}>
            {podium.slice(leader ? 1 : 0).map((hiker, index) => (
              <RankingRow key={hiker.id} hiker={hiker} rank={index + (leader ? 2 : 1)}
                score={score(hiker.value)} unit={unit} />
            ))}
          </ol>
        </div>
      ) : <p className="px-4 py-8 text-sm text-stone-400">{t(hikers ? 'rankingEmpty' : 'rankingUnavailable')}</p>}
    </section>
  )
}

async function HotyTop({locale,year,current}:{locale:string;year:number;current:number}){
 const rows=await standings(year)
 const fmt=formatter(locale)
 const t=labels(locale)
 if(!rows)return <p className="p-5">{t.error}</p>
 if(!rows.length)return <Empty compact locale={locale} year={year} current={current}/>
 const [leader,...others]=rows.slice(0,10).map(a=>({
   id:a.id,display_name:a.name??'Hiker '+a.id,country:a.country,rank:a.rank,value:a.points
 }))
 return <div className={styles.rankingBody}>
   <RankingLeader hiker={leader} compact rank={leader.rank} score={<>{fmt(leader.value)}<Unit locale={locale}/></>} />
   <ol className={styles.rows} start={2}>
     {others.map(h=><RankingRow key={h.id} hiker={h} rank={h.rank} score={<>{fmt(h.value)}<Unit locale={locale}/></>} />)}
   </ol>
 </div>
}

function TopPair({all}:{all:RankedProfile[]|null}){
 const locale=useLocale(),current=getSeasonYear(),year=Math.max(firstYear,current)
 return <div className={styles.topPair} data-top-pair>
   <section data-home-ranking="hoty" className={styles.ranking+' '+styles.gold} aria-label="Hiker of the Year">
     <Banner compact year={year}/>
     <nav>
       <Link className={hotyStyles.primary} href="/leaderboard/hoty">{fullRankingLabels[locale as keyof typeof fullRankingLabels]??fullRankingLabels.en}</Link>
       <Link className={hotyStyles.secondary} href="/leaderboard/hoty/info">{guide(locale).how}</Link>
     </nav>
     <Suspense fallback={null}><HotyTop locale={locale} current={current} year={year}/></Suspense>
   </section>
   <Ranking identity="all" hikers={all} compactLeader/>
 </div>
}

export default function HomeRankingPreview({
  variant,
  rankings,
  events,
  seasonal,
  compactDivisionLeaders = false,
}: {
  variant: HomePreview
  rankings: Record<Exclude<RankingIdentity, 'country'>, RankedProfile[] | null>
  events: ReactNode
  compactDivisionLeaders?: boolean
  seasonal?: { year: number; hikers: RankedProfile[] | null }
}) {
  const t = useTranslations('ui')
  const divisions = (['platinum', 'gold', 'silver'] as const).map(identity => (
    <Ranking key={identity} identity={identity} hikers={rankings[identity]} compactLeader={compactDivisionLeaders} />
  ))

  const seasonalRanking = seasonal && (
    <Ranking identity="all" title={t('topSeason', { year: seasonal.year })}
      link="/leaderboard/overall?season=current" hikers={seasonal.hikers} />
  )

  return (
    <div className={`${styles.preview} ${variant === 'championship' ? styles.championship : styles.dashboard}`}
      data-home-preview={variant}>
      <div className={styles.sectionHeading}>
        <h2>{t('topRankings')}</h2>
        <WeeklyRankingPeriod start={Object.values(rankings).find(rows => rows?.[0]?.movement)?.[0]?.movement?.start} />
      </div>
      {variant === 'dashboard' ? (
        <>
          <TopPair all={rankings.all}/>
          <div className={styles.divisionGrid}>
            {divisions}
          </div>
          {seasonalRanking}
          <div className={styles.dashboardLower}>
            <Ranking identity="skyscraper" hikers={rankings.skyscraper} />
            {events}
          </div>
        </>
      ) : (
        <>
          <TopPair all={rankings.all}/>
          <div className={styles.divisionHeading}><h2>{t('divisions')}</h2></div>
          <div className={styles.divisionGrid}>{divisions}</div>
          {seasonalRanking}
          <Ranking identity="skyscraper" hikers={rankings.skyscraper} spotlight />
          {events}
        </>
      )}
    </div>
  )
}
