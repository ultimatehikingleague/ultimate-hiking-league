import { setRequestLocale } from 'next-intl/server'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/archive/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('nl', '/leaderboard/archive')
export default function LocalizedPage() {
  setRequestLocale('nl')
  return <Page />
}
