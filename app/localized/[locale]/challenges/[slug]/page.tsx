import { routeLocale, type RouteProps } from '@/i18n/route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/challenges/[slug]/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props) {
  const locale = await routeLocale(params)
  const { slug } = await params
  return prototypeMetadata(locale, '/challenges/' + encodeURIComponent(slug))
}
type Props = RouteProps & Parameters<typeof Page>[0]

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page {...props} />
}
