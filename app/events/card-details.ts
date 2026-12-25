'use server'

import { getCalendarPhotos } from '../lib/event-calendar-photos'
import { eventReviewSummaries } from '../lib/event-reviews'

export async function loadEventCardDetails(events: { id: number; slug: string }[]) {
  if (!Array.isArray(events) || events.length > 48 || events.some(event =>
    !event || !Number.isSafeInteger(event.id) || event.id < 1 || typeof event.slug !== 'string' || event.slug.length > 250
  )) throw new Error('Invalid event card batch')

  const [reviews, photos] = await Promise.all([
    eventReviewSummaries(events.map(event => event.id)),
    getCalendarPhotos(events.map(event => event.slug)),
  ])
  return Object.fromEntries(events.map(event => {
    const review = reviews.get(event.id)
    return [event.id, {
      organizerLabel: review?.organizer_name,
      review: review && { score: review.score, review_count: review.review_count },
      photo: photos.get(event.slug),
    }]
  }))
}
