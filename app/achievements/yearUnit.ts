import exploration from './explorationUnits.json'
import labels from './yearUnits.json'
export function yearUnit(unit: string | null, lang: string) {
  const words = exploration[lang as keyof typeof exploration] ?? exploration.en
  if (unit === 'countries' || unit === 'countries100') return words[0] + (unit === 'countries100' ? ' × 100 km' : '')
  if (unit === 'series') return words[1]
  if (unit === 'dedication_events') return lang === 'de' ? 'Marschteilnahmen' : (labels[lang as keyof typeof labels] ?? labels.en)[1]
  const index = ['activities', 'events', 'points'].indexOf(unit ?? '')
  if (index < 0) return unit === 'm' ? 'hm' : unit ?? ''
  return (labels[lang as keyof typeof labels] ?? labels.en)[index]
}
