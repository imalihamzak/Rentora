import { canRead } from './hire.js'
import { profile } from './identity.js'
import { demo, codeFor, branchOK } from './util.js'
import { unitIds, publicListing, live } from './availability.js'
import { threadsFor } from './chat.js'
export function view(s: any, u: any, session: any) {
  const admin = u?.role === 'admin',
    support = u?.role === 'support',
    owner = u?.role === 'owner',
    fleet = u?.role === 'fleet',
    driver = u?.role === 'driver',
    finance = admin || owner,
    ops = owner || fleet
  const mine = (x: any) => !!u?.vendorId && x.vendorId === u.vendorId && branchOK(u, x.branchId)
  const bookings = s.bookings
    .filter((b: any) => canRead(s, u, b))
    .map((b: any) => {
      const { codeSalt, attempts, scenario, ...x } = b
      if (b.renterId === u.id && codeSalt && ['ready', 'en_route', 'arrived'].includes(b.status))
        x.code = codeFor(b)
      if (!finance) {
        delete x.fee
        delete x.net
        delete x.paidAt
        delete x.invoice
        delete x.history
        const { commission, net, percent, ...q } = x.quote
        x.quote = q
        if (driver) {
          x.quote = {}
          for (const k of [
            'held',
            'payment',
            'refund',
            'damage',
            'depositStatus',
            'captured',
            'released',
            'payout',
            'after',
          ])
            delete x[k]
        }
      }
      if (
        !driver &&
        live(b) &&
        !x.exception &&
        unitIds(b).some(
          (key) =>
            s.units.some((z: any) => z.id === key && z.status === 'service') ||
            s.bookings.some((o: any) => o.id !== b.id && o.overdue && unitIds(o).includes(key)),
        )
      )
        x.exception = 'Unit unavailable · reassignment needed'
      return x
    })
  const belongs = (x: any) => bookings.some((b: any) => b.id === x.bookingId)
  const allowed = new Set(bookings.flatMap(unitIds))
  const selected = s.bookings.find((b: any) => b.id === s.tourBookingId)
  const tourStatus =
    demo && selected && !session.locked
      ? {
          id: selected.id,
          status: selected.status,
          driverId: selected.driverId,
          accepted: selected.accepted,
          payout: selected.payout,
          reviewed: s.reviews.some((x: any) => x.bookingId === selected.id),
        }
      : undefined
  const users = s.users
    .filter(
      (x: any) =>
        admin || x.id === u?.id || (ops && x.vendorId === u.vendorId && (owner || x.role === 'driver')),
    )
    .map((x: any) => profile(x))
  const pub = s.vendors.filter(
    (v: any) =>
      admin ||
      v.status === 'approved' ||
      v.id === u?.vendorId ||
      bookings.some((b: any) => b.vendorId === v.id),
  )
  const { id, version, categories, now, start, end } = s
  return {
    id,
    version,
    categories,
    now,
    start,
    end,
    sampleMode: demo,
    demo: demo && !session.locked,
    me: u ? profile(u) : null,
    accounts:
      !demo || session.locked
        ? []
        : s.users
            .filter((x: any) => x.fixture && x.active)
            .map(({ id, name, email, role, vendorId }: any) => ({ id, name, email, role, vendorId })),
    tour: s.tour && !session.locked,
    tourBookingId: tourStatus?.id,
    tourStatus,
    damageId: bookings.some((b: any) => b.id === s.damageId) ? s.damageId : undefined,
    commission: finance ? s.commission : undefined,
    users,
    bookings,
    vendors: pub.map((v: any) => {
      if (admin || (v.id === u?.vendorId && owner)) return v
      const { document, reason, ...rest } = v
      return rest
    }),
    branches: s.branches.filter((x: any) => pub.some((v: any) => v.id === x.vendorId)),
    listings: s.listings.filter(
      (x: any) =>
        admin ||
        publicListing(s, x) ||
        (ops && mine(x)) ||
        bookings.some((b: any) => b.items.some((i: any) => i.listingId === x.id)),
    ),
    units: s.units
      .filter((x: any) => admin || (ops && mine(x)) || allowed.has(x.id))
      .map((x: any) => (admin || ops || driver ? x : { id: x.id, code: x.code, listingId: x.listingId })),
    maintenance: s.maintenance.filter(
      (x: any) =>
        admin || (ops && x.vendorId === u.vendorId && s.units.some((z: any) => z.id === x.unitId && mine(z))),
    ),
    reviews: s.reviews
      .filter((x: any) => !x.hidden || support || admin || x.renterId === u?.id)
      .map((x: any) => {
        if (admin || support || x.renterId === u?.id || (ops && mine(x))) return x
        const { bookingId, renterId, reason, ...r } = x
        return r
      }),
    disputes: driver
      ? []
      : s.disputes
          .filter(belongs)
          .map((d: any) => ({
            ...d,
            comments: d.comments.filter((c: any) => !c.internal || admin || support),
          })),
    threads: threadsFor(s, u),
    notifications: s.notifications.filter((x: any) => x.userId === u?.id),
    mail: s.mail.filter((x: any) => x.userId === u?.id),
    audits: admin ? s.audits : [],
    ledger: finance ? s.ledger.filter(belongs) : [],
    events: finance
      ? s.events.filter(belongs)
      : u?.role === 'renter'
        ? s.events.filter((x: any) => belongs(x) && !x.type.startsWith('payout'))
        : [],
    searches: s.searches.filter((x: any) => admin || (ops && mine(x))),
    jobs: admin ? s.jobs : [],
    cart: (u || session).cart || [],
    favorites: (u || session).favorites || [],
  }
}
