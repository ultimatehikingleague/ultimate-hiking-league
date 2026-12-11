import { fallbackLocale, isLocale, type Locale } from '../../i18n/locales'

export const calendarMinimumDistanceError = 'uhl_calendar_minimum_distance'

export function meetsCalendarMinimumDistance(distances: readonly number[]) {
  return distances.some(distance => Number.isFinite(distance) && distance >= 4)
}

const minimumDistanceMessages: Record<Locale, string> = {
  de: 'Mindestens eine offiziell angebotene Wanderdistanz muss 4 km oder länger sein.',
  en: 'At least one officially offered walking distance must be 4 km or longer.',
  fr: 'Au moins un parcours de marche officiellement proposé doit faire 4 km ou plus.',
  nl: 'Minstens één officieel aangeboden wandelafstand moet 4 km of langer zijn.',
  pl: 'Co najmniej jeden oficjalnie oferowany dystans marszu musi wynosić 4 km lub więcej.',
  it: 'Almeno una delle distanze di camminata ufficialmente proposte deve essere di 4 km o più.',
  es: 'Al menos una de las distancias de marcha ofrecidas oficialmente debe ser de 4 km o más.',
  cs: 'Alespoň jedna oficiálně nabízená pěší trasa musí měřit 4 km nebo více.',
}

export function calendarMinimumDistanceMessage(locale: string) {
  return minimumDistanceMessages[isLocale(locale) ? locale : fallbackLocale]
}
