import { routeLocale, type RouteProps } from '@/i18n/route'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/hoty/info/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params }: RouteProps) {
  return prototypeMetadata(await routeLocale(params), '/leaderboard/hoty/info')
}

type Props = RouteProps

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page />
}
