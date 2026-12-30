import labels from './yearUnits.json'
export function yearUnit(unit: string | null, lang: string) {
  if (unit === 'dedication_events') return lang === 'de' ? 'Marschteilnahmen' : (labels[lang as keyof typeof labels] ?? labels.en)[1]
  const index = ['activities', 'events', 'points'].indexOf(unit ?? '')
  if (index < 0) return unit === 'm' ? 'hm' : unit ?? ''
  return (labels[lang as keyof typeof labels] ?? labels.en)[index]
}
