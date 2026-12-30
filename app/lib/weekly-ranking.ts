import { SEASON_RANKINGS_START } from './season'

export type WeeklyReference = {
  weekly_start?: string | null
  weekly_initialized_at?: string | null
  weekly_reference?: [year: number, allTime: number | null, division: number | null, skyscraper: number | null] | null
}

export type WeeklyMovement = { start: string; places: number }
type Ranking = 'all' | 'division' | 'skyscraper'

export function weeklyMovement(
  row: WeeklyReference,
  ranking: Ranking,
  rank: number,
  year?: number,
): WeeklyMovement | undefined {
  const { weekly_start: start, weekly_reference: reference } = row
  if (!start || !reference || !Number.isSafeInteger(rank) || rank < 1) return undefined

  const [referenceYear, all, division, skyscraper] = reference
  if (ranking === 'skyscraper' && year !== referenceYear) return undefined
  if (ranking === 'division' && (referenceYear >= SEASON_RANKINGS_START ? referenceYear : undefined) !== year) return undefined

  const previous = ranking === 'all' ? all : ranking === 'division' ? division : skyscraper
  if (previous == null || !Number.isSafeInteger(previous) || previous < 1) return undefined
  return { start: row.weekly_initialized_at ?? start, places: previous - rank }
}
