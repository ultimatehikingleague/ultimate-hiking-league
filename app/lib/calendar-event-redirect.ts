import aliases from './calendar-event-aliases.json'

export function calendarEventAlias(slug: string): string | undefined {
  return Object.hasOwn(aliases, slug) ? aliases[slug as keyof typeof aliases] : undefined
}

export function calendarEventRedirect(pathname: string): string | undefined {
  const match = /^((?:\/(?:de|en|fr|nl|it|es|pl|cs))?\/events\/)([^/]+)\/?$/.exec(pathname)
  if (!match) return
  try {
    const target = calendarEventAlias(decodeURIComponent(match[2]))
    if (target) return match[1] + encodeURIComponent(target)
  } catch (error) {
    if (!(error instanceof URIError)) throw error
  }
}
