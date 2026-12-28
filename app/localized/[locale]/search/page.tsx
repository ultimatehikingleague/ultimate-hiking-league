import { routeLocale, type RouteProps } from '@/i18n/route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/search/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: RouteProps) {
  return prototypeMetadata(await routeLocale(params), '/search')
}

type Props = RouteProps & Parameters<typeof Page>[0]

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page {...props} />
}
