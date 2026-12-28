'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef } from 'react'
import { reviewCopy } from '@/app/lib/review-copy'
import { ChevronDown, Trophy } from 'lucide-react'
import Link from '@/i18n/prototype/LocalizedLink'

const labels: Record<string, string[]> = {
  de: ['Länder', 'Events', 'Veranstalter', 'Eventarchiv'],
  en: ['Countries', 'Events', 'Organizers', 'Event archive'],
  fr: ['Pays', 'Événements', 'Organisateurs', 'Archives'],
  nl: ['Landen', 'Evenementen', 'Organisatoren', 'Archief'],
  it: ['Paesi', 'Eventi', 'Organizzatori', 'Archivio'],
  pl: ['Kraje', 'Wydarzenia', 'Organizatorzy', 'Archiwum'],
  es: ['Países', 'Eventos', 'Organizadores', 'Archivo'],
  cs: ['Země', 'Akce', 'Pořadatelé', 'Archiv'],
}

export default function LeaderboardSubnav({ pathname }: { pathname: string }) {
  const locale = useLocale()
  const t = useTranslations('ui')
  const [country, events, organizers, archive] = labels[locale] ?? labels.en
  const menu = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (menu.current?.open && !menu.current.contains(e.target as Node)) menu.current.open = false
    }
    if (!menu.current) return
    document.addEventListener('pointerdown', close)
    return () => document.removeEventListener('pointerdown', close)
  }, [])
  const entries = [
    ['/leaderboard/hoty', 'HOTY'],
    ['/leaderboard/overall', 'All Time'],
    ['/leaderboard/country', country],
    ['/skyscraper', 'Skyscraper'],
    ['/division/platinum', 'Platinum'],
    ['/division/gold', 'Gold'],
    ['/division/silver', 'Silver'],
    ['/leaderboard/event-reviews', events],
    ['/leaderboard/organizer-reviews', organizers],
    ['/leaderboard/archive', archive],
  ]
  const active = pathname.startsWith('/organizers/') ? '/leaderboard/organizer-reviews' : pathname
  const current = entries.find(([url]) => active === url || active.startsWith(url + '/'))
  if (!current && pathname !== '/division') return null
  const links = entries.map(([href, title]) => (
    <Link
      aria-label={
        href === '/leaderboard/event-reviews'
          ? reviewCopy(locale).events
          : href === '/leaderboard/organizer-reviews'
            ? reviewCopy(locale).organizers
            : undefined
      }
      key={href}
      prefetch={false}
      href={href}
      aria-current={current?.[0] === href ? 'page' : undefined}
      onClick={() => {
        if (menu.current) menu.current.open = false
      }}
    >
      {title === 'HOTY' && <Trophy aria-hidden size={15} />}
      {title}
    </Link>
  ))
  return (
    <nav className="uhl-ranks" aria-label={t('rankings')}>
      <div>{links}</div>
      <details
        ref={menu}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && menu.current) {
            menu.current.open = false
            menu.current.querySelector('summary')?.focus()
          }
        }}
      >
        <summary>
          {t('rankings')}
          <strong>{current?.[1] ?? t('divisions')}</strong>
          <ChevronDown size={16} aria-hidden />
        </summary>
        <div>{links}</div>
      </details>
    </nav>
  )
}
