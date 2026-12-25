import {
  id,
  dt,
  iso,
  get,
  requireRole,
  check,
  audit,
  broadcast,
  reason,
  cents,
  photos,
  refreshCode,
  codeFor,
  branchOK,
  notify,
  demo,
} from './util.js'
import { price, free, unitIds, inUse, live } from './availability.js'
import { reserve } from './seed.js'
import { cancellation, pay, entry, release, close, event, refund, amend } from './money.js'
export function canRead(s: any, u: any, b: any) {
  return (
    u &&
    (u.role === 'admin' ||
      u.id === b.renterId ||
      (u.role === 'driver' && u.id === b.driverId && b.vendorId === u.vendorId && branchOK(u, b.branchId)) ||
      (['fleet', 'owner'].includes(u.role) && u.vendorId === b.vendorId && branchOK(u, b.branchId)) ||
      (u.role === 'support' &&
        [...s.disputes, ...s.threads].some((t) => t.bookingId === b.id && t.supportId === u.id)))
  )
}
function log(s: any, b: any, u: any, text: string) {
  b.version++
  b.timeline.push({ at: s.now, actor: u?.name || 'System', text })
  audit(s, u, text, b.id)
  broadcast(s, b, text, b.id + ' · ' + b.items[0].title)
}
export function due(s: any) {
  let changed = false
  for (const b of s.bookings) {
    if (!live(b)) continue
    if (
      ['hold', 'pending'].includes(b.status) &&
      (Date.parse(b.expiresAt) <= Date.now() || b.businessExpiry <= s.now)
    ) {
      b.status = 'expired'
      b.payment = 'unpaid'
      log(s, b, null, 'Reservation expired')
      changed = true
      continue
    }
    if (inUse(b) && b.status !== 'collected' && b.end < s.now && !b.overdue) {
      b.overdue = true
      b.lateProposal = Math.min(
        b.held,
        Math.ceil((Date.parse(s.now) - Date.parse(b.end)) / 3600000) *
          get(s.listings, b.items[0].listingId).hourly,
      )
      log(s, b, null, 'Overdue return · late fee proposed for review')
      changed = true
    }
    for (const [field, time, label] of [
      ['dispatchReminder', b.start, 'Upcoming handover'],
      ['returnReminder', b.end, 'Upcoming return'],
    ]) {
      if (
        !b[field] &&
        (field === 'dispatchReminder' ? ['confirmed', 'ready'] : ['active']).includes(b.status) &&
        time >= s.now &&
        Date.parse(time) - Date.parse(s.now) <= 86400000
      ) {
        broadcast(s, b, label)
        b[field] = true
        changed = true
      }
    }
  }
  return changed
}
function inspect(s: any, b: any, p: any) {
  photos(p.photos)
  check(
    p.ack === true &&
      Array.isArray(p.checklist) &&
      p.checklist.length > 0 &&
      p.checklist.every((x: any) => typeof x === 'string'),
    'Confirm the checklist and acknowledgement.',
  )
  const ids = unitIds(b)
  const readings = ids.map((key) => {
    const unit = get(s.units, key),
      r = p.readings?.find((x: any) => x.unitId === key) || (ids.length === 1 ? p : null)
    check(r && r.serial === unit.serial, 'Verify the serial on every assigned machine.')
    check(
      Number.isFinite(r.hours) && r.hours >= unit.hours && r.hours < 1e7,
      'Meter reading must be at least ' + unit.hours + ' hours.',
    )
    check(
      Number.isFinite(r.fuel) &&
        r.fuel >= 0 &&
        r.fuel <= 100 &&
        typeof r.condition === 'string' &&
        r.condition,
      'Supply condition and a valid fuel level.',
    )
    const update = { hours: r.hours, fuel: r.fuel, condition: r.condition }
    Object.assign(unit, update)
    return { ...update, unitId: key, serial: r.serial }
  })
  return {
    at: s.now,
    ...readings[0],
    readings,
    notes: String(p.notes || ''),
    photos: p.photos,
    ack: true,
    checklist: p.checklist,
  }
}
function dispatchable(s: any, b: any) {
  for (const key of unitIds(b)) {
    const x = get(s.units, key)
    check(
      free(s, x, b.occupiedStart, b.occupiedEnd, b.id) &&
        !s.bookings.some((o: any) => o.id !== b.id && inUse(o) && unitIds(o).includes(key)),
      'Machine is in service or still on hire. Reassign before dispatch.',
      409,
    )
  }
}
export function changeOffer(s: any, u: any, p: any) {
  const b = get(s.bookings, p.id)
  check(
    b.renterId === u?.id && ['confirmed', 'active'].includes(b.status),
    'This rental cannot be changed.',
    403,
  )
  const next = price(s, { ...b, start: p.start, end: p.end }, b)
  check(
    b.status !== 'active' || (next.start === b.start && next.end > b.end),
    'Only extensions are allowed once the hire starts.',
  )
  return next
}
export function hire(s: any, u: any, a: string, p: any) {
  if (a === 'hold') {
    requireRole(u, 'renter')
    check(
      s.bookings.filter((b: any) => b.renterId === u.id && b.status === 'hold').length < 10,
      'Finish an existing checkout first.',
    )
    const b = reserve(s, u, p)
    if (u.email === 'jamie@rentora.test' && p.items[0].listingId === 'mini-excavator') s.tourBookingId = b.id
    return { id: b.id }
  }
  if (a === 'moderate' || a === 'reply') {
    const r = get(s.reviews, p.id)
    if (a === 'moderate') {
      requireRole(u, 'support', 'admin')
      r.reason = reason(p)
      r.hidden = !!p.hidden
    } else {
      requireRole(u, 'owner')
      check(u.vendorId === r.vendorId && p.text?.trim(), 'Reply to your own reviews only.', 403)
      r.reply = p.text.trim()
    }
    audit(s, u, a, r.id, r.reason)
    return { ok: true }
  }
  const b = get(s.bookings, p.id)
  check(canRead(s, u, b), 'You do not have access to this rental.', 403)
  const yard = () => requireRole(u, 'owner', 'fleet'),
    renter = () => requireRole(u, 'renter')
  const status = (...allowed: string[]) =>
    check(
      allowed.includes(b.status),
      'This action is unavailable while the booking is ' + b.status + '. Refresh for the next step.',
      409,
    )
  const stop = () => (b.mode === 'delivery' ? requireRole(u, 'driver') : yard())
  const ready = () => {
    b.status = 'ready'
    b.accepted = false
    b.route = 0
    refreshCode(b)
  }
  const dispute = s.disputes.find((d: any) => d.bookingId === b.id)
  if (p.version !== undefined) check(b.version === p.version, 'This rental changed. Refresh and retry.', 409)
  let title = ''
  switch (a) {
    case 'pay':
      renter()
      if (b.payment === 'paid' || b.status === 'pending') return { id: b.id, status: b.status }
      status('hold')
      check(p.terms === true, 'Accept the rental terms before payment.')
      check(
        get(s.vendors, b.vendorId).status === 'approved' &&
          b.items.every((r: any) => get(s.listings, r.listingId).status === 'approved'),
        'Sales have been paused by this company.',
      )
      b.termsAt = s.now
      if (b.quote.instant) {
        pay(s, b, p.scenario)
        title = b.reason || 'Booking confirmed'
      } else {
        b.status = 'pending'
        b.payment = 'pending'
        b.scenario = p.scenario || 'success'
        const ttl = Math.min(Date.parse(b.start) - Date.parse(s.now), 86400000)
        b.expiresAt = new Date(Date.now() + ttl).toISOString()
        b.businessExpiry = iso(dt(s.now).plus({ milliseconds: ttl }))
        title = 'Booking request submitted'
      }
      if (b.status !== 'failed') u.cart = u.cart.filter((x: any) => x.vendorId !== b.vendorId)
      break
    case 'approve':
      yard()
      status('pending')
      check(
        get(s.vendors, b.vendorId).status === 'approved' &&
          b.items.every((r: any) => get(s.listings, r.listingId).status === 'approved'),
        'Company or listing suspended.',
      )
      pay(s, b, b.scenario || p.scenario)
      title = b.reason || 'Booking approved and paid'
      break
    case 'reject':
      yard()
      status('pending')
      b.status = 'rejected'
      b.reason = reason(p)
      b.payment = 'unpaid'
      title = 'Request declined · ' + b.reason
      break
    case 'noShow':
    case 'cancel': {
      requireRole(u, 'owner', 'fleet', 'renter')
      status('hold', 'pending', 'confirmed', 'ready')
      if (a === 'noShow') {
        yard()
        check(s.now >= b.start, 'The scheduled pickup time has not arrived.')
      }
      const x = cancellation(s, b, u.role !== 'renter', a === 'noShow')
      const fee = Math.round((x.retained * b.quote.percent) / 100)
      refund(s, b, x.refund, b.fee - fee)
      release(s, b)
      b.status = a === 'cancel' ? 'cancelled' : 'no_show'
      if (!b.captured) b.payment = 'unpaid'
      if (b.net) b.payout = 'available'
      b.reason = reason(p)
      title = 'Reservation closed · ' + b.reason
      break
    }
    case 'change': {
      renter()
      const offer = changeOffer(s, u, p)
      amend(s, b, offer, p.scenario)
      b.overdue = false
      b.returnReminder = false
      b.dispatchReminder = false
      b.lateProposal = 0
      title = 'Rental dates and charges updated'
      break
    }
    case 'reassign': {
      yard()
      status('confirmed', 'ready')
      const item = b.items.find((i: any) => i.unitIds.includes(p.unitId)),
        x = get(s.units, p.replacementId)
      check(
        item &&
          x.vendorId === b.vendorId &&
          x.listingId === item.listingId &&
          !unitIds(b).includes(x.id) &&
          free(s, x, b.occupiedStart, b.occupiedEnd),
        'Choose a different available unit of this model.',
        409,
      )
      if (p.preview) return { ok: true, available: true }
      item.unitIds[item.unitIds.indexOf(p.unitId)] = x.id
      b.status = 'confirmed'
      b.before = null
      b.exception = ''
      title = 'Replaced ' + p.unitId + ' with ' + x.code
      break
    }
    case 'prepare':
      yard()
      status('confirmed')
      dispatchable(s, b)
      b.before = inspect(s, b, p)
      ready()
      title = 'Equipment ready'
      break
    case 'assign': {
      yard()
      status('ready', 'confirmed', 'active')
      const driver = get(s.users, p.driverId)
      check(
        b.mode === 'delivery' &&
          driver.vendorId === b.vendorId &&
          driver.active &&
          driver.role === 'driver' &&
          branchOK(driver, b.branchId),
        'Choose an authorised driver.',
      )
      check(
        !s.bookings.some(
          (x: any) =>
            x.id !== b.id &&
            live(x) &&
            x.driverId === driver.id &&
            [x.start, x.end].some((t) => [b.start, b.end].includes(t)),
        ),
        'Driver has a conflicting stop.',
        409,
      )
      b.driverId = driver.id
      b.accepted = false
      title = 'Assigned to ' + driver.name
      break
    }
    case 'accept':
      requireRole(u, 'driver')
      status('ready', 'active')
      b.accepted = true
      title = 'Driver accepted the stop'
      break
    case 'start':
      requireRole(u, 'driver')
      status('ready')
      check(b.accepted, 'Accept the stop first.')
      check(s.now >= b.occupiedStart, 'Advance the demo clock to delivery first.')
      dispatchable(s, b)
      b.status = 'en_route'
      b.route = 10
      title = 'Driver on the way'
      break
    case 'route':
      requireRole(u, 'driver')
      status('en_route', 'collecting')
      check(Number.isFinite(p.route) && p.route >= 0 && p.route <= 100, 'Choose a route progress percentage.')
      b.route = p.route
      return { ok: true }
    case 'arrive':
      requireRole(u, 'driver')
      status('en_route')
      b.status = 'arrived'
      b.route = 100
      title = 'Driver arrived'
      break
    case 'failStop':
      requireRole(u, 'driver')
      status('ready', 'en_route', 'arrived', 'collecting')
      b.exception = reason(p)
      if (b.status === 'collecting') b.status = 'active'
      else ready()
      title = 'Stop needs attention · ' + b.exception
      break
    case 'code':
      renter()
      status('ready', 'en_route', 'arrived')
      refreshCode(b)
      title = 'Handover code refreshed'
      break
    case 'handover':
      stop()
      status(b.mode === 'delivery' ? 'arrived' : 'ready')
      check(s.now >= b.occupiedStart, 'Advance to the pickup window first.')
      dispatchable(s, b)
      check(
        b.attempts < 5 && Date.parse(b.codeExpires) > Date.now(),
        'Ask the renter for a fresh handover code.',
      )
      if (String(p.code) !== codeFor(b)) {
        b.attempts++
        audit(s, u, 'Incorrect handover code', b.id)
        return { error: 'Incorrect code. Ask the renter to verify it.', statusCode: 400 }
      }
      b.proof = inspect(s, b, p)
      b.status = 'delivered'
      b.exception = ''
      title = 'Handover recorded · awaiting renter acknowledgement'
      break
    case 'acknowledge':
      renter()
      status('delivered')
      b.status = 'active'
      b.ackAt = s.now
      title = 'Receipt confirmed · rental active'
      break
    case 'collectStart':
      requireRole(u, 'driver')
      status('active')
      b.status = 'collecting'
      b.route = 0
      title = 'Driver collecting equipment'
      break
    case 'collect':
      stop()
      status(b.mode === 'delivery' ? 'collecting' : 'active')
      b.collection = inspect(s, b, p)
      b.status = 'collected'
      b.route = 100
      b.overdue = false
      title = 'Equipment checked in · inspection due'
      break
    case 'inspect': {
      yard()
      status('collected')
      b.after = inspect(s, b, p)
      const amount = cents(p.amount ?? 0)
      for (const unitId of unitIds(b))
        get(s.units, unitId).readyAt = iso(dt(s.now).plus({ hours: b.turnaround }))
      if (!amount) {
        close(s, b)
        title = 'Inspection cleared · deposit released'
        break
      }
      check(amount <= b.held, 'Claim cannot exceed the available hold.')
      const items = p.items?.length ? p.items : [{ name: reason(p), amount }]
      check(
        items.every((i: any) => i.name?.trim()) &&
          items.reduce((acc: number, i: any) => acc + cents(i.amount, 1), 0) === amount,
        'Itemised claim total must match the amount.',
      )
      const supportId = s.users.find((x: any) => x.role === 'support' && x.active)?.id
      s.disputes.unshift({
        id: id(),
        bookingId: b.id,
        vendorId: b.vendorId,
        renterId: b.renterId,
        supportId,
        reason: reason(p),
        amount,
        photos: p.photos,
        items,
        status: 'open',
        comments: [],
        at: s.now,
      })
      b.status = 'disputed'
      title = 'Damage claim opened · funds frozen'
      notify(s, supportId, title, p.reason, b.id)
      for (const key of unitIds(b)) {
        const x = get(s.units, key)
        x.status = 'service'
        for (const next of s.bookings.filter(
          (z: any) => z.id !== b.id && live(z) && unitIds(z).includes(key),
        )) {
          next.exception = 'Unit in service · reassign before dispatch'
          broadcast(s, next, 'Replacement required')
        }
      }
      break
    }
    case 'comment':
    case 'challenge':
    case 'escalate':
    case 'recommend':
    case 'resolve':
    case 'withdraw': {
      status('disputed')
      check(dispute, 'Case not found.', 404)
      requireRole(u, 'owner', 'fleet', 'admin', 'support', 'renter')
      if (a === 'challenge') {
        renter()
        dispute.status = 'challenged'
      }
      if (a === 'escalate' || a === 'recommend') {
        requireRole(u, 'support', 'admin')
        dispute.status = 'escalated'
        if (a === 'recommend') {
          check(cents(p.amount) <= dispute.amount, 'Recommendation cannot exceed the claim.')
          dispute.recommendation = p.amount
        }
      }
      if (a === 'withdraw' || a === 'resolve') {
        if (a === 'resolve') {
          requireRole(u, 'admin')
          check(cents(p.amount) <= dispute.amount, 'Resolution exceeds the claim.')
          check(
            ['challenged', 'escalated'].includes(dispute.status),
            'Allow the renter to respond or support to escalate first.',
          )
        } else yard()
        dispute.status = a === 'withdraw' ? 'withdrawn' : 'resolved'
        dispute.resolution = a === 'withdraw' ? 0 : p.amount
        close(s, b, dispute.resolution)
      }
      if (p.internal) requireRole(u, 'admin', 'support')
      if (p.photos?.length) photos(p.photos)
      const text = a === 'withdraw' ? 'Claim withdrawn' : String(p.text || reason(p)).trim()
      check(text, 'Add a case comment.')
      dispute.comments.push({
        at: s.now,
        actor: u.name,
        text,
        internal: !!p.internal,
        photos: p.photos || [],
      })
      if (p.internal) {
        audit(s, u, 'Internal case note', b.id)
        return { ok: true }
      }
      title = 'Case updated · ' + dispute.status
      break
    }
    case 'review':
      renter()
      status('completed')
      check(
        Number.isInteger(p.rating) && p.rating >= 1 && p.rating <= 5 && p.text?.trim(),
        'Add a rating and review.',
      )
      check(!s.reviews.some((x: any) => x.bookingId === b.id), 'This rental has already been reviewed.', 409)
      s.reviews.unshift({
        id: id(),
        bookingId: b.id,
        vendorId: b.vendorId,
        renterId: u.id,
        listingId: b.items[0].listingId,
        name: u.name,
        rating: p.rating,
        text: p.text,
        hidden: false,
        at: s.now,
      })
      title = 'Review published'
      break
    case 'refund': {
      requireRole(u, 'owner', 'admin')
      status('completed', 'confirmed', 'ready')
      check(b.payout !== 'paid', 'Already paid out.')
      const n = cents(p.amount, 1)
      if (p.scenario === 'failure') {
        event(s, b, 'refund failed', n)
        title = 'Refund failed · ' + reason(p)
        b.refundBlocked = true
        break
      }
      refund(s, b, n, Math.max(0, n - b.net))
      b.refundBlocked = false
      title = 'Refund issued · ' + reason(p)
      break
    }
    case 'payout':
      requireRole(u, 'owner', 'admin')
      status('completed', 'cancelled', 'no_show')
      if (b.payout === 'paid') return { ok: true }
      check(
        ['available', 'failed'].includes(b.payout) && !b.refundBlocked && b.net > 0,
        'Funds are not available.',
      )
      if (p.scenario === 'failure') {
        b.payout = 'failed'
        event(s, b, 'payout failed', b.net)
        title = 'Payout failed · ' + reason(p)
        break
      }
      entry(s, b, 'payout', b.net, 'vendor payable', 'cash')
      event(s, b, 'payout', b.net)
      b.payout = 'paid'
      b.paidAt = s.now
      title = 'Payout complete · ' + reason(p)
      break
    case 'simulate':
      check(demo, 'Disabled.', 403)
      requireRole(u, 'owner', 'admin', 'renter')
      if (p.scenario === 'late') {
        status('expired', 'failed', 'cancelled')
        if (event(s, b, 'late capture', b.quote.total, 'late-' + b.id)) {
          entry(s, b, 'late capture', b.quote.total, 'cash', 'clearing')
          entry(s, b, 'late reversal', b.quote.total, 'clearing', 'cash')
          event(s, b, 'reversal', b.quote.total)
        }
        title = 'Late payment reversed'
      } else {
        const prior = s.events.find((x: any) => x.bookingId === b.id)
        check(prior, 'No event to replay.')
        event(s, b, prior.type, prior.amount, prior.id)
        title = 'Duplicate event ignored'
      }
      break
    default:
      check(false, 'Unknown operation.', 404)
  }
  log(s, b, u, title)
  return { id: b.id, status: b.status }
}
