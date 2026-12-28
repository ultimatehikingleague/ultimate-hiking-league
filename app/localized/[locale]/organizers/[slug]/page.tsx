import { getMessages } from 'next-intl/server'
import { routeLocale, type RouteProps } from '@/i18n/route'
import { reviewPagePath } from '@/app/lib/event-reviews'
import { prototypeMetadata } from '@/i18n/prototype/metadata'
import Page from '@/app/organizers/[slug]/page'

export const dynamic = 'force-dynamic'

export async function generateMetadata({ params, searchParams }: Props) {
  const locale = await routeLocale(params)
  const [{ slug }, query] = await Promise.all([params, searchParams])
  return { ...await prototypeMetadata(locale, reviewPagePath('/organizers/' + encodeURIComponent(slug), query)), title: (await getMessages()).reviews.organizer }
}

type Props = RouteProps & Parameters<typeof Page>[0]

export default async function LocalizedPage(props: Props) {
  await routeLocale(props.params)
  return <Page {...props} />
}
