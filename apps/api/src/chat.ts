import { audit, branchOK, check, get, id, notify, photos, requireRole } from './util.js'

// Vendor staff share an operational inbox. A private renter-to-support ticket
// never grants the supplier access, even when it references the same hire.
function participant(s: any, t: any, u: any): boolean {
  if (!u?.active) return false
  if (t.support && u.role === 'support') return t.supportId === u.id
  if (u.role === 'renter') return t.renterId === u.id && t.from !== 'vendor'
  if (t.support && t.from !== 'vendor') return false
  if (!['owner', 'fleet'].includes(u.role) || !u.vendorId || u.vendorId !== t.vendorId) return false
  const resource = t.bookingId
    ? s.bookings.find((b: any) => b.id === t.bookingId)
    : s.listings.find((l: any) => l.id === t.listingId)
  return !!resource && branchOK(u, resource.branchId)
}

export function threadsFor(s: any, u: any): any[] {
  return s.threads.filter((t: any) => participant(s, t, u))
}

function start(s: any, u: any, p: any) {
  const support = p.support === true
  const owner = u.role === 'renter' ? 'renter' : 'vendor'
  check(Boolean(p.bookingId) !== Boolean(p.listingId), 'Select one booking or machine.')
  let vendorId: string, renterId: string, label: string
  if (p.bookingId) {
    const b = get(s.bookings, p.bookingId)
    vendorId = b.vendorId
    renterId = b.renterId
    label = b.items[0].title + ' · ' + b.id
    if (owner === 'renter') check(renterId === u.id, 'Booking unavailable.', 403)
    else
      check(
        ['owner', 'fleet'].includes(u.role) && u.vendorId === vendorId && branchOK(u, b.branchId),
        'Booking unavailable.',
        403,
      )
  } else {
    requireRole(u, 'renter')
    check(!support, 'Choose a booking for a support request.')
    const listing = get(s.listings, p.listingId)
    vendorId = listing.vendorId
    check(
      listing.status === 'approved' && get(s.vendors, vendorId).status === 'approved',
      'This listing is no longer available.',
      409,
    )
    renterId = u.id
    label = listing.title
  }
  const existing = threadsFor(s, u).find(
    (t: any) =>
      t.support === support &&
      t.renterId === renterId &&
      (p.bookingId ? t.bookingId === p.bookingId : t.listingId === p.listingId),
  )
  if (existing) return existing
  const agent = support ? s.users.find((a: any) => a.active && a.role === 'support') : undefined
  check(!support || agent, 'No support agent is available. Please try again later.', 409)
  const subject = typeof p.subject === 'string' && p.subject.trim() ? p.subject.trim().slice(0, 120) : label
  const thread = {
    id: id('thread_'),
    bookingId: p.bookingId || undefined,
    listingId: p.listingId || undefined,
    vendorId,
    renterId,
    support,
    from: support ? owner : undefined,
    supportId: agent?.id,
    subject,
    messages: [],
  }
  s.threads.unshift(thread)
  if (support) audit(s, u, 'support.open', thread.id, 'Booking ' + thread.bookingId)
  return thread
}

export function chat(s: any, u: any, action: string, p: any): any {
  check(u?.active, 'Sign in to continue.', 401)
  if (action === 'read') {
    if (p.threadId) {
      const t = get(s.threads, p.threadId)
      check(participant(s, t, u), 'Conversation unavailable.', 403)
      let changed = false
      for (const msg of t.messages)
        if (!msg.read.includes(u.id)) {
          msg.read.push(u.id)
          changed = true
        }
      if (changed && u.role === 'support') audit(s, u, 'support.read', t.id, 'Assigned ticket')
    } else if (p.all === true) {
      for (const n of s.notifications) if (n.userId === u.id) n.read = true
    } else {
      const n = get(p.mailId ? s.mail : s.notifications, p.mailId || p.notificationId)
      check(n.userId === u.id, 'Message unavailable.', 403)
      n.read = true
    }
    return { ok: true }
  }
  check(action === 'message', 'Unknown operation.', 404)
  const text = typeof p.text === 'string' ? p.text.trim() : ''
  const files = p.files ?? []
  check(Array.isArray(files) && files.length <= 4, 'Attach up to four photos per message.')
  check(
    text.length <= 2000 && (text.length || files.length),
    'Write up to 2,000 characters or attach a photo.',
  )
  if (files.length) {
    photos(files)
    for (const path of files)
      if (path.startsWith('/api/v1/files/')) {
        check(
          s.files.some((f: any) => f.id === path.split('/').pop() && f.userId === u.id),
          'Use your own uploads.',
          403,
        )
      }
  }
  const thread = p.threadId ? get(s.threads, p.threadId) : start(s, u, p)
  check(participant(s, thread, u), 'Conversation unavailable.', 403)
  const message = { id: id(), userId: u.id, name: u.name, at: s.now, text, files, read: [u.id] }
  thread.messages.push(message)
  if (u.role === 'support') audit(s, u, 'support.reply', thread.id, 'Assigned ticket')
  for (const recipient of s.users) {
    if (recipient.id === u.id || !participant(s, thread, recipient)) continue
    if (!thread.support && u.role !== 'renter' && recipient.role !== 'renter') continue
    const fromVendor = thread.from === 'vendor' && u.role !== 'support'
    if (fromVendor && recipient.role !== 'support') continue
    notify(s, recipient.id, 'Message from ' + u.name, thread.subject, thread.bookingId)
    s.notifications[0].url = '/messages?threadId=' + thread.id
  }
  return { id: thread.id }
}
