import type { ReactNode } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import WeeklyRankingMovement from './WeeklyRankingMovement'
import type { WeeklyMovement } from '../lib/weekly-ranking'
import { countryToFlag } from '../lib/event-country'
import styles from './HomeRankingPreview.module.css'

export type RankedProfile = {
  id: number | null
  display_name: string | null
  country: string | null
  profile_image?: string | null
  value: number
  movement?: WeeklyMovement
}

export const identities = {
  all: { name: 'All Time Ranking', href: '/leaderboard/overall', style: styles.all },
  platinum: { name: 'Platinum Division', href: '/division/platinum', style: styles.platinum },
  gold: { name: 'Gold Division', href: '/division/gold', style: styles.gold },
  silver: { name: 'Silver Division', href: '/division/silver', style: styles.silver },
  country: { name: '', href: '/leaderboard/country', style: styles.all },
  skyscraper: { name: 'Skyscraper Ranking', href: '/skyscraper', style: styles.skyscraper },
} as const

export type RankingIdentity = keyof typeof identities

function Avatar({ hiker }: { hiker: RankedProfile }) {
  return (
    <span className={styles.avatar} aria-hidden="true">
      <span className={styles.fallback}>🥾</span>
      {hiker.profile_image?.startsWith('https://') && (
        // Public profile image as stored by the application, like the public profile.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={hiker.profile_image} alt="" width={96} height={96} loading="lazy"
          decoding="async" referrerPolicy="no-referrer" />
      )}
    </span>
  )
}

function ProfileTarget({ hiker, linked = true, className, rank, compact, children }: {
  hiker: RankedProfile
  linked?: boolean
  className: string
  rank?: number
  compact?: boolean
  children: ReactNode
}) {
  const attrs = { className, 'data-rank-row': rank, 'data-rank-value': hiker.value, 'data-division-leader': compact || undefined }
  return linked && hiker.id !== null
    ? <Link href={`/${hiker.id}`} {...attrs}>{children}</Link>
    : <div {...attrs}>{children}</div>
}

export function RankingLeader({
  hiker,
  score,
  unit,
  compact,
  rank = 1,
  detail,
  scoreDetail,
}: {
  hiker: RankedProfile
  score: ReactNode
  unit?: 'km' | 'hm'
  compact: boolean
  rank?: number
  detail?: ReactNode
  scoreDetail?: ReactNode
}) {
  return (
    <ProfileTarget hiker={hiker} className={`${styles.leader}${compact ? ` ${styles.compactLeader}` : ''}`} rank={rank} compact={compact}>
      <span className={styles.watermark} aria-hidden="true">{String(rank).padStart(2, '0')}</span>
      <span className="sr-only">{rank}</span>
      <Avatar hiker={hiker} />
      <span className={styles.leaderName}>{countryToFlag(hiker.country)} {hiker.display_name}{detail && <span className={styles.leaderDetail}>{detail}</span>}</span>
      <span className={styles.leaderScore}>
        <span data-score-number>{score}</span>{unit && <>{' '}<small>{unit}</small></>}
      </span>
      {scoreDetail && <span className={styles.scoreDetail}>{scoreDetail}</span>}
      {(compact || hiker.movement) && (
        <span className={compact ? styles.compactMovement : 'mt-2'}>
          <WeeklyRankingMovement movement={hiker.movement} />
        </span>
      )}
    </ProfileTarget>
  )
}


export function RankingHeader({ title, fixed, as: Heading = 'h3', children }: {
  title: string
  fixed?: boolean
  as?: 'h1' | 'h2' | 'h3'
  children?: ReactNode
}) {
  return (
    <header className={styles.rankingHead} data-ranking-head>
      <div className={styles.emblem} aria-hidden="true" />
      <Heading lang={fixed ? "en" : undefined} translate={fixed ? "no" : undefined}>{title}</Heading>
      {children}
    </header>
  )
}

export function RankingRow({ hiker, rank, score, unit, detail, scoreDetail, linked }: {
  hiker: RankedProfile
  rank?: number
  linked?: boolean
  score: ReactNode
  unit?: 'km' | 'hm'
  detail?: ReactNode
  scoreDetail?: ReactNode
}) {
  return (
    <li>
      <ProfileTarget hiker={hiker} linked={linked} className={styles.row} rank={rank}>
        <span className={styles.position}>{rank != null ? String(rank).padStart(2, '0') : ''}</span>
        <Avatar hiker={hiker} />
        <span className={styles.name}>
          <span className={styles.flag}>{countryToFlag(hiker.country)}</span>
          <span>{hiker.display_name}</span>
          {detail && <span className={styles.rowDetail}>{detail}</span>}
        </span>
        <span className={styles.score}>
          <span data-score-number>{score}</span>{unit && <>{' '}<small>{unit}</small></>}
          {scoreDetail && <span className={styles.scoreDetail}>{scoreDetail}</span>}
          {hiker.movement && <span className="mt-1 block"><WeeklyRankingMovement movement={hiker.movement} /></span>}
        </span>
      </ProfileTarget>
    </li>
  )
}
