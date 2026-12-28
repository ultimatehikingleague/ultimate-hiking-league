// Registration alone never publishes a language or makes a pilot catalog public.
export const languageNames = {
  de: { name: 'Deutsch', short: 'DE', tag: 'de', phase: 1 },
  en: { name: 'English', short: 'EN', tag: 'en-GB', phase: 1 },
  fr: { name: 'Français', short: 'FR', tag: 'fr', phase: 1 },
  nl: { name: 'Nederlands', short: 'NL', tag: 'nl', phase: 1 },
  it: { name: 'Italiano', short: 'IT', tag: 'it', phase: 1 },
  es: { name: 'Español', short: 'ES', tag: 'es', phase: 1 },
  pl: { name: 'Polski', short: 'PL', tag: 'pl', phase: 1 },
  cs: { name: 'Čeština', short: 'CS', tag: 'cs', phase: 1 },
  da: { name: 'Dansk', short: 'DA', tag: 'da', phase: 2 },
  nb: { name: 'Norsk bokmål', short: 'NB', tag: 'nb', phase: 2 },
  hu: { name: 'Magyar', short: 'HU', tag: 'hu', phase: 2 },
  sv: { name: 'Svenska', short: 'SV', tag: 'sv', phase: 2 },
  is: { name: 'Íslenska', short: 'IS', tag: 'is', phase: 2 },
  pt: { name: 'Português', short: 'PT', tag: 'pt-PT', phase: 2 },
  el: { name: 'Ελληνικά', short: 'EL', tag: 'el', phase: 3 },
  fi: { name: 'Suomi', short: 'FI', tag: 'fi', phase: 3 },
  sl: { name: 'Slovenščina', short: 'SL', tag: 'sl', phase: 3 },
  sk: { name: 'Slovenčina', short: 'SK', tag: 'sk', phase: 3 },
  et: { name: 'Eesti', short: 'ET', tag: 'et', phase: 3 },
  lt: { name: 'Lietuvių', short: 'LT', tag: 'lt', phase: 3 },
  lv: { name: 'Latviešu', short: 'LV', tag: 'lv', phase: 3 },
  sr: { name: 'Српски', short: 'SR', tag: 'sr-Cyrl', phase: 3 },
  ro: { name: 'Română', short: 'RO', tag: 'ro', phase: 3 },
  bg: { name: 'Български', short: 'BG', tag: 'bg', phase: 3 },
  hr: { name: 'Hrvatski', short: 'HR', tag: 'hr', phase: 3 },
  ca: { name: 'Català', short: 'CA', tag: 'ca', phase: 4 },
  lb: { name: 'Lëtzebuergesch', short: 'LB', tag: 'lb', phase: 4 },
  ga: { name: 'Gaeilge', short: 'GA', tag: 'ga', phase: 4 },
  mt: { name: 'Malti', short: 'MT', tag: 'mt', phase: 4 },
  tr: { name: 'Türkçe', short: 'TR', tag: 'tr', phase: 4 },
  rm: { name: 'Rumantsch', short: 'RM', tag: 'rm-CH', phase: 4 },
  cnr: { name: 'Crnogorski', short: 'CNR', tag: 'sr-Latn-ME', phase: 4 },
  nn: { name: 'Norsk nynorsk', short: 'NN', tag: 'nn', phase: 4 },
  uk: { name: 'Українська', short: 'UK', tag: 'uk', phase: 4 },
  ru: { name: 'Русский', short: 'RU', tag: 'ru', phase: 4 },
} as const

export type Language = keyof typeof languageNames
export const registeredLanguages = Object.keys(languageNames) as Language[]
export type EstablishedLanguage = {
  [Code in Language]: (typeof languageNames)[Code]['phase'] extends 1 ? Code : never
}[Language]
export type CatalogLanguage = Language
export const publishedLanguages = ['de', 'en'] as const satisfies readonly EstablishedLanguage[]
export const plannedLanguages = registeredLanguages.filter(code => languageNames[code].phase > 1)
// Historic preview samples are intentionally independent of release phases.
export const pilotLanguages = ['fr', 'it', 'es', 'nl', 'pl', 'cs', 'pt', 'da', 'fi', 'sv', 'uk', 'ru'] as const

export type PublishedLocale = (typeof publishedLanguages)[number]
export type PilotLocale = (typeof pilotLanguages)[number]
