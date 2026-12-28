import { setSpanishRequestLocale } from '@/i18n/spanish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/archive/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('es', '/leaderboard/archive')
export default function LocalizedPage() {
  setSpanishRequestLocale()
  return <Page />
}
