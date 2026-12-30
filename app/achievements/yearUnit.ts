import legendUnits from './legendUnits.json'
import exploration from './explorationUnits.json'
import labels from './yearUnits.json'
export function yearUnit(unit: string | null, lang: string) {
  if (unit?.startsWith('km · ') || unit?.startsWith('× ')) {
    const format = new Intl.NumberFormat(lang)
    return unit.replace(/\d+/g, n => format.format(Number(n)))
      .replace(/activities$/, (labels[lang as keyof typeof labels] ?? labels.en)[0])
  }
  const period = ['months', 'quarters', 'weeks', 'years'].indexOf(unit ?? '')
  if (period >= 0) return (legendUnits[lang as keyof typeof legendUnits] ?? legendUnits.en)[period]
  const words = exploration[lang as keyof typeof exploration] ?? exploration.en
  if (unit === 'countries' || unit === 'countries100') return words[0] + (unit === 'countries100' ? ' × 100 km' : '')
  if (unit === 'series') return words[1]
  if (unit === 'dedication_events') return lang === 'de' ? 'Marschteilnahmen' : (labels[lang as keyof typeof labels] ?? labels.en)[1]
  const index = ['activities', 'events', 'points'].indexOf(unit ?? '')
  if (index < 0) return unit === 'm' ? 'hm' : unit ?? ''
  return (labels[lang as keyof typeof labels] ?? labels.en)[index]
}
