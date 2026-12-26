import { setSpanishRequestLocale } from '@/i18n/spanish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('es', '/leaderboard/hoty')
export default function LocalizedPage(props: Parameters<typeof Page>[0]) {
  setSpanishRequestLocale()
  return <Page {...props} />
}
