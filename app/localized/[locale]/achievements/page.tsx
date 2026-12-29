import { routeLocale, type RouteProps } from '@/i18n/route'
import Library from '@/app/achievements/Library'
import { copy } from '@/app/achievements/copy'

export const dynamic = 'force-dynamic'
export async function generateMetadata({ params }: RouteProps) {
  const locale = await routeLocale(params)
  return { title: copy(locale).title + ' · Ultimate Hiking League' }
}
export default async function Page({ params }: RouteProps) {
  const lang = await routeLocale(params)
  return (
    <main className="min-h-screen bg-neutral-950 text-white">
      <div className="mx-auto w-full max-w-6xl px-4 py-8">
        <a href={'/' + lang} className="text-sm text-amber-200">
          ← Ultimate Hiking League
        </a>
        <Library lang={lang} />
      </div>
    </main>
  )
}
