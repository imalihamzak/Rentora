import { test } from 'node:test'
import assert from 'node:assert/strict'
import { seed } from '../apps/api/src/seed.js'
import { ops } from '../apps/api/src/ops.js'
import { free, price, publicListing } from '../apps/api/src/availability.js'
import { dt, iso } from '../apps/api/src/util.js'

function fixture() {
  const s = seed('test-hash')
  const as = (email: string) => s.users.find((u: any) => u.email === email)
  const owner = as('owner@canyon.test'),
    fleet = as('fleet@canyon.test'),
    admin = as('admin@rentora.test')
  const actor = (u: any) => (action: string, p: any) => ops(s, u, action, p)
  return {
    s,
    owner,
    fleet,
    admin,
    as,
    actor,
    company: actor(owner),
    yard: actor(fleet),
    platform: actor(admin),
  }
}

test('Publication requires inventory and independent review, with version checks and archival', () => {
  const { s, company, yard, platform } = fixture()
  const offer = { ...s.listings[0], id: undefined, model: 'TX 15', title: 'Compact digger' }
  const listingId = company('listing', offer).id
  const l = s.listings.find((a: any) => a.id === listingId)
  assert.equal(l.status, 'draft')
  assert.equal(publicListing(s, l), false)
  const submitted = { id: listingId, status: 'submitted', version: l.version }
  assert.throws(() => company('listingStatus', submitted), /physical unit/)
  const asset = { ...s.units[0], id: undefined, listingId, code: 'CYN-EX-919', serial: 'DEMO-4999' }
  yard('unit', asset)
  assert.throws(() => yard('unit', asset), /already in use/)
  company('listingStatus', submitted)
  assert.throws(
    () => company('listingStatus', { id: listingId, status: 'approved', version: l.version }),
    /reopen/i,
  )
  platform('listingStatus', {
    id: listingId,
    status: 'approved',
    version: l.version,
    reason: 'Verified equipment',
  })
  assert.equal(publicListing(s, l), true)
  const original = { id: listingId, status: 'paused', version: l.version }
  yard('listingStatus', original)
  assert.equal(publicListing(s, l), false)
  assert.throws(() => yard('listingStatus', original), /changed/)
  company('listingStatus', { id: listingId, status: 'approved', version: l.version })
  assert.equal(publicListing(s, l), true)
  company('listingStatus', {
    id: listingId,
    status: 'archived',
    version: l.version,
    reason: 'Line discontinued',
  })
  assert.equal(publicListing(s, l), false)
  assert.throws(() => company('listing', { ...l }), /read-only/)
})

test('Maintenance checks hire buffers and excludes simultaneous service blocks', () => {
  const { s, yard } = fixture()
  const unit = s.units.find((a: any) => a.code === 'CYN-ME-014')
  const payload = { unitId: unit.id, start: s.start, end: s.end, reason: 'Annual service' }
  assert.equal(free(s, unit, s.start, s.end), true)
  const row = yard('maintenance', payload)
  assert.equal(free(s, unit, s.start, s.end), false)
  assert.throws(() => yard('maintenance', payload), /already has/)
  assert.throws(
    () =>
      yard('maintenance', {
        ...payload,
        unitId: 'CYN-ME-015',
        start: s.end,
        end: iso(dt(s.end).plus({ hours: 1 })),
      }),
    /Conflict/,
  )
  const close = { id: row.id, unitId: unit.id, version: 1, reason: 'Inspection passed' }
  yard('finishMaintenance', close)
  assert.equal(free(s, unit, s.start, s.end), true)
  assert.throws(() => yard('finishMaintenance', close), /changed/)
})

test('Tenant and branch limits apply to assignments, service and catalog edits', () => {
  const { s, company, actor, as, fleet } = fixture()
  const remote = actor(as('owner@oakline.test'))
  assert.throws(() => remote('unit', s.units[0]), /own listing/)
  assert.throws(() => remote('listing', s.listings[0]), /not found/)
  assert.throws(
    () => remote('maintenance', { unitId: s.units[0].id, start: s.start, end: s.end, reason: 'Service' }),
    /permission/,
  )
  assert.throws(
    () => company('staff', { id: fleet.id, branchIds: ['yard1'], active: true, reason: 'Shift rotated' }),
    /branch/,
  )
  company('staff', { id: fleet.id, branchIds: ['yard3'], active: true, reason: 'Shift rotated' })
  assert.throws(() => actor(fleet)('unit', s.units[0]), /own listing/)
  assert.throws(() => actor(fleet)('listingStatus', { id: s.listings[0].id, status: 'paused' }), /not found/)
  const driver = as('driver@canyon.test')
  assert.throws(
    () => company('staff', { id: driver.id, branchIds: [], active: false, reason: 'Shift change' }),
    /Reassign/,
  )
  company('staff', {
    id: fleet.id,
    version: fleet.version,
    branchIds: [],
    active: false,
    reason: 'End of contract',
  })
  assert.equal(fleet.active, false)
  assert.throws(() => actor(fleet)('unit', s.units[0]), /Sign in/)
})

test('Approval and commission changes affect only prospective bookings', () => {
  const { s, company, yard, platform } = fixture()
  const old = s.bookings.find((b: any) => b.id === s.damageId)
  const snapshot = structuredClone(old.quote)
  const plan = {
    vendorId: 'canyon',
    start: s.start,
    end: s.end,
    mode: 'delivery',
    address: 'Austin, TX',
    items: [{ listingId: 'mini-excavator', qty: 1 }],
  }
  assert.throws(() => company('commission', { commission: 99, reason: 'Override' }), /permission/)
  assert.throws(
    () => yard('vendorStatus', { id: 'canyon', status: 'suspended', reason: 'Override' }),
    /permission/,
  )
  assert.throws(() => platform('commission', { commission: 20 }), /reason/)
  platform('commission', { commission: 15, reason: 'New fee schedule' })
  assert.equal(price(s, plan).quote.commission, 5400)
  platform('vendorStatus', { id: 'canyon', status: 'suspended', reason: 'Pending review' })
  assert.throws(() => price(s, plan), /approved/)
  assert.deepEqual(old.quote, snapshot)
  assert.equal(old.status, 'collected')
  assert.equal(s.audits[0].ref, 'canyon')
})

test('Business policy and branch closures are retained with version history', () => {
  const { s, company, platform } = fixture()
  const v = s.vendors.find((v: any) => v.id === 'canyon')
  const terms = 'Collect at designated loading bay'
  company('vendor', { ...v, terms })
  assert.equal(v.policyVersion, 2)
  assert.equal(v.terms, terms)
  const b = s.branches[0]
  const next = { ...b, closed: ['2026-07-04'] }
  company('branch', next)
  assert.deepEqual(b.closed, next.closed)
  assert.throws(() => company('branch', { ...b, close: 5 }), /closing hour/)
  assert.throws(() => company('branch', { ...b, closed: ['2026-02-30'] }), /YYYY/)
  platform('category', { name: 'Saws' })
  assert.ok(s.categories.includes('Saws'))
  assert.throws(() => platform('category', { name: 'Excavators', remove: true }), /in use/)
  platform('category', { name: 'Saws', remove: true })
  assert.equal(s.categories.includes('Saws'), false)
})
