import { setSpanishRequestLocale } from '@/i18n/spanish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/info/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('es', '/leaderboard/hoty/info')
export default function LocalizedPage() {
  setSpanishRequestLocale()
  return <Page />
}
