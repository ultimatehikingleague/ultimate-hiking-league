import labels from './yearUnits.json'
export function yearUnit(unit: string | null, lang: string) {
  const index = ['activities', 'events', 'points'].indexOf(unit ?? '')
  if (index < 0) return unit === 'm' ? 'hm' : unit ?? ''
  return (labels[lang as keyof typeof labels] ?? labels.en)[index]
}
