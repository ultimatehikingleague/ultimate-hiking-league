import { setRequestLocale } from 'next-intl/server'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('en', '/leaderboard/hoty')
export default function LocalizedPage(props: Parameters<typeof Page>[0]) {
  setRequestLocale('en')
  return <Page {...props} />
}
