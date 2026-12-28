import { routeLocale, type RouteProps } from '@/i18n/route'
import { redirect } from 'next/navigation'

export default async function LegacyRankingHub({ params }: RouteProps) {
  redirect(`/${await routeLocale(params)}/leaderboard/overall`)
}
