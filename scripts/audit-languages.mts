// Local review candidates only. Names, units and cognates can legitimately match.
import { catalogs } from '../i18n/catalogs.js'
import { plannedLanguages } from '../i18n/language-register.js'

function flatten(data: Record<string, Record<string, string>>) {
  return Object.fromEntries(Object.entries(data).flatMap(([group, entries]) =>
    Object.entries(entries).map(([key, text]) => [group + '.' + key, text.trim().normalize('NFC')])))
}
const en = flatten(await catalogs.en())
const de = flatten(await catalogs.de())
for (const locale of plannedLanguages) {
  const values = flatten(await catalogs[locale]())
  for (const [key, text] of Object.entries(values)) {
    const words = text.replace(/Hiker of the Year|Ultimate Hiking League|Google Analytics|All Time Ranking|Milestone Shop|\{\w+\}/gi, '')
    if (!/\p{L}/u.test(words)) continue
    const reason = text === en[key] ? 'EN' : text === de[key] ? 'DE'
      : /(?<!\p{L})(your|you|the|our|please|click|cannot|with|does not|wird|bitte|zurück|Veranstaltung)(?!\p{L})/iu.test(words) ? 'fragment' : ''
    if (reason) console.log([locale, key, reason, text].join('\t'))
  }
}
