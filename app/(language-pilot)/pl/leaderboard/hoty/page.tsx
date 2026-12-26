import { setPolishRequestLocale } from '@/i18n/polish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('pl', '/leaderboard/hoty')
export default function LocalizedPage(props: Parameters<typeof Page>[0]) {
  setPolishRequestLocale()
  return <Page {...props} />
}
