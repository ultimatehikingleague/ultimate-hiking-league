import { setPolishRequestLocale } from '@/i18n/polish-route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/home-page'

export const dynamic = 'force-dynamic'

export const metadata = prototypeMetadata('pl', '/')
export default function LocalizedPage(props: Parameters<typeof Page>[0]) {
  setPolishRequestLocale()
  return <Page {...props} />
}
