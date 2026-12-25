import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../apps/api/src/seed.js'
import { hire, due } from '../apps/api/src/hire.js'
import { cancellation } from '../apps/api/src/money.js'
import { codeFor, dt, iso, get } from '../apps/api/src/util.js'
import { price } from '../apps/api/src/availability.js'
const setup = () => {
  const s = seed('fake'),
    [r, owner, fleet, driver, , admin] = s.users
  const q = {
    start: s.start,
    end: s.end,
    mode: 'delivery',
    address: 'Austin, TX',
    items: [{ listingId: s.listings[0].id, qty: 1 }],
  }
  const reserve = (query: any = q, scenario = 'success') => {
    const { id } = hire(s, r, 'hold', query)
    hire(s, r, 'pay', { id, scenario, terms: true })
    return get(s.bookings, id)
  }
  return { s, r, owner, fleet, driver, admin, q, reserve }
}
test('Compensating transaction, decline and timeouts free occupied slots', () => {
  const { s, reserve } = setup()
  for (const scenario of ['decline', 'timeout', 'authorization', 'late']) {
    const b = reserve(undefined, scenario)
    assert.equal(b.status, 'failed')
    assert.equal(b.captured - b.refund, 0)
    assert.equal(b.held, 0)
    const rows = s.ledger.filter((x: any) => x.bookingId === b.id)
    assert.equal(
      rows.reduce((n: number, x: any) => n + (x.debit === 'cash' ? x.amount : -x.amount), 0),
      0,
    )
  }
  assert.equal(reserve().status, 'confirmed')
})
test('Rescheduling and extension preserve inventory and original invoice', () => {
  const { s, r, admin, reserve, q } = setup(),
    b = reserve()
  const { id } = b,
    end = iso(dt(b.end).plus({ days: 1 }))
  s.commission = 20
  assert.throws(() => hire(s, r, 'change', { id, start: b.start, end, scenario: 'decline' }))
  assert.equal(b.end, q.end)
  s.maintenance.push({
    unitId: b.items[0].unitIds[0],
    status: 'scheduled',
    start: iso(dt(b.end).plus({ hours: 2 })),
    end,
  })
  assert.throws(() => hire(s, r, 'change', { id, start: b.start, end }))
  assert.equal(b.end, q.end)
  s.maintenance.pop()
  hire(s, r, 'change', { id, start: b.start, end })
  assert.equal(b.fee, 5400)
  assert.equal(b.invoice.total, 44000)
  assert.equal(b.captured, 62000)
  hire(s, r, 'cancel', { id, reason: 'Site closed' })
  assert.equal(b.refund, 62000)
  assert.equal(b.net, 0)
  assert.equal(b.fee, 0)
})
test('Late cancellation, vendor decline, approval, request timeout and no show', () => {
  const { s, q, r, reserve, owner } = setup()
  s.listings[0].instant = false
  let b = reserve()
  assert.equal(b.status, 'pending')
  assert.equal(b.captured, 0)
  hire(s, owner, 'reject', { id: b.id, reason: 'Capacity' })
  assert.equal(b.status, 'rejected')
  b = reserve()
  b.expiresAt = new Date(1).toISOString()
  due(s)
  assert.equal(b.status, 'expired')
  b = reserve()
  hire(s, owner, 'approve', { id: b.id })
  s.now = iso(dt(s.start).minus({ hours: 12 }))
  hire(s, r, 'cancel', { id: b.id, reason: 'Weather' })
  assert.equal(b.refund, 26000)
  assert.equal(b.fee, 1800)
  assert.equal(b.net, 16200)
  b = reserve()
  hire(s, owner, 'approve', { id: b.id })
  s.now = b.start
  hire(s, owner, 'noShow', { id: b.id, reason: 'No arrival' })
  assert.equal(b.status, 'no_show')
  assert.equal(b.held, 0)
})
test('Pickup hire, acknowledgement and inspection block unsafe reuse', () => {
  const { s, r, q, reserve, fleet } = setup()
  const b = reserve({ ...q, mode: 'pickup' }),
    id = b.id
  assert.equal(b.captured, 36000)
  const inspection = {
    id,
    serial: 'TX-73104',
    hours: 125,
    fuel: 100,
    condition: 'Good',
    photos: ['/api/v1/sample/1.svg'],
    checklist: ['Controls'],
    ack: true,
  }
  hire(s, fleet, 'prepare', inspection)
  s.now = b.start
  hire(s, fleet, 'handover', { ...inspection, code: codeFor(b) })
  hire(s, r, 'acknowledge', { id })
  s.now = iso(dt(b.end).plus({ hours: 2 }))
  due(s)
  assert.equal(b.overdue, true)
  const next = { ...q, start: iso(dt(b.end).plus({ days: 1 })), end: iso(dt(b.end).plus({ days: 2 })) }
  const free = () => price(s, next).items[0].unitIds.includes('CYN-ME-014')
  assert.equal(free(), false)
  hire(s, fleet, 'collect', inspection)
  assert.equal(free(), false)
  hire(s, fleet, 'inspect', inspection)
  assert.equal(free(), true)
})
test('Peak delivery capacity and finite accessory stock are enforced', () => {
  const { s, q, reserve } = setup()
  const other = {
    ...q,
    items: [{ listingId: s.listings[6].id, qty: 1, addons: [s.listings[6].addons[0].name] }],
  }
  reserve(other)
  assert.throws(() => reserve(other), /Accessory/)
  s.vendors[0].capacity = 1
  assert.throws(() => reserve(q), /delivery trucks/)
})
