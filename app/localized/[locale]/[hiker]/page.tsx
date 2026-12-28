import { routeLocale, type RouteProps } from '@/i18n/route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/[hiker]/page'
import Scoped from '@/app/[hiker]/scoped-layout'
import { notFound } from 'next/navigation'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: Props) {
  const locale = await routeLocale(params)
  const { hiker } = await params
  if (!/^[1-9]\d*$/.test(hiker)) notFound()
  return prototypeMetadata(locale, '/' + encodeURIComponent(hiker))
}
type Props = RouteProps & Parameters<typeof Page>[0]

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Scoped><Page {...props} /></Scoped>
}
