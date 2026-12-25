import mongoose, { Schema } from 'mongoose'
import { check, id, demo, dt } from './util.js'
import { live, unitIds } from './availability.js'
import { seed, passwordHash } from './seed.js'
const model = (name: string, fields: any, indexes: any[] = []) => {
  const schema = new Schema(fields, { versionKey: false, minimize: false })
  for (const [keys, options] of indexes) schema.index(keys, options)
  return mongoose.model<any>(name, schema)
}
export const Space = model('Space', { _id: String, v: Number, data: Schema.Types.Mixed, expires: Date }, [
  [{ 'data.listings.category': 1, 'data.listings.status': 1 }],
  [{ 'data.bookings.vendorId': 1, 'data.bookings.id': 1 }],
  [{ 'data.bookings.driverId': 1, 'data.bookings.start': 1 }],
  [{ 'data.users.email': 1 }],
  [{ expires: 1 }],
])
export const Session = model(
  'Session',
  { _id: String, space: String, user: String, expires: Date, locked: Boolean, cart: Array, favorites: Array },
  [[{ expires: 1 }, { expireAfterSeconds: 0 }], [{ space: 1, user: 1 }]],
)
export const Slot = model('Slot', { space: String, unit: String, hour: Number, booking: String }, [
  [{ space: 1, unit: 1, hour: 1 }, { unique: true }],
  [{ space: 1, booking: 1 }],
])
export const Job = model(
  'Job',
  {
    _id: String,
    space: String,
    payload: Schema.Types.Mixed,
    status: String,
    due: Date,
    lease: Date,
    key: String,
    attempts: Number,
    error: String,
  },
  [[{ status: 1, due: 1, lease: 1 }], [{ space: 1, status: 1 }]],
)
export const Pass = model('Pass', { _id: String, space: String, user: String, expires: Date }, [
  [{ expires: 1 }, { expireAfterSeconds: 0 }],
])
export const Catalog = model('Template', { _id: String, data: Schema.Types.Mixed })
export const Results = model(
  'Result',
  { _id: String, space: String, body: Schema.Types.Mixed, expires: Date },
  [[{ expires: 1 }, { expireAfterSeconds: 0 }]],
)
export const connection = mongoose.connection
export const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27127/rentora_demo?replicaSet=rs0'
export async function connect() {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 6000, autoIndex: false })
  const info = await connection.db!.admin().command({ hello: 1 })
  check(
    info.setName && info.isWritablePrimary,
    'MongoDB needs a replica set primary. Run npm run setup:demo.',
  )
  check(
    !demo || /^rentora_(demo|test|public)/.test(connection.name),
    'Use a separate rentora_demo or rentora_test database in demo mode.',
  )
  for (const x of [Space, Session, Slot, Job, Pass, Catalog, Results]) await x.createIndexes()
}
export async function initialize() {
  if (demo && !(await Catalog.exists({ _id: 'seed-2' })))
    await Catalog.updateOne(
      { _id: 'seed-2' },
      { $setOnInsert: { data: seed(passwordHash()) } },
      { upsert: true },
    )
  if (!demo && !(await Space.exists({ _id: 'standard' })))
    await Space.create({ _id: 'standard', v: 1, data: { ...seed('', true), id: 'standard' } })
}
export async function newSpace(tx: any) {
  if (!demo) return 'standard'
  const template: any = await Catalog.findById('seed-2').session(tx).lean()
  check(template, 'Run npm run setup:demo to seed the local demo.', 503)
  const s = template.data
  s.id = id('space_')
  for (const b of s.bookings)
    if (b.status === 'pending') b.expiresAt = new Date(Date.now() + 86400000).toISOString()
  await Space.create([{ _id: s.id, data: s, v: 1, expires: new Date(Date.now() + 86400000 * 3) }], {
    session: tx,
  })
  await syncSlots(s, {}, tx)
  return s.id
}
export function occupied(s: any) {
  const prev: any = {}
  for (const b of s.bookings)
    if (live(b)) prev[b.id] = [...unitIds(b), b.occupiedStart, b.occupiedEnd].join('|')
  for (const m of s.maintenance)
    if (m.status !== 'completed') prev[m.id] = [m.unitId, m.start, m.end].join('|')
  return prev
}
async function syncSlots(s: any, prev: any, tx: any) {
  const next = occupied(s)
  const remove = Object.keys(prev).filter((k) => next[k] !== prev[k])
  if (remove.length) await Slot.deleteMany({ space: s.id, booking: { $in: remove } }).session(tx)
  const rows: any[] = []
  for (const key of Object.keys(next))
    if (next[key] !== prev[key]) {
      const parts = next[key].split('|'),
        z = Math.ceil(Date.parse(parts.pop()) / 3600000),
        a = Math.floor(Date.parse(parts.pop()) / 3600000)
      check(z - a <= 24 * 366, 'Block must be shorter than one year.')
      for (const unit of parts)
        for (let hour = a; hour < z; hour++) rows.push({ space: s.id, unit, hour, booking: key })
    }
  if (rows.length) await Slot.collection.insertMany(rows, { session: tx })
}
export async function save(s: any, prev: any, tx: any) {
  const queue = s.queue.splice(0)
  const n = s.version++
  const r = await Space.updateOne({ _id: s.id, v: n }, { $set: { v: s.version, data: s } }, { session: tx })
  check(r.matchedCount, 'This view has changed. Refresh and retry.', 409)
  await syncSlots(s, prev, tx)
  if (queue.length)
    await Job.insertMany(
      queue.map((m: any) => ({
        _id: m.id,
        space: s.id,
        payload: m,
        status: 'pending',
        attempts: 0,
        due: new Date(),
      })),
      { session: tx },
    )
}
export async function atomic<T>(fn: (tx: mongoose.ClientSession) => Promise<T>): Promise<T> {
  const tx = await mongoose.startSession()
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        tx.startTransaction({ readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } })
        const r = await fn(tx)
        for (let n = 0; ; n++)
          try {
            await tx.commitTransaction()
            break
          } catch (e: any) {
            if (!e.hasErrorLabel?.('UnknownTransactionCommitResult') || n >= 2) throw e
          }
        return r
      } catch (e: any) {
        if (tx.inTransaction()) await tx.abortTransaction()
        if (!(e.hasErrorLabel?.('TransientTransactionError') || [112, 251, 244].includes(e.code))) throw e
        if (attempt >= 8) check(false, 'Concurrent edit detected. Refresh and retry.', 409)
        await new Promise((r) => setTimeout(r, Math.min(300, 8 * 2 ** attempt) + Math.random() * 30))
      }
    }
  } finally {
    await tx.endSession()
  }
}
