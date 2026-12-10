'use client'

import type { ReactNode } from 'react'
import { useLocale } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { useOwnRankingProfile } from '../lib/own-ranking-profile'
import styles from './HomeRankingPreview.module.css'

const ownPlacement = {
  de: 'Deine Platzierung', en: 'Your position', fr: 'Votre classement',
  nl: 'Jouw positie', it: 'La tua posizione', es: 'Tu posición',
  pl: 'Twoja pozycja', cs: 'Tvé umístění',
} as const

export default function RankingProfileTarget({ id, value, linked = true, className, rank, compact, children }: {
  id: number | null
  value: number
  linked?: boolean
  className: string
  rank?: number
  compact?: boolean
  children: ReactNode
}) {
  const ownId = useOwnRankingProfile()
  const locale = useLocale()
  const own = rank != null && id != null && ownId === id
  const attrs = {
    className, 'data-rank-row': rank, 'data-rank-value': value,
    'data-division-leader': compact || undefined, 'data-own-ranking': own || undefined,
  }
  const content = <>{children}{own && <span className={styles.ownPlacement}>{ownPlacement[locale as keyof typeof ownPlacement] ?? ownPlacement.en}</span>}</>
  return linked && id !== null
    ? <Link href={`/${id}`} {...attrs}>{content}</Link>
    : <div {...attrs}>{content}</div>
}
