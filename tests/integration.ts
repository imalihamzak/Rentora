import assert from 'node:assert/strict'
import { testDatabase } from './db.js'
const drop = testDatabase()
const db = await import('../apps/api/src/db.js')
const { createApp } = await import('../apps/api/src/app.js')
const { send, maintain } = await import('../apps/worker/src/jobs.js')
await db.connect()
await db.initialize()
const server = createApp().listen(0, '127.0.0.1')
await new Promise((r) => server.once('listening', r))
const base = 'http://127.0.0.1:' + (server.address() as any).port + '/api/v1'
function client() {
  let cookie = ''
  async function call(path: string, p?: any, status = 200, key = crypto.randomUUID() as string) {
    const r = await fetch(base + path, {
      headers: {
        Cookie: cookie,
        'X-Requested-With': 'Rentora',
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      },
      method: p ? 'POST' : 'GET',
      body: p ? JSON.stringify(p) : undefined,
    })
    if (r.headers.get('set-cookie')) cookie = r.headers.get('set-cookie')!.split(';')[0]
    if (r.status !== status && status !== 0)
      throw Error(path + ' expected ' + status + ' got ' + r.status + ' ' + (await r.text()).slice(0, 220))
    if (status === 0) return r.status
    if (!r.headers.get('content-type')?.includes('json')) return Buffer.from(await r.arrayBuffer())
    return (await r.json()) as any
  }
  const act = (a: string, p: any = {}, status = 200, key?: string) => call('/actions/' + a, p, status, key)
  const state = () => call('/state')
  const role = (email: string) => act('switch', { email })
  return { act, state, role, call, getCookie: () => cookie }
}
const tester = client(),
  { act, state, role, call } = tester,
  other = client()
const renter = 'jamie@rentora.test',
  fleet = 'fleet@canyon.test',
  owner = 'owner@canyon.test',
  driver = 'driver@canyon.test',
  admin = 'admin@rentora.test',
  support = 'support@rentora.test',
  alt = 'taylor@rentora.test'
const booking = (s: any, id: string) => s.bookings.find((b: any) => b.id === id)
try {
  const initial = await state(),
    isolated = await other.state()
  assert.notEqual(initial.id, isolated.id)
  assert.equal(initial.bookings.length, 0)
  for (const email of [
    renter,
    fleet,
    owner,
    driver,
    admin,
    support,
    alt,
    'owner@oakline.test',
    'owner@lonestar.test',
    'fleet@oakline.test',
    'driver2@canyon.test',
  ]) {
    const x = await act('login', { email, password: 'Rentora-Demo-2026!' })
    const v = await state()
    assert.equal(v.me.email, email)
    assert.ok(v.bookings.length)
    assert.ok(!('hash' in v.me))
    if (v.me.role === 'driver')
      assert.ok(v.bookings.every((b: any) => b.driverId === v.me.id && !('net' in b)))
    if (v.me.role === 'owner') assert.ok(v.bookings.every((b: any) => b.vendorId === v.me.vendorId))
  }
  console.log('PASS 11 login accounts, tenant, driver and guest boundaries')
  await role(renter)
  const { start, end, damageId } = await state()
  const q = {
    mode: 'delivery',
    address: '124 Barton Springs Rd, Austin, TX',
    items: [{ listingId: 'mini-excavator', qty: 1 }],
    start,
    end,
    vendorId: 'canyon',
  }
  assert.equal((await call('/quote', q)).total, 44000)
  const invite = await act('invite', { email: alt })
  const second = client()
  await second.state()
  const token = new URL(invite.url, 'http://localhost').searchParams.get('token')
  await second.act('join', { token })
  await other.act('join', { token }, 410)
  await second.role(alt).then(
    () => assert.fail(),
    () => {},
  )
  await act('hold', { ...q, items: [...q.items, { listingId: initial.listings[3].id, qty: 4 }] }, 409)
  assert.equal(await db.Slot.countDocuments({ space: initial.id, unit: 'CYN-ME-014' }), 0)
  const finalUnit = { ...q, vendorId: 'lonestar', items: [{ listingId: initial.listings[23].id, qty: 1 }] }
  const race = await Promise.all([act('hold', finalUnit, 0), second.act('hold', finalUnit, 0)])
  assert.deepEqual(race.sort(), [200, 409])
  console.log('PASS single-use invite, transactional race on final unit', race)
  await act('clock', { to: 'hour' })
  const winner = (await state()).bookings.some((b: any) => b.status === 'expired') ? tester : second
  const expired = (await winner.state()).bookings.find((b: any) => b.status === 'expired')
  assert.ok(expired)
  const fresh = await second.act('hold', finalUnit)
  await winner.act('simulate', { id: expired.id, scenario: 'late' })
  assert.equal(booking(await second.state(), fresh.id).status, 'hold')
  const { id } = await act('hold', q)
  assert.equal(
    (await act('pay', { id, terms: true, scenario: 'duplicate' }, 200, 'same')).status,
    'confirmed',
  )
  await act('pay', { id, terms: true }, 200, 'same')
  let b = booking(await state(), id)
  assert.equal(b.captured, 44000)
  assert.equal(b.held, 30000)
  assert.equal((await call('/doc/' + id + '/invoice')).slice(0, 4).toString(), '%PDF')
  await second.call('/doc/' + id + '/invoice', undefined, 403)
  await second.act('cancel', { id, reason: 'no access' }, 403)
  const form = new FormData()
  const pixel = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
    'base64',
  )
  form.set('file', new Blob([pixel], { type: 'image/png' }), 'sample.png')
  const upload = await fetch(base + '/upload', {
    method: 'POST',
    headers: { Cookie: tester.getCookie(), 'X-Requested-With': 'Rentora' },
    body: form,
  })
  assert.equal(upload.status, 200)
  const media = (await upload.json()).url
  await act('message', { bookingId: id, text: 'Sample jobsite photo', files: [media] })
  await second.call(media.slice(7), undefined, 403)
  await role('owner@oakline.test')
  await call(media.slice(7), undefined, 403)
  assert.equal(booking(await state(), id), undefined)
  await call('/doc/' + id + '/statement', undefined, 403)
  await role(owner)
  await act('payout', { id, reason: 'pre-inspection' }, 409)
  assert.equal((await call(media.slice(7))).slice(0, 4).toString(), 'RIFF')
  const report = await call('/reports?from=2026-04-13&to=2026-04-13')
  assert.ok(report.records.items.includes(id))
  assert.equal(report.commission + report.vendorNet, report.revenue)
  console.log('PASS private upload/transcode, chat attachment scope and report reconciliation')
  const driverId = (await state()).users.find((x: any) => x.email === driver).id
  await role(fleet)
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
  await act('prepare', { ...inspection, photos: [] }, 400)
  await act('prepare', inspection)
  await act('assign', { id, driverId })
  await act('clock', { id, to: 'delivery' })
  await role(driver)
  await act('accept', { id })
  await act('start', { id })
  await act('arrive', { id })
  await act('handover', { ...inspection, code: '000000' }, 400)
  await role(renter)
  const code = booking(await state(), id).code
  await role(driver)
  await act('handover', { ...inspection, code })
  await role(renter)
  await act('acknowledge', { id })
  await act('clock', { id, to: 'collection' })
  await role(driver)
  await act('collectStart', { id })
  await act('collect', { ...inspection, serial: 'wrong' }, 400)
  await act('collect', { ...inspection, hours: 130, fuel: 70 })
  await role(fleet)
  await act('inspect', { ...inspection, hours: 130, fuel: 70 })
  await act('inspect', { ...inspection, hours: 130, fuel: 70 }, 409)
  await role(owner)
  await act('payout', { id, scenario: 'failure', reason: 'simulate' })
  await act('payout', { id, reason: 'retry' })
  await act('payout', { id, reason: 'retry' })
  const cleared = await state()
  b = booking(cleared, id)
  assert.deepEqual(
    [b.status, b.captured, b.held, b.released, b.net, b.fee, b.payout],
    ['completed', 44000, 0, 30000, 40400, 3600, 'paid'],
  )
  for (const type of ['capture', 'release', 'payout'])
    assert.equal(cleared.ledger.filter((l: any) => l.bookingId === id && l.type === type).length, 1)
  assert.match((await call('/export.csv')).toString(), /40400/)
  await role(renter)
  await act('review', { id, rating: 5, text: 'Fast pickup.' })
  await act('review', { id, rating: 5, text: 'Duplicate' }, 409)
  await act('message', { bookingId: id, text: 'Where is my receipt?', files: [] })
  await db.initialize()
  assert.equal(booking(await state(), id).status, 'completed')
  console.log('PASS hire, inspection, release, documents, duplicate payment, payout retry and review')
  await role(fleet)
  await act('inspect', {
    ...inspection,
    serial: 'TX-73107',
    id: damageId,
    hours: 130,
    amount: 12000,
    reason: 'Cracked side panel',
    photos: ['/api/v1/sample/4.svg'],
  })
  await role(owner)
  await act('resolve', { id: damageId, reason: 'self award', amount: 12000 }, 403)
  await role(renter)
  await act('challenge', { id: damageId, text: 'Please review evidence.' })
  await role(support)
  await act('recommend', { id: damageId, amount: 7500, reason: 'Panel only' })
  await role(admin)
  await act('resolve', { id: damageId, amount: 7500, reason: 'Verified repair cost' })
  const damaged = booking(await state(), damageId)
  assert.deepEqual(
    [damaged.captured + damaged.damage, damaged.net, damaged.fee, damaged.released, damaged.held],
    [51500, 47900, 3600, 22500, 0],
  )
  assert.ok((await call('/doc/' + damageId + '/adjustment')).length > 200)
  console.log('PASS disputed $120 claim settled at $75, released $225, net $479, platform $36')
  await db.Job.updateOne({ status: 'pending' }, { $set: { status: 'leased', lease: new Date(0) } })
  assert.ok(await send())
  await maintain()
  assert.ok(await db.Job.countDocuments({ status: 'done' }))
  await role(owner)
  const staffId = (await state()).users.find((user: any) => user.role === 'fleet').id
  const staff = client()
  await staff.state()
  const invitation = await act('invite', { email: fleet })
  await staff.act('join', { token: new URL(invitation.url, 'http://localhost').searchParams.get('token') })
  await act('staff', { id: staffId, active: false, branchIds: [], reason: 'Access ended' })
  await staff.act('prepare', inspection, 401)
  await act('reset', { confirm: true })
  assert.notEqual((await state()).id, initial.id)
  assert.equal((await other.state()).id, isolated.id)
  console.log('PASS leased worker recovery, setup idempotence and isolated reset')
} finally {
  server.closeAllConnections()
  server.close()
  await drop(db.connection)
}
