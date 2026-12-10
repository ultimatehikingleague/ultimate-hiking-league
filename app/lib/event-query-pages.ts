const eventPageSize = 500

export async function readEventPages<Row>(
  read: (from: number, to: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
) {
  const rows: Row[] = []
  for (let from = 0; ; from += eventPageSize) {
    const { data, error } = await read(from, from + eventPageSize - 1)
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Empty event query response')
    rows.push(...data)
    if (data.length < eventPageSize) return rows
  }
}

export async function readEventCatalog<Row extends { id: number; event_date: string | null }>(
  read: (after: number, limit: number) => PromiseLike<{ data: Row[] | null; error: { message: string } | null }>,
  descending = false,
) {
  const rows: Row[] = []
  let after = 0
  for (;;) {
    const { data, error } = await read(after, eventPageSize)
    if (error) throw new Error(error.message)
    if (!data) throw new Error('Empty event query response')
    rows.push(...data)
    if (data.length < eventPageSize) break
    after = data[data.length - 1].id
  }

  return rows.sort((a, b) => {
    const dateOrder = (a.event_date ?? '').localeCompare(b.event_date ?? '')
    return (descending ? -dateOrder : dateOrder) || a.id - b.id
  })
}
