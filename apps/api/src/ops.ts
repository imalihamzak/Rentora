import { DateTime } from 'luxon'
import { check, id, audit, notify } from './util.js'

const zone = 'America/Chicago'
const ms = (time: string) => Date.parse(time)
function text(value: unknown, field: string, max = 160, required = true) {
  const v = typeof value === 'string' ? value.trim() : ''
  check(v.length <= max && (!required || !!v), 'Enter ' + field + ' (up to ' + max + ' characters).')
  return v
}
function integer(value: unknown, field: string, min = 0, max = 1_000_000) {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max,
    'Enter ' + field + ' between ' + min + ' and ' + max + '.',
  )
  return value as number
}
function array(value: unknown, max = 20): any[] {
  check(Array.isArray(value) && value.length <= max, 'Expected a list of up to ' + max + ' entries.')
  return value as any[]
}
function image(value: string) {
  check(/^\/api\/v1\/(files\/[\w-]+|sample\/[1-6]\.svg)$/.test(value), 'Use a local image or a sample.')
  return value
}
function assigned(u: any, branchId: string) {
  return !u.branchIds?.length || u.branchIds.includes(branchId)
}
function guardEdit(record: any, p: any) {
  check(
    !record || !record.version || p.version === record.version,
    'This record changed while you were editing. Reopen the form to see the latest version.',
    409,
  )
}
function update(rows: any[], record: any, fields: any, prefix: string) {
  const version = (record?.version || 0) + 1
  if (record) {
    Object.assign(record, fields, { version })
    return record
  }
  const added = { id: id(prefix), ...fields, version }
  rows.push(added)
  return added
}
function unitBookings(s: any, unitId: string) {
  return s.bookings.filter(
    (b: any) =>
      !['cancelled', 'rejected', 'failed', 'expired', 'completed', 'no_show', 'disputed'].includes(
        b.status,
      ) && b.items.some((it: any) => it.unitIds?.includes(unitId)),
  )
}

export function ops(s: any, u: any, action: string, p: any): any {
  if (
    ![
      'listing',
      'listingStatus',
      'unit',
      'maintenance',
      'finishMaintenance',
      'vendor',
      'vendorStatus',
      'branch',
      'staff',
      'userStatus',
      'category',
      'commission',
    ].includes(action)
  )
    return undefined
  check(u?.active, 'Sign in to manage the console.', 401)
  const admin = u.role === 'admin',
    owner = u.role === 'owner',
    crew = owner || u.role === 'fleet'
  const mine = s.vendors.find((v: any) => v.id === u.vendorId)
  const why = () => text(p.reason, 'a reason', 600)
  const company = (vendorId: string) =>
    s.users.filter((a: any) => a.vendorId === vendorId && a.role === 'owner' && a.active)
  const announce = (vendorId: string, title: string, message: string) =>
    company(vendorId).forEach((a: any) => notify(s, a.id, title, message))
  const record = (ref: string, reason = '') => {
    audit(s, u, action, ref, reason)
    return { ok: true, id: ref }
  }
  const can = (v: any) => check(!!v, 'You do not have permission to make this change.', 403)
  const branch = (branchId: string) =>
    s.branches.find((b: any) => b.id === branchId && b.vendorId === u.vendorId && assigned(u, b.id))
  if (action === 'vendorStatus') {
    can(admin)
    const v = s.vendors.find((v: any) => v.id === p.id)
    check(v, 'Company not found.', 404)
    guardEdit(v, p)
    check(
      ['approved', 'changes', 'rejected', 'suspended'].includes(p.status) && p.status !== v.status,
      'Choose a different company status.',
    )
    const reason = why()
    update(s.vendors, v, { status: p.status, reason }, 'v')
    announce(v.id, 'Company status updated', v.name + ' · ' + p.status + '. ' + reason)
    return record(v.id, p.status + ' · ' + reason)
  }
  if (action === 'listingStatus') {
    can(crew || admin)
    const l = s.listings.find(
      (l: any) => l.id === p.id && (admin || (l.vendorId === u.vendorId && assigned(u, l.branchId))),
    )
    check(l, 'Listing not found.', 404)
    guardEdit(l, p)
    const next = p.status
    const v = s.vendors.find((v: any) => v.id === l.vendorId)
    if (admin) {
      check(
        (l.status === 'submitted' && ['approved', 'rejected'].includes(next)) ||
          (l.status === 'approved' && next === 'rejected'),
        'Only submitted offers can be approved.',
      )
    } else {
      check(
        (['draft', 'rejected'].includes(l.status) && next === 'submitted') ||
          (l.status === 'approved' && next === 'paused') ||
          (l.status === 'paused' && next === 'approved') ||
          (l.status !== 'archived' && next === 'archived'),
        'The listing changed. Reopen to check its status.',
        409,
      )
    }
    if (['approved', 'submitted'].includes(next)) {
      check(v?.status === 'approved', 'The company needs marketplace approval first.')
      check(
        s.units.some((a: any) => a.listingId === l.id && a.status !== 'retired'),
        'Add at least one physical unit first.',
      )
    }
    const reason = admin || next === 'archived' ? why() : ''
    update(s.listings, l, { status: next, reason }, 'l')
    if (admin) announce(v.id, 'Listing reviewed', l.title + ' · ' + next + '. ' + reason)
    return record(l.id, next + ' ' + reason)
  }
  if (action === 'userStatus' || action === 'staff') {
    can(action === 'staff' ? owner : admin)
    const a = s.users.find((a: any) => a.id === p.id)
    can(
      a &&
        a.id !== u.id &&
        a.role !== 'admin' &&
        (admin || (a.vendorId === u.vendorId && ['fleet', 'driver'].includes(a.role))),
    )
    guardEdit(a, p)
    const reason = why()
    check(typeof p.active === 'boolean', 'Choose an account status.')
    check(a.hash || !p.active, 'This person needs to accept their invitation before activation.')
    const ids = admin ? a.branchIds : array(p.branchIds, 100)
    if (!admin) check(ids.every(branch), 'Invalid branch.')
    if (!p.active && a.active) s.tokens = s.tokens.filter((t: any) => t.userId !== a.id)
    const assignedStops = s.bookings.filter(
      (b: any) =>
        b.driverId === a.id &&
        ['confirmed', 'ready', 'en_route', 'arrived', 'delivered', 'active', 'collecting'].includes(b.status),
    )
    check(
      assignedStops.every((b: any) => p.active && (!ids?.length || ids.includes(b.branchId))),
      'Reassign this driver’s active stops before changing access.',
      409,
    )
    update(
      s.users,
      a,
      {
        active: p.active,
        ...(!admin ? { branchIds: [...new Set(ids)] } : {}),
        authVersion: (a.authVersion || 0) + 1,
      },
      'u',
    )
    return record(a.id, (p.active ? 'Active' : 'Deactivated') + ' · ' + reason)
  }
  if (action === 'category') {
    can(admin)
    const name = text(p.name, 'a category name', 60)
    if (p.remove) {
      check(
        s.categories.includes(name) && !s.listings.some((l: any) => l.category === name),
        'This category is in use.',
      )
      s.categories = s.categories.filter((v: string) => v !== name)
    } else {
      check(
        !s.categories.some((v: string) => v.toLowerCase() === name.toLowerCase()),
        'That category already exists.',
      )
      s.categories.push(name)
    }
    return record(name, p.remove ? 'Removed' : 'Created')
  }
  if (action === 'commission') {
    can(admin)
    const reason = why(),
      previous = s.commission
    s.commission = integer(p.commission, 'commission', 0, 100)
    return record('commission', previous + '% to ' + s.commission + '% · ' + reason)
  }
  can(crew && mine)
  const vendorId = u.vendorId
  if (action === 'vendor') {
    can(owner)
    guardEdit(mine, p)
    const terms = text(p.terms, 'rental terms', 3000)
    const status = ['changes', 'rejected'].includes(mine.status) ? 'submitted' : mine.status
    update(
      s.vendors,
      mine,
      {
        status,
        name: text(p.name, 'the business name'),
        description: text(p.description, 'a company description', 2000),
        terms,
        policyVersion: (mine.policyVersion || 1) + (mine.terms !== terms ? 1 : 0),
        delivery: integer(p.delivery, 'transport price'),
        radius: integer(p.radius, 'service radius', 1, 500),
        capacity: integer(p.capacity, 'trips per hour', 1, 100),
        logo: p.logo === null ? '' : p.logo ? image(p.logo) : mine.logo,
        document: p.document ? image(p.document) : mine.document,
      },
      'v',
    )
    return record(mine.id, 'Updated settings · policy ' + mine.policyVersion)
  }
  if (action === 'branch') {
    can(owner)
    const orig = branch(p.id)
    check(!p.id || orig, 'Branch not found.', 404)
    guardEdit(orig, p)
    const open = integer(p.open, 'opening hour', 0, 23),
      close = integer(p.close, 'closing hour', open + 1, 24)
    const closed = array(p.closed, 365)
    check(
      closed.every(
        (d: any) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && DateTime.fromISO(d).isValid,
      ),
      'Use YYYY-MM-DD for closed dates.',
    )
    check(
      Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180,
      'Enter valid location coordinates.',
    )
    const result = update(
      s.branches,
      orig,
      {
        vendorId,
        name: text(p.name, 'a branch name'),
        address: text(p.address, 'an address', 300),
        lat: p.lat,
        lng: p.lng,
        open,
        close,
        closed,
      },
      'br',
    )
    return record(result.id, result.name)
  }
  if (action === 'listing') {
    const orig = s.listings.find(
      (l: any) => l.id === p.id && l.vendorId === vendorId && assigned(u, l.branchId),
    )
    check(!p.id || orig, 'Listing not found.', 404)
    guardEdit(orig, p)
    check(orig?.status !== 'archived', 'Archived listings are read-only.')
    can(branch(p.branchId))
    check(
      !orig || orig.branchId === p.branchId || !s.units.some((a: any) => a.listingId === orig.id),
      'Create another listing for a different branch.',
    )
    const title = text(p.title, 'a title')
    check(s.categories.includes(p.category), 'Select a category.')
    const addons = array(p.addons).map((a: any) => ({
      name: text(a?.name, 'an accessory name', 80),
      price: integer(a?.price, 'accessory price'),
      stock: integer(a?.stock, 'accessory quantity', 0, 1000),
    }))
    check(
      new Set(addons.map((a: any) => a.name.toLowerCase())).size === addons.length,
      'Give each accessory a unique name.',
    )
    check(
      p.specs && typeof p.specs === 'object' && !Array.isArray(p.specs) && Object.keys(p.specs).length <= 24,
      'Add up to 24 specifications.',
    )
    const specs = Object.fromEntries(
      Object.entries(p.specs).map(([key, value]) => {
        check(
          !key.startsWith('$') &&
            !key.includes('.') &&
            !['__proto__', 'constructor', 'prototype'].includes(key),
          'Use simple specification names.',
        )
        return [text(key, 'a specification name', 80), text(value, 'a value', 150)]
      }),
    )
    check(p.pickup === true || p.delivery === true, 'Enable pickup, delivery or both.')
    const slug =
      orig?.slug ||
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .slice(0, 50) +
        '-' +
        id().slice(-7).toLowerCase()
    const result = update(
      s.listings,
      orig,
      {
        title,
        vendorId,
        slug,
        status: 'draft',
        branchId: p.branchId,
        category: p.category,
        model: text(p.model, 'a model'),
        description: text(p.description, 'a description', 2500),
        specs,
        capacity: text(p.capacity, 'a capacity'),
        hourly: integer(p.hourly, 'hourly rate', 1),
        daily: integer(p.daily, 'daily rate', 1),
        weekly: integer(p.weekly, 'weekly rate', 1, 10_000_000),
        deposit: integer(p.deposit, 'deposit'),
        extra: integer(p.extra, 'extra fee'),
        minHours: integer(p.minHours, 'minimum hours', 1, 168),
        lead: integer(p.lead, 'lead hours', 0, 168),
        prep: integer(p.prep, 'preparation hours', 0, 48),
        turnaround: integer(p.turnaround, 'turnaround hours', 0, 48),
        instant: p.instant === true,
        delivery: p.delivery === true,
        pickup: p.pickup === true,
        images: array(p.images, 10).map(image),
        addons,
        rules: text(p.rules, 'rental rules', 2000, false),
        featured: !!orig?.featured,
        reason: '',
      },
      'l',
    )
    return record(result.id, 'Draft · ' + title)
  }
  const unit = s.units.find(
    (a: any) =>
      a.id === (action === 'unit' ? p.id : p.unitId) && a.vendorId === vendorId && assigned(u, a.branchId),
  )
  if (action === 'unit') {
    const l = s.listings.find(
      (l: any) => l.id === p.listingId && l.vendorId === vendorId && assigned(u, l.branchId),
    )
    check(l && (!p.id || (unit && unit.listingId === l.id)), 'Select your own listing and machine.', 404)
    guardEdit(unit, p)
    const code = text(p.code, 'an asset code', 45).toUpperCase(),
      serial = text(p.serial, 'a serial', 80).toUpperCase()
    check(['active', 'service', 'retired'].includes(p.status), 'Invalid unit status.')
    check(
      !s.units.some(
        (a: any) => a.id !== p.id && a.vendorId === vendorId && (a.code === code || a.serial === serial),
      ),
      'That serial or asset code is already in use.',
      409,
    )
    if (unit && unitBookings(s, unit.id).length) {
      check(
        p.status === unit.status && code === unit.code && serial === unit.serial,
        'Reassign the unit’s existing bookings before changing serial, code or status.',
        409,
      )
    }
    const hours = p.hours
    check(Number.isFinite(hours) && hours >= 0 && hours < 1e7, 'Enter a valid meter reading.')
    check(
      !unit || hours >= unit.hours || (owner && !!why()),
      'Only an owner may correct an earlier meter reading with a reason.',
    )
    const result = update(
      s.units,
      unit,
      {
        vendorId,
        code,
        serial,
        listingId: l.id,
        branchId: l.branchId,
        hours,
        fuel: integer(p.fuel, 'fuel level', 0, 100),
        condition: text(p.condition, 'a condition', 240),
        status: p.status,
        serviceAt: integer(p.serviceAt, 'next service meter'),
      },
      'unit',
    )
    return record(result.id, text(p.reason, 'a correction reason', 600, false) || code)
  }
  if (action === 'maintenance') {
    can(unit && unit.status !== 'retired')
    const start = ms(p.start),
      end = ms(p.end)
    check(
      Number.isFinite(start) &&
        start % 3600000 === 0 &&
        end % 3600000 === 0 &&
        end > start &&
        end > ms(s.now) &&
        end - start <= 90 * 86400000,
      'Choose a valid hourly window up to 90 days long.',
    )
    const conflict = unitBookings(s, unit.id).find(
      (b: any) => ms(b.occupiedStart || b.start) < end && ms(b.occupiedEnd || b.end) > start,
    )
    check(!conflict, 'Conflict with hire ' + conflict?.id + '. Reassign it or choose another time.', 409)
    check(
      !s.maintenance.some(
        (m: any) =>
          m.unitId === unit.id && m.status === 'scheduled' && ms(m.start) < end && ms(m.end) > start,
      ),
      'This unit already has a service block here.',
      409,
    )
    const reason = why()
    const result = update(
      s.maintenance,
      null,
      {
        unitId: unit.id,
        vendorId,
        start: new Date(start).toISOString(),
        end: new Date(end).toISOString(),
        status: 'scheduled',
        reason,
      },
      'm',
    )
    return record(result.id, unit.code + ' · ' + reason)
  }
  if (action === 'finishMaintenance') {
    const m = s.maintenance.find((a: any) => a.id === p.id && a.vendorId === vendorId)
    can(m && unit && unit.id === m.unitId)
    guardEdit(m, p)
    check(m.status === 'scheduled', 'This service record is already closed.', 409)
    const reason = why()
    update(s.maintenance, m, { status: 'completed', finishedAt: s.now, resolution: reason }, 'm')
    if (
      unit.status === 'service' &&
      !s.maintenance.some(
        (a: any) =>
          a.status === 'scheduled' &&
          a.unitId === unit.id &&
          ms(a.start) <= ms(s.now) &&
          ms(a.end) > ms(s.now),
      )
    ) {
      unit.status = 'active'
      unit.condition = 'Service complete'
      unit.version = (unit.version || 0) + 1
    }
    return record(m.id, reason + ' · ' + DateTime.fromISO(s.now).setZone(zone).toISODate())
  }
}
