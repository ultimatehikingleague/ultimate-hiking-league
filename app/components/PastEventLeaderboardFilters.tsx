'use client'

import { useTranslations } from 'next-intl'
import { useMemo, useState } from 'react'
import EventCard, { type EventCardItem } from './EventCard'
import EventCardBatches from './EventCardBatches'
import type { loadEventCardDetails } from '../events/card-details'
import { countryToFlag } from '../lib/event-country'

export type PastEventCard = EventCardItem & {
  monthKey: string
  monthLabel: string
}

export default function PastEventLeaderboardFilters({
  pastEvents,
  initialDetails,
}: {
  pastEvents: PastEventCard[]
  initialDetails: Awaited<ReturnType<typeof loadEventCardDetails>>
}) {
  const t = useTranslations('ui')
  const [selectedMonth, setSelectedMonth] = useState<string>('all')
  const [selectedCountry, setSelectedCountry] = useState<string>('all')

  const months = useMemo(() => {
    const uniqueMonths = Array.from(
      new Map(
        pastEvents.map((event) => [
          event.monthKey,
          {
            key: event.monthKey,
            label: event.monthLabel,
          },
        ])
      ).values()
    )

    return uniqueMonths
  }, [pastEvents])

  const countries = useMemo(() => {
    const uniqueCountries = Array.from(
      new Map(
        pastEvents.map((event) => [
          event.countryCode || event.country,
          {
            key: event.countryCode || event.country,
            label: event.country,
            countryCode: event.countryCode,
          },
        ])
      ).values()
    )

    return uniqueCountries.sort((a, b) => a.label.localeCompare(b.label, 'de'))
  }, [pastEvents])

  const filteredEvents = useMemo(() => {
    return pastEvents.filter((event) => {
      const monthMatches =
        selectedMonth === 'all' || event.monthKey === selectedMonth

      const countryMatches =
        selectedCountry === 'all' ||
        (event.countryCode || event.country) === selectedCountry

      return monthMatches && countryMatches
    })
  }, [pastEvents, selectedMonth, selectedCountry])

  return (
    <div>
      <div className="mb-4">
        <div className="mb-2 text-xs uppercase tracking-[0.18em] text-stone-500">{t("months")}</div>

        <div className="-mx-1 overflow-x-auto pb-2 [scrollbar-color:#514e49_transparent] [scrollbar-width:thin]">
          <div className="flex min-w-max gap-2 px-1">
            <button
              type="button"
              onClick={() => setSelectedMonth('all')}
              className={`rounded-full px-4 py-2 text-sm transition ${
                selectedMonth === 'all'
                  ? 'bg-white text-black'
                  : 'border border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
              }`}
            >{t("allMonths")}</button>

            {months.map((month) => (
              <button
                key={month.key}
                type="button"
                onClick={() => setSelectedMonth(month.key)}
                className={`rounded-full px-4 py-2 text-sm transition ${
                  selectedMonth === month.key
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                {month.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-6">
        <div className="mb-2 text-xs uppercase tracking-[0.18em] text-stone-500">{t("countries")}</div>

        <div className="-mx-1 overflow-x-auto pb-2 [scrollbar-color:#514e49_transparent] [scrollbar-width:thin]">
          <div className="flex min-w-max gap-2 px-1">
            <button
              type="button"
              onClick={() => setSelectedCountry('all')}
              className={`rounded-full px-4 py-2 text-sm transition ${
                selectedCountry === 'all'
                  ? 'bg-white text-black'
                  : 'border border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
              }`}
            >{t("allCountries")}</button>

            {countries.map((country) => (
              <button
                key={country.key}
                type="button"
                onClick={() => setSelectedCountry(country.key)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm transition ${
                  selectedCountry === country.key
                    ? 'bg-white text-black'
                    : 'border border-white/10 bg-white/[0.04] text-stone-200 hover:border-white/20 hover:bg-white/[0.06]'
                }`}
              >
                <span>{countryToFlag(country.countryCode)}</span>
                <span>{country.label}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {filteredEvents.length > 0 ? (
        <EventCardBatches key={JSON.stringify([selectedMonth, selectedCountry])}
          events={filteredEvents} initialDetails={initialDetails} eager renderCard={event => (
            <EventCard key={event.id} event={event} actionLabel={t("viewEventRanking")} stretchedLink />
          )} />
      ) : (
        <div className="rounded-2xl border border-white/8 bg-white/[0.04] px-4 py-4 text-sm text-stone-400">{t("noFilteredEvents")}</div>
      )}
    </div>
  )
}