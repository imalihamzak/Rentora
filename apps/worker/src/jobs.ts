import {
  Job,
  atomic,
  Space,
  Session,
  Slot,
  Pass,
  Results,
  occupied,
  save,
  connection,
} from '../../api/src/db.js'
import { id, demo } from '../../api/src/util.js'
import { due } from '../../api/src/hire.js'
import fs from 'node:fs/promises'
import { resolve } from 'node:path'
export async function send() {
  const now = new Date(),
    key = id()
  const job: any = await Job.findOneAndUpdate(
    {
      $or: [
        { status: 'pending', due: { $lte: now } },
        { status: 'leased', lease: { $lt: now } },
      ],
    },
    { $set: { status: 'leased', lease: new Date(Date.now() + 30000), key }, $inc: { attempts: 1 } },
    { returnDocument: 'after' },
  ).lean()
  if (!job) return false
  try {
    await atomic(async (tx) => {
      const current = await Job.exists({ _id: job._id, key, status: 'leased' }).session(tx)
      if (!current) return
      const msg = job.payload
      const valid: any = await Space.findById(job.space).session(tx).lean()
      const stale =
        !valid?.data.users.find((x: any) => x.id === msg.userId)?.active ||
        (/Upcoming/.test(msg.title) &&
          !['active', 'confirmed', 'ready'].includes(
            valid.data.bookings.find((x: any) => x.id === msg.bookingId)?.status,
          ))
      if (!stale)
        await Space.collection.updateOne(
          { _id: job.space, 'data.mail.id': { $ne: msg.id } } as any,
          {
            $push: { 'data.mail': { $each: [{ ...msg, delivery: 'delivered' }], $position: 0, $slice: 500 } },
            $inc: { v: 1, 'data.version': 1 },
          } as any,
          { session: tx },
        )
      await Job.updateOne({ _id: job._id, key }, { $set: { status: stale ? 'cancelled' : 'done' } }).session(
        tx,
      )
    })
  } catch (e: any) {
    console.error('Notification failed', e.message)
    await Job.updateOne(
      { _id: job._id, key },
      {
        $set: {
          status: job.attempts >= 4 ? 'failed' : 'pending',
          due: new Date(Date.now() + 2 ** job.attempts * 1000),
          error: e.name,
        },
      },
    )
  }
  return true
}
export async function maintain() {
  const now = new Date()
  for (const row of (await Space.find({}, { expires: 1 }).lean()) as any[]) {
    if (row.expires && row.expires <= now) {
      await atomic(async (tx) => {
        await Space.deleteOne({ _id: row._id }).session(tx)
        for (const m of [Session, Pass, Job, Slot, Results])
          await m.deleteMany({ space: row._id }).session(tx)
      })
      await fs.rm(resolve('.data', 'media', connection.name, row._id), { recursive: true, force: true })
      continue
    }
    await atomic(async (tx) => {
      const space: any = await Space.findById(row._id).session(tx).lean()
      if (!space) return
      const s = space.data,
        prev = occupied(s)
      if (!demo) s.now = new Date().toISOString()
      if (due(s)) await save(s, prev, tx)
    })
  }
}
