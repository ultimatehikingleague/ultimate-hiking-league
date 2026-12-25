import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, normalizeDates } from '../app/components/explorer-state'

test('Explorer keeps today, future dates and open ends; ignores invalid dates', () => {
  const today = '2028-02-29'
  for (const date of ['', today, '2028-03-01']) {
    const filters = { ...blank, start: date }
    assert.equal(normalizeDates(filters, today), filters)
  }
  assert.equal(normalizeDates({ ...blank, start: '2028-02-28' }, today).start, today)
  assert.equal(normalizeDates({ ...blank, start: '2027-02-29' }, today).start, '')
  assert.equal(normalizeDates({ ...blank, start: '2028-02-30' }, today).start, '')
})

test('Explorer corrects stale ranges after midnight and moving the start past the end', () => {
  const before = { ...blank, range: true, start: '2026-12-30', end: '2026-12-31', favorites: true, min: '10' }
  assert.deepEqual(normalizeDates(before, '2027-01-01'), {
    ...before,
    start: '2027-01-01',
    end: '2027-01-01',
  })
  const later = { ...before, start: '2027-03-01' }
  assert.deepEqual(normalizeDates(later, '2026-12-01'), { ...later, end: later.start })
  assert.equal(normalizeDates({ ...later, end: '' }, '2026-12-01').end, '')
})
