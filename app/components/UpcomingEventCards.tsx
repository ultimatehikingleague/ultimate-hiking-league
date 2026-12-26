'use client'

import { Heart } from 'lucide-react'
import { useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import EventCard, { type EventCardItem } from './EventCard'
import EventCalendarAction, { useEventCalendar } from './EventCalendarAction'
import { useEventFavorites } from './useEventFavorites'

export const eventIcon = 'inline-grid size-11 shrink-0 place-items-center rounded-full text-stone-100 hover:text-amber-200 aria-pressed:text-[#efca80] focus-visible:outline-2 focus-visible:outline-amber-200 border border-white/20 bg-black/25 active:scale-95'

export function EventHeart({ userId, favorites, id, title, date }: {
  userId: string | null
  favorites: ReturnType<typeof useEventFavorites>
  id: number
  title: string
  date: string
}) {
  const t = useTranslations('eventCalendar')
  const key = 'e' + id
  const saved = !!favorites.keys?.has(key)
  const label = (saved ? t('removeFavorite') : t('saveEvent')) + ' · ' + title
  const icon = <Heart size={21} aria-hidden fill={saved ? 'currentColor' : 'none'} />
  if (!userId) {
    const login = label + ' · ' + t('favoriteLogin')
    return <Link href="/login" title={login} aria-label={login} className={eventIcon}>{icon}</Link>
  }
  return <button type="button" className={eventIcon} title={label} aria-label={label}
    aria-pressed={saved} disabled={!favorites.keys || favorites.busy}
    onClick={() => favorites.toggle(key, title + ' · ' + date)}>{icon}</button>
}

export default function UpcomingEventCards({ events }: { events: EventCardItem[] }) {
  const { userId } = useEventCalendar()
  const favorites = useEventFavorites(userId)
  const t = useTranslations('eventCalendar')
  return <>
    {favorites.failed && <p role="alert">{t('favoriteError')}</p>}
    {events.map(event => (
      <EventCard key={event.id} event={event}
        favorites={<EventHeart {...event} userId={userId} favorites={favorites} />}>
        <EventCalendarAction eventId={event.id} allowRemove={false}
          explorer={{ title: event.title, login: t('favoriteLogin'), className: eventIcon }} />
      </EventCard>
    ))}
  </>
}
