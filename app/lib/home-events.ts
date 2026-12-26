type Candidate = {
  id: number
  event_date: string | null
  country_code?: string | null
  country: string | null
}

// Input is ordered by date, then ID. Stop paging as soon as the choice is final.
export async function selectHomeEvents<T extends Candidate>(
  today: string,
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>,
) {
  const end = new Date(today + 'T00:00:00Z')
  end.setUTCDate(end.getUTCDate() + 14)
  const until = end.toISOString().slice(0, 10)
  const countries = new Set<string>()
  const first: T[] = []
  const others: T[] = []
  const size = 32
  pages: for (let from = 0; ; from += size) {
    const { data, error } = await read(from, from + size - 1)
    if (error || !data) break
    for (const event of data) {
      if (!event.event_date || event.event_date < today) continue
      const country = (event.country_code?.trim() || event.country?.trim())?.toUpperCase()
      const inside = event.event_date < until
      if (inside && country && !countries.has(country)) {
        countries.add(country)
        first.push(event)
      } else if (others.length < 6) {
        others.push(event)
      }
      if (first.length === 6 || (!inside && first.length + others.length >= 6)) break pages
    }
    if (data.length < size) break
  }
  return first.concat(others.slice(0, 6 - first.length))
    .sort((a, b) => a.event_date!.localeCompare(b.event_date!) || a.id - b.id)
}
