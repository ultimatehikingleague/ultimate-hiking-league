'use client'

import type { ReactNode } from 'react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { useOwnRankingProfile } from '../lib/own-ranking-profile'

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
  const t = useTranslations('rankNav')
  const own = rank != null && id != null && ownId === id
  const attrs = {
    className, 'data-rank-row': rank, 'data-rank-value': value,
    'data-division-leader': compact || undefined, 'data-own-ranking': own || undefined,
  }
  const content = <>{children}{own && <span className="sr-only">{t('ownPlacement')}</span>}</>
  return linked && id !== null
    ? <Link href={`/${id}`} {...attrs}>{content}</Link>
    : <div {...attrs}>{content}</div>
}
