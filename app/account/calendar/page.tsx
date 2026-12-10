'use client'

import { useTranslations } from 'next-intl'
import { formatDistanceKm } from '../../lib/activity/display'
import { useEffect, useState } from 'react'
import Link from '@/i18n/prototype/LocalizedLink'
import {
  Clock3,
  ExternalLink,
  Plus,
  Trash2,
} from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { removeCalendarEvent } from '../../lib/personal-event-calendar'
import RecordSubmissionForm from '../../components/RecordSubmissionForm'
import EventCard from '../../components/EventCard'
import { getCalendarPhotos } from '../../lib/event-calendar-photos'
import type { CalendarPhoto } from '../../lib/event-calendar-preview-photos'


type CalendarEvent = {
  id: number
  event_master_id: number
  status: 'planned' | 'registered'
  event: {
    id: number
    slug: string
    title: string | null
    city: string | null
    country: string | null
    country_code: string | null
    event_date: string | null
    brand: string | null
    event_distances: {
      id: number
      label: string | null
      distance_km: number | null
      }[] | null
  } | null
}

function getEventCountdown(eventDate: string | null, t: ReturnType<typeof useTranslations<'accountCalendar'>>) {
  if (!eventDate) return '—'

  const event = new Date(eventDate)
  const today = new Date()

  event.setHours(0, 0, 0, 0)
  today.setHours(0, 0, 0, 0)

  const difference = event.getTime() - today.getTime()
  const days = Math.ceil(difference / (1000 * 60 * 60 * 24))

  if (days > 1) return t('daysLeft', { count: days })
  if (days === 1) return t('oneDayLeft')
  if (days === 0) return t('today')
  if (days === -1) return t('yesterday')

  return t('daysAgo', { count: Math.abs(days) })
}

function isVisibleCalendarEvent(item: CalendarEvent) {
  const eventDate = item.event?.event_date

  if (!eventDate) return true

  const eventDay = new Date(eventDate)

  eventDay.setHours(0, 0, 0, 0)

  const today = new Date()

  today.setHours(0, 0, 0, 0)

  const hideAfter = new Date(eventDay)

  hideAfter.setDate(hideAfter.getDate() + 7)

  return today <= hideAfter
}

export default function PersonalCalendarPage() {
  const t = useTranslations('accountCalendar')


const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([])
const [photos, setPhotos] = useState(new Map<string, CalendarPhoto>())
const [loading, setLoading] = useState(true)
const [hikerId, setHikerId] = useState<number | null>(null)
const [submissionEventId, setSubmissionEventId] = useState<number | null>(null)

const [eventDistances, setEventDistances] = useState<
  Record<number, { id: number; label: string | null; distance_km: number | null }[]>
>({})

    useEffect(() => {
    async function loadCalendarEvents() {
        const {
        data: { session },
        } = await supabase.auth.getSession()

        if (!session?.user?.id) {
        setLoading(false)
        return
        }

        const { data: hikerData, error: hikerError } = await supabase
        .from('hikers')
        .select('id')
        .eq('claimed_by_user_id', session.user.id)
        .maybeSingle()

        if (hikerError) {
        console.error('Hiker-ID konnte nicht geladen werden:', hikerError)
        } else if (hikerData) {
        setHikerId(Number(hikerData.id))
        }

        const { data, error } = await supabase
        .from('user_event_calendar')
        .select(`
            id,
            event_master_id,
            status,
            event:events_master (
            id,
            slug,
            title,
            city,
            country,
            country_code,
            event_date,
            brand
        )   
            
        `)
        .eq('user_id', session.user.id)

        if (error) {
        console.error('Kalender konnte nicht geladen werden:', error)
        setLoading(false)
        return
        }

        console.log('Geladene Kalenderevents:', data)

        const sortedData = ((data ?? []) as unknown as CalendarEvent[]).sort(
            (a, b) => {
                const dateA = a.event?.event_date
                ? new Date(a.event.event_date).getTime()
                : Number.MAX_SAFE_INTEGER

                const dateB = b.event?.event_date
                ? new Date(b.event.event_date).getTime()
                : Number.MAX_SAFE_INTEGER

                return dateA - dateB
            }
            )


        const eventIds = (data ?? []).map((item) => Number(item.event_master_id))

        if (eventIds.length > 0) {
        const { data: distancesData, error: distancesError } = await supabase
            .from('event_distances')
            .select('id, event_id, label, distance_km')
            .in('event_id', eventIds)
            .order('distance_km', { ascending: true })

        if (distancesError) {
            console.error('Distanzen konnten nicht geladen werden:', distancesError)
        } else {
            const groupedDistances: Record<
            number,
            { id: number; label: string | null; distance_km: number | null }[]
            > = {}

            ;(distancesData ?? []).forEach((distance) => {
            const eventId = Number(distance.event_id)

            if (!groupedDistances[eventId]) {
                groupedDistances[eventId] = []
            }

            groupedDistances[eventId].push({
                id: Number(distance.id),
                label: distance.label,
                distance_km:
                distance.distance_km !== null
                    ? Number(distance.distance_km)
                    : null,
            })
            })

            setEventDistances(groupedDistances)
        }
        }
                setCalendarEvents(sortedData as unknown as CalendarEvent[])
                setLoading(false)
                const slugs = [...new Set(sortedData.filter(isVisibleCalendarEvent).flatMap(({ event }) =>
                    event?.slug ? [event.slug] : []
                ))]
                void getCalendarPhotos(slugs).then(setPhotos).catch(() => {
                    // A missing image leaves the existing dark card available.
                })
            }

    loadCalendarEvents()
    }, []) 

    async function removeEventFromCalendar(calendarEntryId: number) {
        const { error } = await removeCalendarEvent({ id: calendarEntryId })

        if (error) {
            console.error('Event konnte nicht aus dem Kalender entfernt werden:', error)
            return
        }

        setCalendarEvents((current) =>
            current.filter((item) => item.id !== calendarEntryId)
        )
        }

          async function updateEventStatus(
            calendarEntryId: number,
            newStatus: 'planned' | 'registered'
            ) {
            const { error } = await supabase
                .from('user_event_calendar')
                .update({ status: newStatus })
                .eq('id', calendarEntryId)

            if (error) {
                console.error('Eventstatus konnte nicht geändert werden:', error)
                return
            }

            setCalendarEvents((current) =>
                current.map((item) =>
                item.id === calendarEntryId
                    ? { ...item, status: newStatus }
                    : item
                )
            )
            }
            const visibleCalendarEvents = calendarEvents.filter(isVisibleCalendarEvent)
    
                return (
                    <main className="min-h-screen bg-[#141312] px-6 py-12 text-stone-100 md:px-10">
                    <div className="mx-auto max-w-6xl">
                        <div
                            className="flex flex-wrap items-center"
                            style={{
                                columnGap: '24px',
                                rowGap: '8px',
                            }}
                            >
                            <Link
                                href="/"
                                className="text-sm text-stone-400 transition hover:text-white"
                            >
                                {t('backToTheHomepage')}
                            </Link>

                            <Link
                                href="/account"
                                className="text-sm text-stone-400 transition hover:text-white"
                            >
                                {t('goToMyProfile')}
                            </Link>

                            <Link
                                href="/events"
                                className="text-sm text-stone-400 transition hover:text-white"
                            >
                                {t('exploreEvents')}
                            </Link>
                            </div>

                        <div className="mt-8">
                        <div className="text-xs font-medium uppercase tracking-[0.22em] text-stone-500">
                            {t('personalEventCalendar')}
                        </div>

                        <h1 className="mt-2 text-3xl font-bold text-white md:text-4xl">
                            {t('myCalendar')}
                        </h1>

                        <p className="mt-3 max-w-2xl text-sm leading-6 text-stone-400">
                            {t('hereYouCanFindEventsYou')}
                        </p>
                        </div>

                        {loading ? (
                        <div className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 md:p-8">
                            <div className="text-sm text-stone-400">
                            {t('loadingCalendar')}
                            </div>
                        </div>
                        ) : visibleCalendarEvents.length > 0 ? (
                        <div className="mt-8 space-y-5">
                            {visibleCalendarEvents.map((item) => {
                                const event = item.event

                                const distances = eventDistances[item.event_master_id]?.map(distance =>
                                    distance.label ?? `${formatDistanceKm(distance.distance_km) ?? '—'} km`
                                )

                                return (
                                    <div key={item.id}>
                                        <EventCard
                                            heading="h2"
                                            event={{
                                                id: item.event_master_id,
                                                slug: event?.slug ?? '',
                                                title: event?.title ?? '—',
                                                city: event?.city ?? '—',
                                                country: event?.country ?? '—',
                                                countryCode: event?.country_code ?? '',
                                                brand: event?.brand ?? '—',
                                                date: event?.event_date ?? '',
                                                distances: distances?.length ? distances : ['—'],
                                                photo: event?.slug ? photos.get(event.slug) : undefined,
                                            }}
                                            aside={
                                                <div className="flex flex-col items-start gap-3 sm:items-end">
                                                    <div className="flex max-w-full items-center gap-3 rounded-xl border border-amber-100/25 bg-[#181a19]/95 px-3 py-2.5 text-amber-100">
                                                        <Clock3 aria-hidden="true" className="size-5 shrink-0" />
                                                        <p className="text-base font-bold">{getEventCountdown(event?.event_date ?? null, t)}</p>
                                                    </div>
                                                    <div>
                                                        <p className="mb-1.5 text-sm font-medium text-stone-200 sm:text-right">{t('yourStatus')}</p>
                                                        <div className="inline-flex max-w-full flex-wrap gap-1 rounded-xl border border-white/15 bg-[#181a19]/95 p-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => updateEventStatus(item.id, 'planned')}
                                                                aria-pressed={item.status === 'planned'}
                                                                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${item.status === 'planned' ? 'bg-blue-700 text-white' : 'text-stone-200 hover:bg-white/10'}`}
                                                            >
                                                                {t('planned')}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => updateEventStatus(item.id, 'registered')}
                                                                aria-pressed={item.status === 'registered'}
                                                                className={`min-h-11 rounded-lg px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${item.status === 'registered' ? 'bg-emerald-700 text-white' : 'text-stone-200 hover:bg-white/10'}`}
                                                            >
                                                                {t('registered')}
                                                            </button>
                                                        </div>
                                                    </div>
                                                </div>
                                            }
                                            actions={
                                                <div className="mt-auto grid justify-items-start gap-2 sm:flex sm:flex-wrap sm:items-center">
                                                    {event?.slug ? (
                                                    <Link
                                                        href={`/events/${event.slug}`}
                                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-stone-100 px-4 py-2 text-sm font-semibold text-stone-950 hover:bg-amber-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                                    >
                                                        <ExternalLink className="size-4 shrink-0" />
                                                        {t('viewEvent')}
                                                    </Link>
                                                    ) : null}

                                                    {hikerId ? (
                                                        <button
                                                            type="button"
                                                            onClick={() => {
                                                            setSubmissionEventId(
                                                                submissionEventId === item.event_master_id
                                                                ? null
                                                                : item.event_master_id
                                                            )
                                                            }}
                                                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-[#181a19]/90 px-4 py-2 text-sm font-semibold text-stone-100 hover:bg-stone-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                                                        >
                                                            <Plus className="size-4 shrink-0" />
                                                            {submissionEventId === item.event_master_id
                                                            ? t('closeForm')
                                                            : t('addAHike')}
                                                        </button>
                                                        ) : null}

                                                    <button
                                                        type="button"
                                                        onClick={() => removeEventFromCalendar(item.id)}
                                                        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#181a19]/80 px-4 py-2 text-sm font-medium text-rose-200 hover:bg-rose-950/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-200"
                                                    >
                                                        <Trash2 className="size-4 shrink-0" />
                                                        {t('removeFromMyCalendar')}
                                                    </button>
                                                </div>
                                            }
                                        />
                                        {submissionEventId === item.event_master_id && hikerId ? (
                                            <div className="mt-4">
                                                <RecordSubmissionForm
                                                hikerId={hikerId}
                                                preselectedEvent={{
                                                    eventMasterId: item.event_master_id,
                                                    title: event?.title ?? '',
                                                    date: event?.event_date ?? '',
                                                    country: event?.country ?? '',
                                                    city: event?.city ?? '',
                                                    organizer: event?.brand ?? '',
                                                    distanceKm:
                                                    eventDistances[item.event_master_id]?.length === 1
                                                        ? eventDistances[item.event_master_id][0].distance_km
                                                        : null,
                                                }}
                                                onSuccess={() => setSubmissionEventId(null)}
                                                onCancel={() => setSubmissionEventId(null)}
                                                />
                                            </div>
                                            ) : null}
                                    </div>
                                )
            })}
            </div>
        ) : (
        <div className="mt-8 rounded-[2rem] border border-white/10 bg-white/[0.03] p-6 md:p-8">
            <div className="text-lg font-semibold text-white">
            {t('noEventsSavedYet')}
            </div>

            <p className="mt-2 text-sm text-stone-400">
            {t('addEventsToYourPersonalCalendar')}
            </p>

            <Link
            href="/events"
            className="mt-5 inline-flex rounded-2xl border border-white/15 bg-white/5 px-5 py-3 text-sm font-medium text-stone-100 transition hover:bg-white/10"
            >
            {t('exploreEvents')}
            </Link>
        </div>
        )}
      </div>
    </main>
  )
}
