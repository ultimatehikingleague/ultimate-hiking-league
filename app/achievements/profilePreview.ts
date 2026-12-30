import type { Award } from './api'

// Only explicit categories and individually designated special awards qualify.
const exclusiveCategories = new Set<Award['category']>(['championship', 'annual', 'legends'])
const exclusiveCodes = new Set<string>(['uhl-aa-a01'])

export function publicProfilePreview(earned: Award[]) {
  // Library has already expanded each seasonal win into its own entry.
  const exclusive = earned.filter(
    (a) => exclusiveCategories.has(a.category) || exclusiveCodes.has(a.code),
  )
  return exclusive.length
    ? exclusive.sort((a, b) => b.awards[0].season - a.awards[0].season)
    : earned.slice(0, 4)
}
