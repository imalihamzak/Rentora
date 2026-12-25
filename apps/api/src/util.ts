import crypto from 'node:crypto'
import { DateTime } from 'luxon'
import dotenv from 'dotenv'
dotenv.config({ quiet: true })
export const demo = process.env.DEMO_MODE === 'true',
  zone = 'America/Chicago'
export const dt = (s: string) => DateTime.fromISO(s, { zone })
export const iso = (d: DateTime) => d.toUTC().toISO()!
export const id = (prefix = '') => prefix + crypto.randomBytes(10).toString('hex')
export const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex')
export function check(condition: any, message: string, status = 400): asserts condition {
  if (!condition) throw Object.assign(new Error(message), { status })
}
export const get = (arr: any[], key: string) => {
  const x = arr.find((a) => a.id === key)
  check(x, 'Record is unavailable.', 404)
  return x
}
export function audit(s: any, u: any, action: string, ref: string, reason = '') {
  s.audits.unshift({ id: id(), actor: u?.name || 'System', action, ref, reason, at: s.now })
}
export function notify(s: any, userId: string, title: string, text: string, bookingId = '') {
  const user = s.users.find((x: any) => x.id === userId && x.active)
  if (!user) return
  const msg = { userId, title, text, bookingId, read: false, at: s.now, channel: 'app', id: id() }
  s.notifications.unshift(msg)
  for (const channel of ['email', 'sms'])
    if (user.prefs?.[channel]) (s.queue ??= []).push({ ...msg, id: id(), channel })
}
export function broadcast(s: any, b: any, title: string, text = '') {
  for (const u of s.users)
    if (
      u.id === b.renterId ||
      u.id === b.driverId ||
      (u.vendorId === b.vendorId && ['owner', 'fleet'].includes(u.role) && branchOK(u, b.branchId))
    )
      notify(s, u.id, title, text || b.id, b.id)
}
export function branchOK(u: any, branchId: string) {
  return !u?.branchIds?.length || u.branchIds.includes(branchId)
}
export const codeFor = (b: any) =>
  String(
    100000 +
      (parseInt(
        crypto
          .createHmac('sha256', process.env.SESSION_SECRET || 'local-test')
          .update(b.codeSalt + b.id)
          .digest('hex')
          .slice(0, 10),
        16,
      ) %
        900000),
  )
export const refreshCode = (b: any) => {
  b.codeSalt = id()
  b.codeExpires = new Date(Date.now() + 15 * 60000).toISOString()
  b.attempts = 0
}
export function requireRole(u: any, ...roles: string[]) {
  check(u && u.active && roles.includes(u.role), 'This action is not permitted for this account.', 403)
}
export const sample = (i: number) => '/api/v1/sample/' + ((i % 6) + 1) + '.svg'
export function photos(a: any) {
  check(
    Array.isArray(a) &&
      a.length > 0 &&
      a.length <= 8 &&
      a.every(
        (v: any) => typeof v === 'string' && /^\/api\/v1\/(sample\/[1-6]\.svg|files\/[a-f0-9]+)$/.test(v),
      ),
    'Attach a sample or upload a photo.',
  )
}
export const reason = (p: any) => {
  check(typeof p.reason === 'string' && p.reason.trim().length >= 2, 'Enter a reason.')
  return p.reason.trim()
}
export const cents = (n: any, min = 0) => {
  check(Number.isSafeInteger(n) && n >= min && n <= 100000000, 'Enter a valid amount in cents.')
  return n
}
