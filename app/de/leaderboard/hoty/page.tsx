import { setRequestLocale } from 'next-intl/server'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('de', '/leaderboard/hoty')
export default function LocalizedPage(props: Parameters<typeof Page>[0]) {
  setRequestLocale('de')
  return <Page {...props} />
}
