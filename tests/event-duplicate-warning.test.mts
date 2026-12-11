import assert from 'node:assert/strict'
import test from 'node:test'
import { findEventMatches, type EventCandidate } from '../app/admin/event-duplicate-matching'
import { calendarMinimumDistanceError } from '../app/admin/calendar-event-distance'
import { insertCalendarEvent, previewCalendarDuplicates } from '../app/admin/event-actions'

const calendarEvent = {
  slug: 'ultra-madrid-2027-02-20',
  title: 'Mammutmarsch Madrid',
  city: 'Madrid',
  country: 'Spanien',
  country_code: 'ES',
  event_date: '2027-02-20',
  brand: 'Mammutmarsch',
  official_url: 'https://example.test/registration?edition=2027',
  description: null,
}
const existing = {
  ...calendarEvent,
  id: 12,
  key: '12',
  title: 'MAMMUTMARSCH – Madrid 2027',
  city: 'Alcalá',
  country: 'España',
  country_code: null,
  distances: [20, 45],
  official_url: 'https://example.test/registration?utm_source=newsletter&edition=2027',
}

test('flags spelling, translated countries, changed place and changed distances', () => {
  const match = findEventMatches({ ...calendarEvent, distances: [10, 30] }, [existing])[0]
  assert.deepEqual(match.reasons, [
    'Gleiches Datum oder überlappender Zeitraum', 'Gleiche Veranstaltungs-URL',
    'Ähnlicher Titel', 'Gleicher Veranstalter / Brand', 'Gleiches Land',
  ])
})

test('cross-checks different titles with organizer/region and never matches by a generic URL alone', () => {
  const other: EventCandidate = {
    ...calendarEvent, title: 'Frühlingsrunde', official_url: 'https://example.test/events', distances: [10],
  }
  assert.equal(findEventMatches(other, [{ ...existing, official_url: other.official_url }]).length, 0)
  assert.equal(findEventMatches(other, [{ ...existing, city: 'Madrid' }]).length, 1)
  assert.equal(findEventMatches(other, [{ ...existing, distances: [10, 45] }]).length, 1)
  assert.equal(findEventMatches(other, [{ ...existing, city: 'Madrid', event_date: '2028-02-20' }]).length, 0)
})

test('keeps identifiers in event URLs and recognizes overlapping dates', () => {
  const event = { ...calendarEvent, distances: [], title: 'Wanderwochenende', end_date: '2027-02-22' }
  const opaque = { ...existing, title: 'Tour 1', brand: 'Host', distances: [], event_date: '2027-02-22' }
  assert.equal(findEventMatches(event, [opaque]).length, 1)
  assert.equal(findEventMatches(event, [{ ...opaque, official_url: 'https://example.test/registration?edition=2026' }]).length, 0)
})

test('CSV previews existing and in-file candidates; insert requires acknowledgement and checks again', async t => {
  const created: object[] = []
  let hasNewMatch = false
  let authorized = true
  const toRestRow = ({ distances, key: _key, ...row }: typeof existing) => ({
    ...row, event_distances: distances.map(km => ({ distance_km: km })),
  })
  t.mock.method(globalThis, 'fetch', async (input: string | URL, init?: RequestInit) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'test-admin' })
    if (url.pathname.endsWith('/admin_users')) return Response.json(authorized ? { user_id: 'test-admin' } : null)
    if (url.pathname === '/rest/v1/rpc/uhl_create_calendar_event') {
      const row = JSON.parse(String(init?.body))
      created.push(row)
      return Response.json({ id: 700, slug: row.p_event.slug })
    }
    assert.equal(url.pathname, '/rest/v1/events_master')
    assert.notEqual(init?.method, 'POST')
    if (url.searchParams.has('slug')) {
      return Response.json(url.searchParams.get('slug') === `eq.${calendarEvent.slug}` ? { id: 12 } : null)
    }
    return Response.json([toRestRow(existing), ...(hasNewMatch ? [toRestRow({ ...existing, id: 13 })] : [])])
  })

  const candidate = { ...calendarEvent, distances: [10, 30] }
  const preview = await previewCalendarDuplicates('token', [
    { ...candidate, rowNumber: 2 },
    { ...candidate, rowNumber: 3 },
  ])
  assert.deepEqual(preview.map(row => row.matches.map(match => match.key)), [['12', 'CSV-Zeile 3'], ['12', 'CSV-Zeile 2']])
  assert.deepEqual((await insertCalendarEvent('token', calendarEvent, [10, 30])).matches?.map(match => match.key), ['12'])
  hasNewMatch = true
  assert.deepEqual((await insertCalendarEvent('token', calendarEvent, [10, 30], ['12'])).matches?.map(match => match.key), ['12', '13'])
  assert.equal(created.length, 0)
  assert.equal((await insertCalendarEvent('token', calendarEvent, [1, 3])).error, calendarMinimumDistanceError)
  assert.equal(created.length, 0)
  const result = await insertCalendarEvent('token', calendarEvent, [1, 3, 10], ['12', '13'])
  assert.equal(result.data?.slug, `${calendarEvent.slug}-2`)
  assert.equal(created.length, 1)
  assert.deepEqual(created[0], {
    p_event: { ...calendarEvent, slug: `${calendarEvent.slug}-2` },
    p_distances: [1, 3, 10],
    p_labels: ['1 km', '3 km', '10 km'],
  })
  authorized = false
  await assert.rejects(insertCalendarEvent('token', calendarEvent), /Keine Admin-Berechtigung/)
})

test('CSV duplicate preview includes a match after the 10,000th existing event', async t => {
  const size = 10_001
  let pages = 0
  t.mock.method(globalThis, 'fetch', async (input: string | URL) => {
    const url = new URL(input)
    if (url.pathname === '/auth/v1/user') return Response.json({ id: 'test-admin' })
    if (url.pathname.endsWith('/admin_users')) return Response.json({ user_id: 'test-admin' })
    assert.equal(url.pathname, '/rest/v1/events_master')

    const first = Number(url.searchParams.get('offset'))
    const count = Number(url.searchParams.get('limit'))
    assert.ok(count > 0 && count <= 1000)
    pages += 1
    return Response.json(Array.from({ length: Math.min(count, size - first) }, (_, offset) => {
      const id = first + offset + 1
      return {
        ...existing,
        id,
        event_date: id === size ? existing.event_date : '2026-01-01',
        event_distances: [{ distance_km: 20 }],
      }
    }))
  })

  const [preview] = await previewCalendarDuplicates('token', [{
    ...calendarEvent, distances: [20], rowNumber: 2,
  }])
  assert.deepEqual(preview.matches.map(match => match.key), [String(size)])
  assert.ok(pages > 10)
})
