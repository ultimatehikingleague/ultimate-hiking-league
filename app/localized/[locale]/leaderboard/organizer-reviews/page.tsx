import { getMessages } from 'next-intl/server'
import { routeLocale, type RouteProps } from '@/i18n/route'
import { rankingPageNumber } from '@/app/components/reviews/RankingPage'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/leaderboard/organizer-reviews/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params, searchParams }: Props) {
  const locale = await routeLocale(params)
  const page = rankingPageNumber((await searchParams).page)
  const path = '/leaderboard/organizer-reviews' + (page > 1 ? `?page=${page}` : '')
  return { ...await prototypeMetadata(locale, path), title: (await getMessages()).reviews.organizers }
}

type Props = RouteProps & Parameters<typeof Page>[0]

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page {...props} />
}
