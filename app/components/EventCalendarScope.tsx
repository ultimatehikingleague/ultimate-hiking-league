import { getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { EventCalendarProvider } from './EventCalendarAction'

export default async function EventCalendarScope({ children }: { children: ReactNode }) {
  const [calendar, personal, account] = await Promise.all([
    getTranslations('eventCalendar'),
    getTranslations('accountCalendar'),
    getTranslations('account'),
  ])

  return (
    <EventCalendarProvider labels={{
      add: calendar('addToCalendar'),
      saved: calendar('saved'),
      loading: calendar('loadingCalendar'),
      remove: personal('removeFromMyCalendar'),
      error: account('couldNotSave'),
    }}>
      {children}
    </EventCalendarProvider>
  )
}
