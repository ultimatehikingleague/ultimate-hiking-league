import { registeredLanguages } from '../../i18n/language-register'
import aliases from './calendar-event-aliases.json'

export function calendarEventAlias(slug: string): string | undefined {
  return Object.hasOwn(aliases, slug) ? aliases[slug as keyof typeof aliases] : undefined
}

export function calendarEventRedirect(pathname: string): string | undefined {
  const match = /^((?:\/[a-z]{2,3})?\/events\/)([^/]+)\/?$/.exec(pathname)
  if (!match) return
  const prefix = match[1].split('/')[1]
  if (prefix !== 'events' && !registeredLanguages.some(code => code === prefix)) return
  try {
    const target = calendarEventAlias(decodeURIComponent(match[2]))
    if (target) return match[1] + encodeURIComponent(target)
  } catch (error) {
    if (!(error instanceof URIError)) throw error
  }
}
