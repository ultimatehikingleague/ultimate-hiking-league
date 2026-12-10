// Event dates are calendar dates. Berlin is also the league's scheduling timezone.
export function calendarToday() {
  const parts = new Intl.DateTimeFormat('en', {
    year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Europe/Berlin',
  }).formatToParts(new Date())
  return ['year', 'month', 'day'].map(type => parts.find(part => part.type === type)?.value).join('-')
}

export function isUpcomingOrToday(eventDate?: string | null, today = calendarToday()) {
  return Boolean(eventDate && eventDate.slice(0, 10) >= today)
}
