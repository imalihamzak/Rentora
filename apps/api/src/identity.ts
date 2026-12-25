import { hash, id, check, demo, get, branchOK, iso, dt, requireRole, audit, photos } from './util.js'
import { account } from './seed.js'
import { name, email, password, basket } from '../../../packages/shared/src/index.js'
import { z } from 'zod'
import bcrypt from 'bcryptjs'
import { Pass, Session } from './db.js'
const ticket = (s: any, userId: string, kind: string, inbox = userId) => {
  const token = id() + id()
  s.tokens.push({ kind, hash: hash(token), userId, expires: Date.now() + 1800000 })
  const url =
    kind === 'resetPassword'
      ? '/reset?token=' + token
      : '/invite?' + (kind === 'verify' ? 'verify' : 'staff') + '=' + token
  s.mail.unshift({
    id: id(),
    userId: inbox,
    channel: 'email',
    read: false,
    at: s.now,
    title:
      kind === 'verify'
        ? 'Verify your email'
        : kind === 'acceptInvite'
          ? 'Staff invitation'
          : 'Reset your password',
    text: 'Local preview · valid for 30 minutes.',
    url,
  })
  return demo ? url : undefined
}
export function profile(x: any) {
  const { hash, cart, favorites, authVersion, ...rest } = x
  return rest
}
export async function identity(s: any, u: any, a: string, p: any, session: any, tx: any): Promise<any> {
  const byEmail = () => {
    const e = email.parse(p.email)
    return s.users.find((v: any) => v.email === e)
  }
  const auth = (person: any, url?: string) => {
    check(!session.locked || person?.id === session.user, 'This invitation is limited to one role.', 403)
    if (!u && person?.role === 'renter') {
      if (session.cart?.length) person.cart = session.cart
      person.favorites = Array.from(new Set([...person.favorites, ...session.favorites]))
    }
    session.cart = []
    session.favorites = []
    session.user = person?.id || ''
    session.rotate = true
    return { user: person ? profile(person) : null, url }
  }
  if (['switch', 'tour', 'clock', 'invite'].includes(a))
    check(demo && !session.locked, 'Only available in an unrestricted demo.', 403)
  if (a === 'logout') return auth(null)
  if (session.locked)
    check(
      ![
        'forgot',
        'resetPassword',
        'inviteStaff',
        'signup',
        'login',
        'acceptInvite',
        'verify',
        'deactivate',
      ].includes(a),
      'Use an independent browser session for account changes.',
      403,
    )
  if (a === 'login' || a === 'switch') {
    const x = byEmail()
    check(
      x?.active &&
        (a === 'switch'
          ? x.fixture
          : typeof p.password === 'string' && (await bcrypt.compare(p.password, x.hash))),
      'Check your email, password or account status.',
      401,
    )
    return auth(x)
  }
  if (a === 'invite') {
    const x = byEmail()
    check(x?.fixture && x.active, 'Choose an active demo account.')
    const token = id() + id()
    await Pass.create(
      [{ _id: hash(token), space: s.id, user: x.id, expires: new Date(Date.now() + 600000) }],
      { session: tx },
    )
    return { url: '/invite?token=' + token }
  }
  if (a === 'tour') {
    s.tour = !!p.active
    return { ok: true }
  }
  if (a === 'clock') {
    const b = p.id ? get(s.bookings, p.id) : null
    const target: any = {
      hour: iso(dt(s.now).plus({ hours: 1 })),
      day: iso(dt(s.now).plus({ days: 1 })),
      delivery: b?.start,
      collection: b?.end,
      inspection: b && iso(dt(b.end).plus({ hours: 1 })),
      payout: b && iso(dt(b.end).plus({ hours: 3 })),
    }
    check(typeof target[p.to] === 'string', 'Choose a target in the demo clock.')
    if (target[p.to] > s.now) s.now = target[p.to]
    if (b && p.to === 'delivery' && ['ready', 'en_route', 'arrived'].includes(b.status)) {
      b.codeSalt = id()
      b.attempts = 0
      b.codeExpires = new Date(Date.now() + 900000).toISOString()
    }
    audit(s, u, 'Clock advanced', s.now)
    return { ok: true }
  }
  if (a === 'cart' || a === 'favorite') {
    check(!u || u.role === 'renter', 'Use a renter account.', 403)
    const person = u || session
    if (a === 'cart') person.cart = z.array(basket).max(10).parse(p.baskets)
    else {
      get(s.listings, p.listingId)
      const fav = person.favorites
      person.favorites = fav.includes(p.listingId)
        ? fav.filter((i: any) => i !== p.listingId)
        : [...fav, p.listingId]
    }
    return { ok: true }
  }
  if (a === 'signup' || a === 'inviteStaff') {
    check(!byEmail(), 'This address is already registered.', 409)
    const staff = a === 'inviteStaff'
    if (staff) {
      requireRole(u, 'owner')
      check(u.vendorId, 'Create a business first.')
    }
    const role = staff ? z.enum(['fleet', 'driver']).parse(p.role) : z.enum(['owner', 'renter']).parse(p.role)
    const x: any = account(
      email.parse(p.email),
      name.parse(p.name),
      role,
      staff ? '' : await bcrypt.hash(password.parse(p.password), 10),
      staff ? u.vendorId : undefined,
    )
    x.verified = false
    s.users.push(x)
    if (staff) {
      x.active = false
      x.branchIds = z.array(z.string()).parse(p.branchIds || [])
      check(
        x.branchIds.every((k: string) => get(s.branches, k).vendorId === u.vendorId),
        'Choose company branches.',
      )
      return { url: ticket(s, x.id, 'acceptInvite', u.id) }
    }
    return auth(x, ticket(s, x.id, 'verify'))
  }
  if (a === 'forgot') {
    const x = byEmail()
    const url = x?.active ? ticket(s, x.id, 'resetPassword') : undefined
    return { ok: true, url: demo ? url : undefined }
  }
  if (['resetPassword', 'verify', 'acceptInvite'].includes(a)) {
    const row = s.tokens.find(
      (x: any) => x.hash === hash(String(p.token)) && x.expires > Date.now() && x.kind === a,
    )
    check(row, 'This link has already been used or has expired.', 410)
    const x = get(s.users, row.userId)
    s.tokens = s.tokens.filter((t: any) => t.kind !== a || t.userId !== row.userId)
    x.verified = true
    if (a === 'verify') return { ok: true }
    x.hash = await bcrypt.hash(password.parse(p.password), 10)
    await Session.deleteMany({ space: s.id, user: x.id }).session(tx)
    if (a === 'acceptInvite') {
      x.active = true
      return auth(x)
    }
    return auth(null)
  }
  if (!u) return
  if (a === 'profile') {
    Object.assign(
      u,
      z
        .object({
          name,
          phone: z.string().max(30),
          addresses: z.array(z.string().max(300)).max(10),
          prefs: z.object({ email: z.boolean(), sms: z.boolean() }),
        })
        .parse(p),
    )
    return { ok: true }
  }
  if (a === 'deactivate') {
    check(await bcrypt.compare(String(p.password), u.hash), 'Password incorrect.')
    u.active = false
    await Session.deleteMany({ space: s.id, user: u.id }).session(tx)
    return auth(null)
  }
  if (a === 'onboard') {
    requireRole(u, 'owner')
    const data = z
      .object({
        name,
        address: z.string().min(4),
        radius: z.number().positive().max(300),
        description: z.string().min(3),
        open: z.number().int().min(0),
        close: z.number().int().max(23),
        logo: z.string().default(''),
        document: z.string(),
        terms: z.string().min(3),
      })
      .parse(p)
    check(data.open < data.close, 'Check branch hours.')
    photos([data.document])
    if (data.logo) photos([data.logo])
    const vendorId = u.vendorId || id('vendor_')
    let v = s.vendors.find((x: any) => x.id === vendorId)
    if (!v) {
      v = { id: vendorId, capacity: 3, delivery: 4000, policyVersion: 1 }
      s.vendors.push(v)
      u.vendorId = vendorId
    } else
      check(
        ['submitted', 'changes', 'rejected'].includes(v.status),
        'Edit approved companies through Settings.',
      )
    const { address, open, close, ...other } = data
    Object.assign(v, other, { status: 'submitted' })
    let branch = s.branches.find((x: any) => x.vendorId === vendorId)
    if (!branch) {
      branch = { id: id(), name: 'Main yard', vendorId, lat: 30.265, lng: -97.74, closed: [] }
      s.branches.push(branch)
    }
    Object.assign(branch, { address, open, close })
    audit(s, u, 'Vendor application', vendorId)
    return { ok: true, id: vendorId }
  }
}
