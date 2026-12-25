import { dt, iso, id, sample, get, refreshCode, notify } from './util.js'
import { price } from './availability.js'
import { pay, close, entry, refund, release, event } from './money.js'
import bcrypt from 'bcryptjs'
export const passwordHash = () => bcrypt.hashSync('Rentora-Demo-2026!', 10)
export function account(email: string, name: string, role: string, hash: string, vendorId?: string) {
  return {
    id: id('user_'),
    name,
    email,
    role,
    vendorId,
    hash,
    phone: '',
    addresses: role === 'renter' ? ['124 Barton Springs Road, Austin, TX 78704'] : [],
    verified: true,
    active: true,
    branchIds: [],
    prefs: { email: true, sms: true },
    favorites: [],
    cart: [],
  }
}
export function reserve(s: any, u: any, q: any): any {
  let reference: string
  do reference = 'RN-' + id().slice(0, 8).toUpperCase()
  while (s.bookings.some((b: any) => b.id === reference))
  const hold = {
    ...price(s, q),
    id: reference,
    renterId: u.id,
    renterName: u.name,
    createdAt: s.now,
    status: 'hold',
    timeline: [{ actor: u.name, text: 'Inventory reserved', at: s.now }],
    expiresAt: new Date(Date.now() + 600000).toISOString(),
    businessExpiry: iso(dt(s.now).plus({ minutes: 10 })),
    payment: 'unpaid',
    depositStatus: 'none',
    held: 0,
    released: 0,
    damage: 0,
    captured: 0,
    refund: 0,
    fee: 0,
    net: 0,
    payout: 'pending',
    version: 1,
  }
  s.bookings.unshift(hold)
  return hold
}
const catalogue: [string, string, number, string, string][] = [
  ['1.8-ton Mini Excavator', 'CAT 301.8', 180, '1.8 ton', '8 ft 5 in'],
  ['2.5-ton Mini Excavator', 'Kubota U25', 220, '2.5 ton', '9 ft 3 in'],
  ['1.7-ton Mini Excavator', 'Bobcat E17', 165, '1.7 ton', '7 ft 4 in'],
  ['Compact Track Loader', 'CAT 259D3', 260, '2,010 lb', '74 in'],
  ['Wheeled Skid Steer', 'Bobcat S650', 245, '2,690 lb', '74 in'],
  ['Mini Track Loader', 'Toro Dingo TX', 195, '1,000 lb', '42 in'],
  ['Electric Scissor Lift', 'Genie GS-1930', 125, '500 lb', '19 ft'],
  ['Articulating Boom Lift', 'JLG 450AJ', 345, '550 lb', '45 ft'],
  ['Towable Boom Lift', 'Genie TZ-34', 245, '440 lb', '34 ft'],
  ['Vibratory Plate Compactor', 'Wacker VP1550', 75, '3,375 lbf', '20 in'],
  ['Trench Rammer', 'Multiquip MTX60', 85, '3,060 lbf', '11 in'],
  ['Double Drum Roller', 'Hamm HD10', 215, '2.5 ton', '39 in'],
  ['Inverter Generator', 'Honda EU7000', 105, '7 kW', '6.8 hr'],
  ['Towable Diesel Generator', 'Wacker G25', 220, '25 kVA', '24 hr'],
  ['Portable Generator', 'Generac GP3600', 60, '3.6 kW', '9 hr'],
  ['Concrete Cut-Off Saw', 'Husqvarna K770', 85, '14 in', '5 in'],
  ['Electric Concrete Mixer', 'Multiquip MC64', 90, '6 cu ft', '1.5 hp'],
  ['Power Trowel', 'Whiteman J36', 110, '36 in', '5.5 hp'],
  ['Commercial Pressure Washer', 'Mi-T-M 4000', 90, '4,000 PSI', '4 GPM'],
  ['Hot Water Pressure Washer', 'Hotsy 555', 155, '1,300 PSI', '2 GPM'],
  ['Cold Water Pressure Washer', 'Simpson ALH', 70, '3,200 PSI', '2.5 GPM'],
  ['Tandem Axle Dump Trailer', 'Big Tex 14LP', 145, '14,000 lb', '14 ft'],
  ['Flatbed Equipment Trailer', 'PJ B6', 110, '10,000 lb', '18 ft'],
  ['Enclosed Cargo Trailer', 'Pace Journey', 95, '7,000 lb', '12 ft'],
  ['3.5-ton Compact Excavator', 'CAT 303.5', 295, '3.5 ton', '10 ft'],
]
export function seed(hash: string, empty = false) {
  const friday = dt('2026-04-10T09:00'),
    mon = friday.plus({ days: 3 })
  const s: any = {
    id: id('space_'),
    version: 1,
    schema: 1,
    now: empty ? new Date().toISOString() : iso(friday),
    start: iso(mon),
    end: iso(mon.plus({ days: 2 })),
    categories: [
      'Excavators',
      'Skid steers',
      'Lifts',
      'Compactors',
      'Generators',
      'Concrete tools',
      'Pressure washers',
      'Trailers',
    ],
    users: [],
    vendors: [],
    branches: [],
    listings: [],
    units: [],
    bookings: [],
    maintenance: [],
    disputes: [],
    threads: [],
    audits: [],
    reviews: [],
    notifications: [],
    mail: [],
    events: [],
    ledger: [],
    jobs: [],
    commission: 10,
    searches: [],
    tokens: [],
    files: [],
    queue: [],
    receipts: [],
    tour: false,
  }
  if (empty) return s
  const add = (email: string, name: string, role: string, v?: string, fixture = true) => {
    const x = { ...account(email, name, role, hash, v), fixture }
    s.users.push(x)
    return x
  }
  const jamie = add('jamie@rentora.test', 'Jamie Brooks', 'renter')
  const owner = add('owner@canyon.test', 'Avery Wilson', 'owner', 'canyon')
  add('fleet@canyon.test', 'Morgan Lee', 'fleet', 'canyon')
  const driver = add('driver@canyon.test', 'Chris Diaz', 'driver', 'canyon')
  const support = add('support@rentora.test', 'Drew Evans', 'support')
  add('admin@rentora.test', 'Sam Rivera', 'admin')
  add('owner@oakline.test', 'Elena Park', 'owner', 'oakline')
  add('owner@lonestar.test', 'Reese Thomas', 'owner', 'lonestar')
  add('fleet@oakline.test', 'Alex Mills', 'fleet', 'oakline')
  const driver2 = add('driver2@canyon.test', 'Nico Reed', 'driver', 'canyon')
  add('taylor@rentora.test', 'Taylor Beck', 'renter')
  ;[
    'Jo Ellis',
    'Robin Green',
    'Kai Hayes',
    'Elliot Young',
    'Charlie Smith',
    'Sky Martin',
    'Riley Lane',
    'Evan Bell',
    'Sid Ward',
    'Val Kelly',
  ].forEach((n, i) => add('renter' + i + '@rentora.test', n, 'renter', undefined, false))
  const renters = s.users.filter((x: any) => x.role === 'renter')
  const companies = ['canyon', 'oakline', 'lonestar', 'bridge']
  companies.forEach((k, i) =>
    s.vendors.push({
      id: k,
      name: ['Canyon Equipment', 'Oakline Rentals', 'Lone Star Tool Co.', 'Bridge Yard Supply'][i],
      description: [
        'Compact earthmoving and site equipment with two Austin pickup yards.',
        'Contractor tools, access platforms and reliable fleet delivery.',
        'Tools for independent builders and residential crews.',
        'A local rental yard.',
      ][i],
      logo: '',
      document: sample(i),
      terms:
        'Full refund through 24 hours before start. Later cancellations retain 50% of base rent. Return with the recorded fuel level.',
      policyVersion: 1,
      radius: 35 + i * 5,
      delivery: 4000 + i * 500,
      capacity: 5,
      status: i === 3 ? 'submitted' : 'approved',
    }),
  )
  ;['South Austin', 'East Austin', 'North Austin', 'Barton Creek'].forEach((name, i) =>
    s.branches.push({
      id: 'yard' + i,
      name,
      vendorId: companies[i % 3],
      lat: [30.225, 30.264, 30.38, 30.29][i],
      lng: [-97.76, -97.68, -97.72, -97.82][i],
      address:
        ['820 South Ridge Rd', '110 East Mills Ave', '377 North Oaks Dr', '431 Canyon Ridge Rd'][i] +
        ', Austin, TX',
      open: 7,
      close: 18,
      closed: [],
    }),
  )
  catalogue.forEach(([title, model, r, capacity, detail], i) => {
    const v = companies[i % 3],
      type = Math.floor(i / 3) % 8,
      category = s.categories[type],
      slug = i === 0 ? 'mini-excavator' : model.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      branchId = 'yard' + (i % 6 === 3 ? 3 : i % 3)
    const l = {
      id: slug,
      slug,
      title,
      model,
      vendorId: v,
      branchId,
      description:
        [
          'Dig foundations, trenches and landscape beds with precise hydraulic controls.',
          'Move gravel and grade compact sites with a responsive loader.',
          'Reach overhead installations with stable platform controls.',
          'Prepare a solid base for paths, paving and foundations.',
          'Provide portable power for a job site or outdoor event.',
          'Prep, pour or finish concrete on a professional job site.',
          'Clean exterior surfaces, pavement and fleet equipment.',
          'Move materials between the yard and the project site.',
        ][type] + ' Each rental includes a pre-hire inspection and operating guide.',
      category,
      capacity,
      specs: {
        Model: model,
        Capacity: capacity,
        [[
          'Dig depth',
          'Width',
          'Platform height',
          'Drum or plate',
          'Run time',
          'Cut or power',
          'Flow rate',
          'Deck length',
        ][type]]: detail,
        Power: ['Diesel', 'Diesel', 'Battery', 'Gasoline', 'Generator', 'Engine', 'Pump', 'Towable'][type],
      },
      daily: r * 100,
      hourly: Math.ceil(r / 5) * 100,
      weekly: r * 500,
      extra: 0,
      deposit: i === 0 ? 30000 : Math.ceil(r * 1.4) * 100,
      minHours: 1,
      lead: 2,
      prep: 1,
      turnaround: 2,
      instant: i % 5 !== 4,
      delivery: true,
      pickup: true,
      addons: [
        {
          name: [
            'Trenching bucket',
            'Pallet forks',
            'Safety harness',
            'Transport mat',
            'Cable kit',
            'Blade kit',
            'Surface cleaner',
            'Tie-down kit',
          ][type],
          price: 2500,
          stock: 1,
        },
        { name: 'Jobsite protection kit', price: 1200, stock: 2 },
      ],
      images: [],
      rules: 'Trained operators only. Inspect before use.',
      status: i === 24 ? 'submitted' : 'approved',
      featured: i === 0,
    }
    s.listings.push(l)
    for (let j = 0; j < (i === 0 ? 4 : i === 23 ? 1 : 2); j++) {
      const code =
        ['CYN', 'OAK', 'LST'][i % 3] +
        '-' +
        ['ME', 'SL', 'LF', 'CP', 'GN', 'CT', 'PW', 'TR'][type] +
        '-' +
        String(14 + i * 3 + j).padStart(3, '0')
      s.units.push({
        id: code,
        code,
        serial: 'TX-' + (73104 + i * 10 + j),
        listingId: slug,
        branchId,
        vendorId: v,
        hours: 125 + i * 10 + j,
        fuel: 100,
        condition: 'Good',
        status: 'active',
        serviceAt: 400 + i * 10,
      })
    }
  })
  const make = (i: number, days: number, user: any, state: string, by?: any) => {
    const l = s.listings[i],
      a = friday.plus({ days }),
      end = a.plus({ days: 2 })
    s.now = iso(a.minus({ days: 4 }) > friday ? friday : a.minus({ days: 4 }))
    const b = reserve(s, user, {
      items: [{ listingId: l.id, qty: 1 }],
      start: iso(a),
      end: iso(end),
      mode: 'delivery',
      address: user.addresses[0],
      notes: 'Use the south gate. Check in at the site office.',
    })
    const unit = s.units.find((x: any) => x.id === b.items[0].unitIds[0])
    const inspection = {
      at: iso(a),
      serial: unit.serial,
      hours: unit.hours - 5,
      fuel: 100,
      condition: 'Good',
      notes: 'Walk-around complete. No visible damage.',
      photos: [sample(0), sample(1)],
      checklist: ['Controls', 'Safety', 'Condition'],
      ack: true,
    }
    b.termsAt = s.now
    if (state === 'pending') {
      Object.assign(b, {
        status: state,
        payment: 'pending',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
        businessExpiry: iso(friday.plus({ hours: 24 })),
      })
      return b
    }
    pay(s, b, state === 'failed' ? 'decline' : 'success')
    if (by) {
      b.driverId = by.id
      b.accepted = false
    }
    if (state === 'cancelled') {
      refund(s, b, b.captured, b.fee)
      release(s, b)
      b.status = state
      b.reason = 'Project postponed'
    }
    if (['completed', 'disputed', 'active', 'collected', 'ready'].includes(state)) {
      b.before = inspection
      b.status = state
      refreshCode(b)
      if (state !== 'ready') {
        b.proof = inspection
        b.accepted = true
      }
      if (['collected', 'completed', 'disputed'].includes(state)) {
        s.now = iso(end)
        b.collection = {
          ...inspection,
          at: s.now,
          hours: unit.hours,
          fuel: 90,
          photos: [sample(2)],
          notes: 'Collected at site.',
        }
        if (state !== 'collected')
          b.after = {
            ...b.collection,
            condition: state === 'disputed' ? 'Damaged' : 'Good',
            photos: [sample(state === 'disputed' ? 3 : 2)],
          }
        if (state === 'completed') {
          b.status = 'collected'
          close(s, b)
          if (i % 2 === 0) {
            b.payout = 'paid'
            b.paidAt = s.now
            entry(s, b, 'payout', b.net, 'vendor payable', 'cash')
            event(s, b, 'payout', b.net)
          }
          s.reviews.push({
            id: id(),
            bookingId: b.id,
            vendorId: b.vendorId,
            renterId: user.id,
            listingId: l.id,
            name: user.name,
            rating: i % 4 === 1 ? 4 : 5,
            at: s.now,
            text: [
              'Ready on arrival and the handover was quick.',
              'The machine matched the listing and ran smoothly.',
              'Clear collection instructions and friendly yard staff.',
            ][i % 3],
            hidden: false,
          })
        }
        if (state === 'disputed')
          s.disputes.push({
            id: id(),
            bookingId: b.id,
            vendorId: b.vendorId,
            renterId: user.id,
            supportId: support.id,
            status: 'challenged',
            items: [{ name: 'Guard replacement', amount: 9500 }],
            reason: 'Bent guard',
            amount: 9500,
            photos: b.after.photos,
            comments: [
              { actor: user.name, text: 'Please check the dispatch photo.', at: s.now, internal: false },
            ],
            at: s.now,
          })
      }
    }
    b.timeline.push({ actor: get(s.vendors, b.vendorId).name, at: s.now, text: 'Rental ' + b.status })
    return b
  }
  for (let i = 0; i < 32; i++) make(i % 24, -(9 + i), renters[(i * 5) % 12], 'completed')
  make(7, -10, jamie, 'cancelled')
  make(11, 4, jamie, 'failed')
  make(4, 5, renters[3], 'pending')
  const damage = make(0, -2, jamie, 'collected', driver)
  damage.items[0].unitIds = ['CYN-ME-017']
  for (const d of [damage.before, damage.proof, damage.collection]) d.serial = 'TX-73107'
  s.damageId = damage.id
  make(6, -4, renters[1], 'disputed', driver)
  make(3, -3, renters[2], 'active', driver2)
  make(9, -1, renters[3], 'active', driver)
  make(12, 0, renters[5], 'ready', driver)
  make(15, 1, renters[6], 'ready', driver2)
  make(18, 3, renters[10], 'confirmed')
  make(21, 4, renters[1], 'confirmed')
  make(1, 2, renters[1], 'confirmed')
  make(2, 1, renters[11], 'confirmed')
  const alt = make(0, 3, renters[1], 'confirmed')
  alt.items[0].unitIds = ['CYN-ME-015']
  s.now = iso(friday)
  for (const b of s.bookings) {
    if (b.status === 'active' && b.end < s.now) {
      b.overdue = true
      b.lateProposal = Math.min(
        b.held,
        Math.ceil((Date.parse(s.now) - Date.parse(b.end)) / 3600000) *
          get(s.listings, b.items[0].listingId).hourly,
      )
    }
  }
  const maint = s.units.find((a: any) => a.code === 'CYN-ME-016')
  s.maintenance.push({
    id: id(),
    unitId: maint.id,
    vendorId: 'canyon',
    start: s.now,
    end: iso(mon.plus({ days: 4 })),
    status: 'scheduled',
    reason: 'Hydraulic service',
  })
  s.threads.push({
    id: id(),
    bookingId: damage.id,
    vendorId: 'canyon',
    renterId: jamie.id,
    support: false,
    subject: 'Return inspection · ' + damage.id,
    messages: [
      {
        id: id(),
        userId: owner.id,
        name: owner.name,
        at: s.now,
        text: 'We received the excavator. The return inspection is next.',
        files: [],
        read: [owner.id],
      },
    ],
  })
  notify(s, jamie.id, 'Collection recorded', 'Your excavator is back at the yard.', damage.id)
  notify(s, owner.id, 'Inspection due', 'Review the return checklist.', damage.id)
  s.mail = s.queue
  s.queue = []
  return s
}
