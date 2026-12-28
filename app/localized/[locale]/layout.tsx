import { routeLocale, type RouteProps } from '@/i18n/route'
import { PrototypeLayout } from '@/i18n/prototype/public-layout'
import type { ReactNode } from 'react'

export default async function Layout({ children, params }: RouteProps & { children: ReactNode }) {
  return <PrototypeLayout locale={await routeLocale(params)}>{children}</PrototypeLayout>
}
