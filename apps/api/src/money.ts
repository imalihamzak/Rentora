import { check, id, dt, cents } from './util.js'
import { scenarios } from '../../../packages/shared/src/index.js'
import type { price } from './availability.js'
type Offer = ReturnType<typeof price>
type Quote = Offer['quote']
interface PaymentEvent {
  id: string
  bookingId: string
  type: string
  amount: number
  at: string
}
interface Posting extends PaymentEvent {
  debit: string
  credit: string
  vendorId: string
}
interface Journal {
  now: string
  ledger: Posting[]
  events: PaymentEvent[]
}
interface Settlement {
  id: string
  vendorId: string
  status: string
  payment: string
  depositStatus: string
  payout: string
  captured: number
  held: number
  released: number
  refund: number
  fee: number
  net: number
  damage: number
  quote: Quote
  history?: Quote[]
  reason?: string
  completedAt?: string
}

// Each journal row is a balanced two-account posting. Corrections append a reversing row.
export function entry(
  s: Journal,
  b: Settlement,
  type: string,
  amount: number,
  debit: string,
  credit: string,
) {
  if (!amount) return
  check(Number.isSafeInteger(amount) && amount > 0, 'Invalid journal amount.')
  s.ledger.unshift({
    id: id(),
    bookingId: b.id,
    vendorId: b.vendorId,
    at: s.now,
    type,
    amount,
    debit,
    credit,
  })
}
export function event(s: Journal, b: Settlement, type: string, amount: number, ref = id('evt_')) {
  if (s.events.some((e) => e.id === ref)) return false
  s.events.unshift({ id: ref, bookingId: b.id, type, amount, at: s.now })
  return true
}
export function release(s: Journal, b: Settlement) {
  if (!b.held) return
  event(s, b, 'release', b.held)
  entry(s, b, 'release', b.held, 'hold liability', 'authorisations')
  b.released += b.held
  b.held = 0
  b.depositStatus = b.damage ? 'adjusted' : 'released'
}
export function pay(s: Journal, b: Settlement, input: unknown) {
  const scenario = scenarios.parse(input),
    q = b.quote
  if (b.payment === 'paid') return
  check(['pending', 'hold'].includes(b.status), 'This reservation can no longer be paid.', 409)
  if (['decline', 'failure', 'timeout'].includes(scenario)) {
    event(s, b, scenario, q.total)
    b.payment = 'failed'
    b.status = 'failed'
    b.reason = 'Payment ' + scenario + '. Inventory released.'
    return
  }
  const ref = id('evt_')
  event(s, b, 'capture', q.total, ref)
  entry(s, b, 'capture', q.total, 'cash', 'vendor payable')
  b.captured = q.total
  if (scenario === 'duplicate') event(s, b, 'capture', q.total, ref)
  if (['late', 'authorization'].includes(scenario)) {
    event(s, b, scenario === 'late' ? 'late reversal' : 'authorisation failed', q.deposit)
    entry(s, b, 'reversal', q.total, 'vendor payable', 'cash')
    event(s, b, 'refund', q.total)
    b.refund = q.total
    b.payment = 'refunded'
    b.status = 'failed'
    b.reason = 'Charge reversed. No deposit was held.'
    return
  }
  event(s, b, 'authorisation', q.deposit)
  entry(s, b, 'authorise', q.deposit, 'authorisations', 'hold liability')
  entry(s, b, 'commission', q.commission, 'vendor payable', 'platform fees')
  Object.assign(b, {
    held: q.deposit,
    depositStatus: q.deposit ? 'held' : 'none',
    payment: 'paid',
    status: 'confirmed',
    net: q.net,
    fee: q.commission,
    invoice: structuredClone(q),
  })
}
export function refund(s: Journal, b: Settlement, n: number, feeBack = 0) {
  cents(n)
  check(
    n <= b.captured - b.refund && n - feeBack <= b.net && b.payout !== 'paid',
    'Refund exceeds the remaining refundable balance.',
  )
  if (!n) return
  entry(s, b, 'commission reversal', feeBack, 'platform fees', 'vendor payable')
  entry(s, b, 'refund', n, 'vendor payable', 'cash')
  event(s, b, 'refund', n)
  b.fee -= feeBack
  b.net -= n - feeBack
  b.refund += n
  b.payment = b.captured === b.refund ? 'refunded' : 'partial'
}
export function cancellation(
  s: Pick<Journal, 'now'>,
  b: Pick<Settlement, 'quote' | 'captured' | 'refund'>,
  vendor = false,
  noShow = false,
) {
  const due = b.captured - b.refund,
    retained =
      (vendor && !noShow) || (!noShow && dt(s.now) <= dt(b.quote.deadline))
        ? 0
        : Math.min(due, Math.round(b.quote.rental / 2))
  return { refund: due - retained, retained }
}
export function close(s: Journal, b: Settlement, n = 0) {
  check(b.status === 'collected' || b.status === 'disputed', 'Return inspection is required.', 409)
  check(cents(n) <= b.held, 'Adjustment exceeds the deposit.')
  if (n) {
    event(s, b, 'damage capture', n)
    entry(s, b, 'apply hold', n, 'hold liability', 'authorisations')
    entry(s, b, 'damage', n, 'cash', 'vendor payable')
    b.damage = n
    b.net += n
    b.held -= n
    b.depositStatus = 'adjusted'
  }
  release(s, b)
  b.status = 'completed'
  b.payout = 'available'
  b.completedAt = s.now
}
export function amend(s: Journal, b: Settlement, next: Offer, scenario: string) {
  const diff = next.quote.total - b.quote.total,
    fee = next.quote.commission - b.fee
  check(!b.refund && b.held === next.quote.deposit, 'A refund or deposit change prevents this amendment.')
  check(!diff || !scenario || scenario === 'success', 'Payment failed. Original reservation preserved.', 409)
  if (diff >= 0) {
    entry(s, b, 'extension', diff, 'cash', 'vendor payable')
    event(s, b, 'amendment', diff)
    b.captured += diff
    if (fee < 0) entry(s, b, 'commission reversal', -fee, 'platform fees', 'vendor payable')
    else entry(s, b, 'commission', fee, 'vendor payable', 'platform fees')
    b.fee += fee
    b.net += diff - fee
  } else refund(s, b, -diff, -fee)
  ;(b.history ??= []).push(b.quote)
  Object.assign(b, next)
}
