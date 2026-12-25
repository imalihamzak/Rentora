import { basket } from '../../../packages/shared/src/index.js'
import { check, get, dt, iso } from './util.js'
import type { DateTime } from 'luxon'
export const live = (b: any) =>
  !['cancelled', 'expired', 'rejected', 'failed', 'completed', 'no_show'].includes(b.status)
export const inUse = (b: any) =>
  ['en_route', 'arrived', 'delivered', 'active', 'collecting', 'collected'].includes(b.status)
export const overlaps = (a: string, b: string, c: string, d: string) =>
  Date.parse(a) < Date.parse(d) && Date.parse(c) < Date.parse(b)
export const unitIds = (b: any): string[] => b.items.flatMap((x: any) => x.unitIds)
export function rate(l: { hourly: number; daily: number; weekly: number }, a: DateTime, z: DateTime) {
  const days = Math.floor(z.diff(a, 'days').days + 1e-9),
    weeks = Math.floor(days / 7),
    remainder = days % 7
  const hours = Math.round(z.diff(a.plus({ days }), 'hours').hours)
  const dayCost = Math.min(hours * l.hourly, l.daily)
  const useDay = hours > 0 && dayCost === l.daily
  const useWeek = remainder * l.daily + dayCost >= l.weekly
  const rental = weeks * l.weekly + Math.min(remainder * l.daily + dayCost, l.weekly)
  const rate = [
    [weeks + Number(useWeek), 'wk', l.weekly],
    [useWeek ? 0 : remainder + Number(useDay), 'day', l.daily],
    [useWeek || useDay ? 0 : hours, 'hr', l.hourly],
  ]
    .filter(([n]) => n)
    .map(([n, t, c]) => n + ' ' + t + ' × $' + (Number(c) / 100).toFixed(2))
    .join(' + ')
  return { rental, rate }
}
export function publicListing(s: any, l: any) {
  return l.status === 'approved' && s.vendors.some((v: any) => v.id === l.vendorId && v.status === 'approved')
}
export function free(s: any, x: any, a: string, z: string, except = '') {
  if (x.status !== 'active' || (x.readyAt && Date.parse(x.readyAt) > Date.parse(a))) return false
  if (
    s.maintenance.some(
      (m: any) => m.status !== 'completed' && m.unitId === x.id && overlaps(a, z, m.start, m.end),
    )
  )
    return false
  return !s.bookings.some(
    (b: any) =>
      b.id !== except &&
      live(b) &&
      unitIds(b).includes(x.id) &&
      (overlaps(a, z, b.occupiedStart, b.occupiedEnd) ||
        (inUse(b) && Date.parse(s.now) >= Date.parse(b.end))),
  )
}
export function distance(branch: any, address = '') {
  let lat = 30.267,
    lng = -97.743
  const loc = address.toLowerCase()
  if (/dallas|houston|san antonio|outside|out of|new york|california/.test(loc)) return 180
  if (/round rock|78664/.test(loc)) {
    lat = 30.51
    lng = -97.68
  }
  if (/pflugerville|78660/.test(loc)) {
    lat = 30.44
    lng = -97.62
  }
  if (/cedar park|78613/.test(loc)) {
    lat = 30.51
    lng = -97.82
  }
  if (/west/.test(loc)) {
    lat = 30.29
    lng = -97.817
  }
  if (/south|congress|78704|barton/.test(loc)) {
    lat = 30.24
    lng = -97.76
  }
  if (/east|78702/.test(loc)) {
    lat = 30.26
    lng = -97.7
  }
  if (/north|78758|domain/.test(loc)) {
    lat = 30.39
    lng = -97.72
  }
  if (/buda/.test(loc)) {
    lat = 30.09
    lng = -97.84
  }
  return Math.round(10 * Math.hypot((lat - branch.lat) * 69, (lng - branch.lng) * 59.5)) / 10
}
export function price(s: any, p: any, except?: any, preview = false) {
  const q = basket.parse(p)
  const a = dt(q.start),
    z = dt(q.end),
    now = dt(s.now)
  check(
    [a, z].every(
      (t) => t.isValid && !t.minute && !t.second && !t.millisecond && t.getPossibleOffsets().length === 1,
    ),
    'Choose a full, unambiguous hour in Austin.',
  )
  const duration = z.diff(a, 'hours').hours
  check(duration > 0 && duration <= 24 * 31 + 1, 'Choose a rental window from 1 hour to 31 days.')
  const start = iso(a),
    end = iso(z)
  const rows = q.items.map((x) => get(s.listings, x.listingId))
  check(new Set(rows.map((l) => l.id)).size === rows.length, 'Combine quantities for the same machine.')
  const vendorId = rows[0].vendorId,
    v = get(s.vendors, vendorId),
    branchId = rows[0].branchId
  check(
    v.status === 'approved' &&
      (!q.vendorId || q.vendorId === vendorId) &&
      rows.every((l) => l.vendorId === vendorId && l.status === 'approved'),
    'Select available equipment from one approved company.',
  )
  const prep = Math.max(...rows.map((l) => l.prep)),
    turnaround = Math.max(...rows.map((l) => l.turnaround))
  const occupiedStart = iso(a.minus({ hours: prep })),
    occupiedEnd = iso(z.plus({ hours: turnaround }))
  const other = s.bookings.filter((b: any) => b.id !== except?.id && b.vendorId === vendorId && live(b))
  const delivery = q.mode === 'delivery' ? v.delivery : 0
  if (q.mode === 'delivery') {
    check(
      preview ||
        (q.address.trim().length >= 4 &&
          /austin|pflugerville|round rock|cedar park|buda|78\d{3}/i.test(q.address)),
      'Choose a supported Austin-area address.',
    )
    for (const t of [start, end])
      check(
        other.filter((b: any) => b.mode === 'delivery' && (b.start === t || b.end === t)).length < v.capacity,
        'All delivery trucks are reserved at that time. Try an hour later.',
        409,
      )
  } else
    check(
      rows.every((l) => l.branchId === branchId),
      'Choose pickup items at one branch or select delivery.',
    )
  const items: any[] = []
  let rental = 0,
    addons = 0,
    extra = 0,
    deposit = 0
  const lines = rows.map((l, i) => {
    const x = q.items[i],
      branch = get(s.branches, l.branchId)
    check(l[q.mode] === true, 'This fulfilment option is unavailable.')
    check(duration >= l.minHours, 'Minimum rental is ' + l.minHours + ' hours.')
    check(
      (except && start === except.start) || a >= now.plus({ hours: Math.max(l.lead, l.prep) }),
      'Choose a later start to allow preparation time.',
    )
    check(z > now, 'The return must be in the future.')
    for (const d of [a, z])
      check(
        d.hour >= branch.open && d.hour <= branch.close && !branch.closed.includes(d.toISODate()),
        'Choose open hours (' + branch.open + ':00 to ' + branch.close + ':00).',
      )
    if (q.mode === 'delivery')
      check(distance(branch, q.address) <= v.radius, 'This address is outside the service area.')
    const old = except?.items.find((item: any) => item.listingId === l.id)?.unitIds
    const available = s.units.filter(
      (u: any) =>
        u.listingId === l.id &&
        u.branchId === l.branchId &&
        free(s, u, occupiedStart, occupiedEnd, except?.id),
    )
    check(
      available.length >= x.qty,
      'Only ' + available.length + ' available for this entire window. Try fewer units or different dates.',
      409,
    )
    if (old)
      check(
        old.every((k: string) => available.some((u: any) => u.id === k)),
        'The current machine has another commitment. Keep the original window.',
        409,
      )
    const units = old || available.slice(0, x.qty).map((u: any) => u.id)
    check(new Set(x.addons).size === x.addons.length, 'Choose each accessory once.')
    let acc = 0
    for (const name of x.addons) {
      const part = l.addons.find((r: any) => r.name === name)
      check(part, 'Accessory unavailable.')
      const taken = other
        .filter((b: any) => overlaps(occupiedStart, occupiedEnd, b.occupiedStart, b.occupiedEnd))
        .flatMap((b: any) => b.items)
        .filter((r: any) => r.listingId === l.id && r.addons.includes(name))
        .reduce((n: number, r: any) => n + r.qty, 0)
      check(taken + x.qty <= part.stock, 'Accessory is already booked.', 409)
      acc += part.price * x.qty
    }
    const cost = rate(l, a, z)
    rental += cost.rental * x.qty
    addons += acc
    extra += l.extra * x.qty
    deposit += l.deposit * x.qty
    items.push({ ...x, title: l.title, unitIds: units })
    return {
      title: l.title,
      listingId: l.id,
      qty: x.qty,
      available: available.length,
      rental: cost.rental * x.qty,
      rate: cost.rate,
      addons: acc,
      extra: l.extra * x.qty,
    }
  })
  const total = rental + addons + extra + 2 * delivery,
    percent = except?.quote.percent ?? s.commission,
    commission = Math.round((rental * percent) / 100)
  const quote = {
    lines,
    rental,
    addons,
    extra,
    delivery,
    collection: delivery,
    deposit,
    total,
    commission,
    net: total - commission,
    percent,
    instant: rows.every((l) => l.instant),
    terms: v.terms + ' ' + rows.map((l) => l.rules).join(' '),
    policyVersion: v.policyVersion,
    deadline: iso(a.minus({ hours: 24 })),
    start,
    end,
  }
  return { ...q, start, end, vendorId, branchId, occupiedStart, occupiedEnd, turnaround, items, quote }
}
export function availability(s: any, p: any) {
  const result: any = {}
  for (const l of s.listings.filter((l: any) => publicListing(s, l))) {
    const dist = distance(get(s.branches, l.branchId), p.address)
    try {
      const { quote } = price(
        s,
        {
          ...p,
          vendorId: l.vendorId,
          items: [{ listingId: l.id, qty: 1 }],
          mode: p.mode || (l.pickup ? 'pickup' : 'delivery'),
        },
        undefined,
        true,
      )
      result[l.id] = { distance: dist, available: quote.lines[0].available, price: quote.rental }
    } catch (e: any) {
      result[l.id] = { distance: dist, available: 0, price: 0, error: e.message }
    }
  }
  return result
}
