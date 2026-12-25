import { useEffect, useState, type ReactNode } from 'react'
import { useLocale } from 'next-intl'
import Link from '@/i18n/prototype/LocalizedLink'
import { explorerDetails as loadEventCardDetails } from './explorer-details'
import EventPhotoBackdrop from './EventPhotoBackdrop'
import EventPhotoCredits from './EventPhotoCredits'
import styles from './EventCard.module.css'
import type { EventCardItem } from './EventCard'

export type PreviewProps = {
  initialDetails: Awaited<ReturnType<typeof loadEventCardDetails>>
  heart: (event: EventCardItem) => ReactNode
}
export default function MapPreviews({
  items,
  offset,
  initialDetails,
  heart,
}: PreviewProps & { items: EventCardItem[]; offset: number }) {
  const locale = useLocale()
  const [extra, setExtra] = useState<PreviewProps['initialDetails']>({})
  useEffect(() => {
    let current = true
    const missing = items
      .slice(offset, offset + 12)
      .filter((e) => !initialDetails[e.id])
      .map(({ id, slug }) => ({ id, slug }))
    if (missing.length)
      loadEventCardDetails(missing)
        .then((rows) => {
          if (current) setExtra(rows)
        })
        .catch(() => {
          /* Links remain available without photos. */
        })
    return () => {
      current = false
    }
  }, [items, offset, initialDetails])
  return items.slice(offset, offset + 12).map((e) => {
    const photo = (initialDetails[e.id] || extra[e.id])?.photo
    return (
      <article
        key={e.id}
        className={
          styles.explorer +
          ' relative isolate mb-2 min-h-32 overflow-hidden rounded-2xl border border-white/15 bg-[#102338] py-3 pl-3 pr-14 text-white'
        }
      >
        {photo && <EventPhotoBackdrop photo={photo} />}
        <div className="text-shadow-[0_1px_4px_black]">
          <time className="text-xs font-semibold text-amber-100" dateTime={e.date}>
            {new Date(e.date).toLocaleDateString(locale, { timeZone: 'UTC' })}
          </time>
          <h3 className="my-1 text-base font-semibold leading-tight break-words">
            <Link href={'/events/' + e.slug} className={styles.open} prefetch={false}>
              {e.title}
            </Link>
          </h3>
          <p className="text-sm">{e.city}</p>
          <p className="mt-1 text-xs font-medium text-amber-100">{e.distances.join(' · ')}</p>
        </div>
        <div className="absolute right-2 top-1">{heart(e)}</div>
        {photo && <EventPhotoCredits photo={photo} />}
      </article>
    )
  })
}
