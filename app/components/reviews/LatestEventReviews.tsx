import { getMessages } from 'next-intl/server'
import Link from '@/i18n/prototype/LocalizedLink'
import type { LatestEventReview } from '@/app/lib/event-reviews'
import Rating from './Rating'
import { getCalendarPhotos } from '@/app/lib/event-calendar-photos'
import { countryToFlag } from '@/app/lib/event-country'
import EventPhotoCredits from '../EventPhotoCredits'
import EventPhotoBackdrop from '../EventPhotoBackdrop'
import CalendarMessages from '@/app/events/scoped-layout'
import s from './Ratings.module.css'

export default async function LatestEventReviews({
  rows,
  locale,
}: {
  rows: LatestEventReview[]
  locale: string
}) {
  if (!rows.length) return null
  const { reviewHeadings: copy, reviews } = await getMessages()
  const photos = await getCalendarPhotos([...new Set(rows.map((row) => row.event_slug))])
  return (
    <section aria-labelledby="latest-event-reviews" className={s.latest}>
      <div>
        <h2 id="latest-event-reviews" className="text-2xl font-bold tracking-tight">
          {copy.title}
        </h2>
        <p className="mt-1 text-sm text-stone-400">{copy.subtitle}</p>
      </div>
      <CalendarMessages>
        <ul className={s.cards}>
          {rows.map((row) => {
            const photo = photos.get(row.event_slug)
            return (
              <li key={row.id} className={s.card}>
                {photo && <EventPhotoBackdrop photo={photo} />}
                <Link href={`/events/${encodeURIComponent(row.event_slug)}#reviews`}>
                  <Rating score={row.score} locale={locale} />
                  <h3>
                    <span>{countryToFlag(row.country_code)}</span> {row.event_name}
                  </h3>
                  <p>{row.organizer_name}</p>
                  <span className={s.verified}>
                    <span aria-hidden>✓</span> {reviews.verified}
                  </span>
                </Link>
                {photo && <EventPhotoCredits photo={photo} />}
              </li>
            )
          })}
        </ul>
      </CalendarMessages>
      <Link href="/leaderboard/event-reviews" className="uhl-action">
        {copy.ranking}
      </Link>
    </section>
  )
}
