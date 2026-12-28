import { routeLocale, type RouteProps } from '@/i18n/route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/shop/bestellinformationen/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: RouteProps) {
  return prototypeMetadata(await routeLocale(params), '/shop/bestellinformationen')
}

type Props = RouteProps

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page />
}
