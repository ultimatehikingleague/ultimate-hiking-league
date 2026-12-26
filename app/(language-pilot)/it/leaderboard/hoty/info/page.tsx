import { setItalianRequestLocale } from '@/i18n/italian-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/info/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('it', '/leaderboard/hoty/info')
export default function LocalizedPage() {
  setItalianRequestLocale()
  return <Page />
}
