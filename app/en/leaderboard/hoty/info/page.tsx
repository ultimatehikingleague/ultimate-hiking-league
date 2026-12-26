import { setRequestLocale } from 'next-intl/server'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/info/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('en', '/leaderboard/hoty/info')
export default function LocalizedPage() {
  setRequestLocale('en')
  return <Page />
}
