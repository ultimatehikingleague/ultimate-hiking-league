import { loadEventCardDetails } from '../events/card-details'

// Only public card metadata is cached. Never retain account or favorite data here.
type Request = ReturnType<typeof loadEventCardDetails>
const batches = new Map<string, { expires: number; request: Request }>()
export function explorerDetails(events: Parameters<typeof loadEventCardDetails>[0]) {
  const key = JSON.stringify(events)
  const cached = batches.get(key)
  if (cached && cached.expires > Date.now()) return cached.request
  if (batches.size >= 64) batches.delete(batches.keys().next().value!)
  const request = loadEventCardDetails(events).catch((error) => {
    batches.delete(key)
    throw error
  })
  batches.set(key, { request, expires: Date.now() + 120000 })
  return request
}
