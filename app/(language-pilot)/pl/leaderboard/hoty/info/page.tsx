import { setPolishRequestLocale } from '@/i18n/polish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/info/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('pl', '/leaderboard/hoty/info')
export default function LocalizedPage() {
  setPolishRequestLocale()
  return <Page />
}
