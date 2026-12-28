'use client'

import type { ReactNode } from 'react'
import { usePathname } from 'next/navigation'
import { isPublicLanguagePath, splitLanguagePath } from '../../i18n/public-paths'
import { useLocale } from 'next-intl'
import BackToHomeButton from './BackToHomeButton'
import LeaderboardSubnav from './LeaderboardSubnav'
import LanguageSwitcher from './LanguageSwitcher'

const translated = new Set([
  '/logout', '/shop/checkout', '/shop/bestellung', '/milestone-shop', '/login', '/reset-password',
  '/milestone-shop/regeln', '/account', '/account/calendar', '/account/rewards', '/garmin/return',
])

export default function ContentLanguage({ children }: { children: ReactNode }) {
  const currentPath = usePathname()
  const pathname = splitLanguagePath(currentPath)?.pathname ?? currentPath
  const locale = useLocale()
  const hasOwnNavigation = pathname === '/' || pathname === '/shop' || pathname === '/shop/schorschys-wanderkalender-2027' || pathname === '/milestone-shop'
  return <>
    {!hasOwnNavigation && <header className="uhl-sitebar">
      <BackToHomeButton />
      <LanguageSwitcher compact />
    </header>}
    <LeaderboardSubnav key={pathname} pathname={pathname} />
    <main className="flex-1" lang={translated.has(pathname) || isPublicLanguagePath(pathname) ? locale : 'de'}>{children}</main>
  </>
}
