'use client'
import { LocationBadge } from './ExplorerMap'

import type { ReactNode } from 'react'
import { useLocale, useTranslations } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { ArrowUpRight, MapPin } from 'lucide-react'
import { EventSponsors } from './PartnerPlacements'
import type { PartnerAd } from '../lib/partnerBookings'
import type { ReviewSummary } from '../lib/event-reviews'
import { ReviewBadge } from './reviews/ReviewDisplay'
import type { CalendarPhoto } from '../lib/event-calendar-preview-photos'
import EventPhotoCredits from './EventPhotoCredits'
import cardStyles from './EventCard.module.css'
import EventPhotoBackdrop from './EventPhotoBackdrop'
import { countryToFlag } from '../lib/event-country'

export type EventCardItem = {
  id: number
  slug: string
  title: string
  city: string
  country: string
  countryCode: string
  date: string
  km?: number[]
  point?: number[]
  organizerSlug?: string
  organizerLabel?: string
  organizer?: { id: number; name: string }
  distances: string[]
  brand: string
  special?: string
  review?: ReviewSummary
  photo?: CalendarPhoto
}

export default function EventCard({
  event,
  ads,
  favorites,
  actionLabel,
  stretchedLink = false,
  children,
  aside,
  actions,
  heading: Heading = 'h3',
}: {
  event: EventCardItem
  ads?: PartnerAd[]
  favorites?: ReactNode
  actionLabel?: string
  stretchedLink?: boolean
  children?: ReactNode
  aside?: ReactNode
  actions?: ReactNode
  heading?: 'h2' | 'h3'
}) {
  const t = useTranslations('eventCalendar')
  const locale = useLocale()
  const photo = event.photo
  const date = event.date
    ? new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeZone: 'UTC',
      }).format(new Date(event.date))
    : '—'

  const organizer = event.organizer?.name || event.organizerLabel
  const header = (
    <div className="text-shadow-[0_1px_3px_#181a19,0_0_10px_#181a19]">
      {(event.point || event.km) && <LocationBadge event={event} />}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-amber-100">
        <time dateTime={event.date || undefined}>
          <span className="sr-only">{t('date')} </span>
          {date}
        </time>
        {event.special && <span className="text-xs font-medium text-amber-100/85">{event.special}</span>}
      </div>

      <Heading className="mt-2 text-pretty break-words text-[1.7rem] leading-[1.12] font-bold tracking-tight text-white sm:text-[1.9rem]">
        {favorites ? (
          <Link href={`/events/${event.slug}`} className={cardStyles.open}>
            {event.title.split(/(\s+)/).map((part, i) =>
              /\s/.test(part) ? part : <span className={cardStyles.word} key={i}>{part}</span>,
            )}
          </Link>
        ) : (
          event.title
        )}
      </Heading>

      <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-stone-200">
        <span className="inline-flex items-center gap-1.5">
          <MapPin aria-hidden="true" className="size-4 shrink-0 text-amber-100/90" />
          <span className="font-semibold">{event.city}</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden="true">{countryToFlag(event.countryCode)}</span>
          {event.country}
        </span>
      </div>
      {favorites ? (
        <div className="mt-1 flex items-center text-sm text-stone-200">
          <span className="min-w-0 break-words">{organizer || event.brand}</span>
        </div>
      ) : (
        event.brand && <p className="mt-1 break-words text-sm text-stone-300">{event.brand}</p>
      )}
    </div>
  )

  return (
    <article data-explorer-id={favorites?event.id:undefined}
      className={
        cardStyles.card +
        (favorites ? ' ' + cardStyles.explorer : '') +
        ' relative isolate flex min-w-0 flex-col overflow-hidden rounded-3xl border p-5 sm:p-6 ' +
        (photo ? 'pb-12 sm:pb-12 ' : '') +
        (ads?.[0]?.package_code === 'D'
          ? 'border-amber-200/50 bg-[#372e1d]'
          : ads
            ? 'border-emerald-200/35 bg-[#213125]'
            : 'border-white/10 bg-[#181a19]')
      }
    >
      {photo && <EventPhotoBackdrop photo={photo} />}

      {ads && (
        <div className="mb-4">
          <EventSponsors ads={ads} />
        </div>
      )}

      {aside ? (
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-start sm:gap-6">
          {header}
          {aside}
        </div>
      ) : (
        header
      )}

      {event.review?.review_count ? (
        <div className="mt-3">
          <ReviewBadge {...event.review} locale={locale} />
        </div>
      ) : null}
      <ul aria-label={t('distances')} className="mt-4 mb-5 flex flex-wrap gap-1.5">
        {event.distances.map((distance, index) => (
          <li
            key={index}
            className="max-w-full break-words rounded-md bg-black/35 px-2.5 py-1 text-sm font-semibold text-white ring-1 ring-white/15 ring-inset"
          >
            {distance}
          </li>
        ))}
      </ul>

      {favorites ? (
        <div className="mt-auto flex flex-wrap items-center gap-3">
          {favorites}
          {children}
        </div>
      ) : (
        (actions ?? (
          <div className="mt-auto flex flex-wrap items-start gap-2">
            <Link
              href={`/events/${event.slug}`}
              className={
                cardStyles.action +
                ' inline-flex min-h-11 items-center gap-2 rounded-xl bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white' +
                (stretchedLink ? ' after:absolute after:inset-0 after:rounded-3xl' : '')
              }
            >
              {actionLabel ?? t('openEvent')}
              {!actionLabel && <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />}
            </Link>

            {children}
          </div>
        ))
      )}

      {photo && <EventPhotoCredits photo={photo} />}
    </article>
  )
}
