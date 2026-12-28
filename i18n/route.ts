import { notFound } from 'next/navigation'
import { setRequestLocale } from 'next-intl/server'
import { isLocale } from './locales'

export type RouteProps = { params: Promise<{ locale: string }> }

// Metadata, layouts and pages can run independently in the App Router.
export async function routeLocale(params: RouteProps['params']) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  setRequestLocale(locale)
  return locale
}
