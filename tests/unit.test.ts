import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../apps/api/src/seed.js'
import { dt, iso } from '../apps/api/src/util.js'
import { price, rate, overlaps, availability, free } from '../apps/api/src/availability.js'
import { hire } from '../apps/api/src/hire.js'
import { cancellation } from '../apps/api/src/money.js'
const s = seed('fake'),
  l = s.listings[0]
const q = {
  vendorId: 'canyon',
  mode: 'delivery',
  address: 'Austin, TX',
  start: s.start,
  end: s.end,
  items: [{ listingId: l.id, qty: 1 }],
}
test('Seed integrity and featured price', () => {
  assert.ok(s.units.length >= 45 && s.listings.length >= 24 && s.bookings.length >= 40)
  const result = price(s, q)
  assert.deepEqual(result.items[0].unitIds, ['CYN-ME-014'])
  assert.deepEqual(
    ['total', 'commission', 'delivery', 'collection', 'net', 'deposit'].map((k) => (result.quote as any)[k]),
    [44000, 3600, 4000, 4000, 40400, 30000],
  )
  assert.equal(availability(s, q)[l.id].available, 1)
  assert.equal(availability(s, q)[s.listings[1].id].available, 1)
})
test('DST, actual hours and weekly cap', () => {
  for (const date of ['2026-03-07T09:00', '2026-10-31T09:00']) {
    const a = dt(date)
    assert.equal(rate(l, a, a.plus({ days: 1 })).rental, 18000)
    assert.equal(rate(l, a, a.plus({ days: 7 })).rental, 90000)
    assert.equal(rate(l, a, a.plus({ hours: 2 })).rental, 7200)
  }
})
test('Half open, service blocks and buffers', () => {
  assert.equal(overlaps(s.start, s.end, s.end, iso(dt(s.end).plus({ days: 1 }))), false)
  assert.equal(free(s, s.units[2], s.start, s.end), false)
  assert.equal(free(s, s.units[1], s.end, iso(dt(s.end).plus({ hours: 1 }))), false)
  assert.equal(
    free(s, s.units[1], iso(dt(s.end).plus({ hours: 2 })), iso(dt(s.end).plus({ hours: 3 }))),
    true,
  )
  for (const v of [
    { end: s.start },
    { start: iso(dt(s.start).plus({ minutes: 1 })) },
    { start: iso(dt(s.start).minus({ hours: 3 })) },
    { address: 'Dallas, TX' },
  ])
    assert.throws(() => price(s, { ...q, ...v }))
})
test('Late cancellation retains half of rental charge, full cancellation 24h ahead', () => {
  const b = { captured: 44000, refund: 0, quote: price(s, q).quote }
  assert.equal(cancellation(s, b).refund, 44000)
  assert.equal(cancellation({ ...s, now: s.start }, b).refund, 26000)
})
test('Empty isolated workspace has no synthetic business records', () => {
  const blank = seed('', true)
  assert.equal(blank.bookings.length + blank.users.length + blank.vendors.length, 0)
})
