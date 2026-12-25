import { check, requireRole, dt, iso } from './util.js'
import { z } from 'zod'
import { unitIds } from './availability.js'
export function page(rows: any[], query: any) {
  const { page, limit } = z
    .object({
      page: z.coerce.number().int().positive().max(100000).default(1),
      limit: z.coerce.number().int().min(1).max(100).default(25),
    })
    .parse(query)
  return { page, limit, total: rows.length, items: rows.slice((page - 1) * limit, page * limit) }
}
export function report(v: any, query: any) {
  requireRole(v.me, 'owner', 'admin', 'fleet')
  const { from, to, branchId } = z
    .object({ from: z.iso.date(), to: z.iso.date(), branchId: z.string().optional() })
    .parse(query)
  const start = dt(from).startOf('day').toMillis(),
    end = dt(to).plus({ days: 1 }).startOf('day').toMillis()
  check(end > start, 'Select dates in order.')
  const scoped = (r: any) => !branchId || r.branchId === branchId
  const rows = v.bookings.filter(
    (b: any) =>
      scoped(b) &&
      Date.parse(b.start) >= start &&
      Date.parse(b.start) < end &&
      !['hold', 'expired', 'failed', 'rejected', 'pending'].includes(b.status),
  )
  const sum = (k: string) => rows.reduce((n: number, x: any) => n + x[k], 0)
  const days = (a: string, b: string) =>
    Math.max(0, Math.min(end, Date.parse(b)) - Math.max(start, Date.parse(a))) / 86400000
  const units = v.units.filter((x: any) => scoped(x) && x.status !== 'retired')
  const downtime = v.maintenance.reduce(
    (sum: number, m: any) =>
      sum +
      (units.some((x: any) => x.id === m.unitId)
        ? days(m.start, m.finishedAt && m.finishedAt < m.end ? m.finishedAt : m.end)
        : 0),
    0,
  )
  const capacity = ((end - start) / 86400000) * units.length - downtime
  const bookedDays = v.bookings
    .filter(
      (b: any) =>
        !['hold', 'expired', 'failed', 'cancelled', 'no_show', 'rejected', 'pending'].includes(b.status),
    )
    .reduce(
      (sum: number, b: any) =>
        sum + days(b.start, b.end) * unitIds(b).filter((id) => units.some((x: any) => x.id === id)).length,
      0,
    )
  const searches = new Set(
    v.searches
      .filter((r: any) => scoped(r) && Date.parse(r.at) >= start && Date.parse(r.at) < end)
      .map((r: any) => r.id),
  ).size
  const counts = {
    from,
    to,
    branchId,
    searches,
    bookings: rows.length,
    bookedDays,
    utilization: capacity > 0 ? bookedDays / capacity : null,
    conversion: searches ? rows.length / searches : null,
    overdue: rows.filter((b: any) => b.overdue).length,
    active: rows.filter((b: any) => ['active', 'collecting'].includes(b.status)).length,
    cancellations: rows.filter((b: any) => ['cancelled', 'no_show'].includes(b.status)).length,
  }
  const money =
    v.me.role === 'fleet'
      ? {}
      : {
          revenue: sum('captured') - sum('refund') + sum('damage'),
          commission: sum('fee'),
          vendorNet: sum('net'),
          damage: sum('damage'),
          refunds: sum('refund'),
          deposits: sum('held'),
          available: rows
            .filter((b: any) => ['available', 'failed'].includes(b.payout) && !b.refundBlocked)
            .reduce((n: number, b: any) => n + b.net, 0),
        }
  return {
    ...counts,
    ...money,
    records: page(
      rows.map((b: any) => b.id),
      query,
    ),
  }
}
