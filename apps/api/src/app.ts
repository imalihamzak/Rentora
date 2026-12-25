import express from 'express'
import cookieParser from 'cookie-parser'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import sharp from 'sharp'
import fs from 'node:fs/promises'
import { resolve } from 'node:path'
import { z } from 'zod'
import {
  Space,
  Session,
  Slot,
  Pass,
  Job,
  Results,
  newSpace,
  atomic,
  occupied,
  save,
  connection,
} from './db.js'
import { check, demo, audit, id, hash, get, dt, iso, requireRole } from './util.js'
import { availability, price } from './availability.js'
import { cancellation } from './money.js'
import { changeOffer, due, hire, canRead } from './hire.js'
import { identity, profile } from './identity.js'
import { report, page } from './reports.js'
import { view } from './view.js'
import { ops } from './ops.js'
import { chat } from './chat.js'
import { csv, pdf, sampleArt } from './documents.js'
import { windowSchema } from '../../../packages/shared/src/index.js'
const cookieName = 'rentora.sid'
const token = () => id() + id()
const cookie = (res: any, key: string) =>
  res.cookie(cookieName, key, {
    httpOnly: true,
    signed: true,
    sameSite: 'strict',
    secure: process.env.SECURE_COOKIES === 'true',
    maxAge: 43200000,
    path: '/',
  })
const blank = (key: string, space: string, user = '', locked = false) => ({
  _id: hash(key),
  space,
  user,
  locked,
  expires: new Date(Date.now() + 43200000),
  cart: [],
  favorites: [],
})
const current = (req: any) => hash(req.signedCookies[cookieName] || '')
async function context(req: any, tx?: any) {
  const sess: any = await Session.findOne({ _id: current(req), expires: { $gt: new Date() } })
    .session(tx || null)
    .lean()
  check(sess, 'Session expired. Refresh to sign in again.', 401)
  const row: any = await Space.findById(sess.space)
    .session(tx || null)
    .lean()
  check(row && (!row.expires || row.expires > new Date()), 'Demo has expired.', 401)
  const s = row.data
  if (!demo) s.now = new Date().toISOString()
  const u = s.users.find((x: any) => x.id === sess.user)
  check(!sess.user || u?.active, 'This session is no longer active.', 401)
  return { sess, s, u }
}
async function update(req: any, action: string, p: any) {
  const requestKey = String(req.get('Idempotency-Key') || token()).slice(0, 150)
  const opId = hash(current(req) + ':' + action + ':' + requestKey)
  return atomic(async (tx) => {
    const { s, u, sess } = await context(req, tx)
    const cached: any = await Results.findById(opId).session(tx).lean()
    if (cached) return { result: cached.body }
    const prev = occupied(s)
    due(s)
    const key = token()
    if (action === 'reset' || action === 'join' || (action === 'logout' && sess.locked)) {
      check(demo && (!sess.locked || action === 'logout'), 'Requires an unrestricted demo.', 403)
      if (action === 'join') {
        const pass: any = await Pass.findOneAndDelete({
          _id: hash(String(p.token)),
          expires: { $gt: new Date() },
        })
          .session(tx)
          .lean()
        check(pass, 'Invitation expired or already redeemed.', 410)
        const shared: any = await Space.findById(pass.space).session(tx).lean()
        check(shared, 'Invitation expired.', 410)
        const user = get(shared.data.users, pass.user)
        check(user.active, 'This account is inactive.', 403)
        await Session.deleteOne({ _id: sess._id }).session(tx)
        await Session.create([blank(key, pass.space, pass.user, true)], { session: tx })
        return { key, result: { user: profile(user) } }
      }
      if (action === 'logout') {
        await Session.deleteOne({ _id: sess._id }).session(tx)
        await Session.create([blank(key, await newSpace(tx))], { session: tx })
        return { key, result: { ok: true } }
      }
      check(p.confirm === true, 'Confirm resetting this sandbox.')
      await Space.deleteOne({ _id: s.id }).session(tx)
      for (const m of [Session, Slot, Pass, Job, Results]) await m.deleteMany({ space: s.id }).session(tx)
      await Session.create([blank(key, await newSpace(tx))], { session: tx })
      return { key, result: { ok: true }, remove: s.id }
    }
    const refs = JSON.stringify(p).match(/\/api\/v1\/files\/[a-f0-9]+/g) || []
    if (refs.length && action !== 'upload') {
      const v = view(s, u, sess)
      const allowed = [
        ...v.listings.filter((l: any) => l.vendorId === u?.vendorId).map((l: any) => l.images),
        ...v.vendors.filter((x: any) => x.id === u?.vendorId).map((x: any) => [x.logo, x.document]),
      ].flat()
      for (const url of refs)
        check(
          s.files.some((f: any) => f.url === url && (f.userId === u?.id || allowed.includes(url))),
          'Attachment unavailable.',
          403,
        )
    }
    let result = await identity(s, u, action, p, sess, tx)
    if (!result) {
      check(u, 'Sign in first.', 401)
      if (action === 'upload') {
        check(s.files.length < 80, 'This sandbox has reached its image limit.')
        s.files.push({ ...p, userId: u.id })
        result = { url: p.url }
      } else if (action === 'retry') {
        requireRole(u, 'admin')
        const r = await Job.updateOne(
          { _id: p.id, space: s.id, status: 'failed' },
          { $set: { attempts: 0, status: 'pending', due: new Date() } },
        ).session(tx)
        check(r.matchedCount, 'Task is not retryable.')
        result = { ok: true }
      } else
        result =
          ops(s, u, action, p) ||
          (['message', 'read'].includes(action) ? chat(s, u, action, p) : hire(s, u, action, p))
    }
    if (['staff', 'userStatus'].includes(action))
      await Session.deleteMany({ space: s.id, user: p.id }).session(tx)
    due(s)
    await save(s, prev, tx)
    if (sess.rotate) {
      await Session.deleteOne({ _id: sess._id }).session(tx)
      await Session.create([blank(key, s.id, sess.user, sess.locked)], { session: tx })
      return { result, key }
    }
    if (['cart', 'favorite'].includes(action) && !u)
      await Session.updateOne(
        { _id: sess._id },
        { $set: { cart: sess.cart, favorites: sess.favorites } },
      ).session(tx)
    await Results.create(
      [{ _id: opId, space: s.id, body: result, expires: new Date(Date.now() + 86400000) }],
      { session: tx },
    )
    return { result }
  })
}
export const privateDir = (space: string) => resolve('.data', 'media', connection.name, space)
export function createApp() {
  const app = express(),
    api = express.Router()
  check(
    process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 32,
    'Run npm run setup:demo to generate a session secret.',
  )
  app.disable('x-powered-by')
  app.use(
    helmet({
      strictTransportSecurity: false,
      contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': null } },
    }),
  )
  app.use('/api/v1', api)
  api.use(cookieParser(process.env.SESSION_SECRET), express.json({ limit: '128kb' }))
  api.use((req, res, next) => {
    res.set('Cache-Control', 'no-store')
    if (req.method === 'POST') {
      const origin = req.get('origin')
      if (req.get('x-requested-with') !== 'Rentora' || (origin && new URL(origin).host !== req.get('host')))
        return res.status(403).json({ error: { message: 'Invalid request origin.' } })
    }
    next()
  })
  api.get('/health', (_req, res) => {
    res.json({ ok: true })
  })
  api.get('/ready', async (_req, res) => {
    const h = await connection.db!.admin().command({ hello: 1 })
    res.json({ ready: h.isWritablePrimary, replica: h.setName })
  })
  api.get('/sample/:image', (req, res) => {
    check(/^[1-6]\.svg$/.test(req.params.image), 'Sample not found.', 404)
    res.type('svg').send(sampleArt(Number(req.params.image[0])))
  })
  api.use(rateLimit({ limit: 1500, windowMs: 60000, standardHeaders: true, legacyHeaders: false }))
  api.get('/state', async (req, res) => {
    let ctx
    try {
      ctx = await context(req)
    } catch (e: any) {
      if (e.status !== 401) throw e
      const key = token()
      const space = await atomic(async (tx) => {
        const dest = await newSpace(tx)
        await Session.create([blank(key, dest)], { session: tx })
        return dest
      })
      cookie(res, key)
      const row: any = await Space.findById(space).lean()
      ctx = { s: row.data, u: null, sess: blank(key, space) }
    }
    const { s, u, sess } = ctx
    if (u?.role === 'admin')
      s.jobs = (
        await Job.find({ space: s.id, status: { $in: ['failed', 'leased', 'pending'] } })
          .limit(50)
          .lean()
      ).map((x: any) => ({
        id: x._id,
        type: x.payload.channel,
        attempts: x.attempts,
        status: x.status,
        error: x.error,
      }))
    res.json(view(s, u, sess))
  })
  api.get('/events', async (req, res) => {
    const { s, sess } = await context(req)
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-store',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.write(': connected\n\n')
    let v = s.version,
      ticks = 0,
      pending = false
    const timer = setInterval(async () => {
      if (pending) return
      pending = true
      try {
        const session = await Session.exists({ _id: sess._id, expires: { $gt: new Date() } })
        if (!session) {
          res.write('data: expired\n\n')
          clearInterval(timer)
          res.end()
          return
        }
        const info: any = await Space.findById(s.id, { v: 1 }).lean()
        if (v !== info?.v) {
          v = info?.v
          res.write('data: refresh\n\n')
        } else if (++ticks % 10 === 0) res.write(': ping\n\n')
      } catch {
        clearInterval(timer)
        res.end()
      } finally {
        pending = false
      }
    }, 1200)
    res.on('close', () => clearInterval(timer))
  })
  api.post(['/availability', '/quote', '/change', '/cancel'], async (req, res) => {
    const { s, u } = await context(req),
      p = req.body
    check(p && typeof p === 'object', 'Provide JSON.')
    due(s)
    if (req.path === '/availability') {
      windowSchema.parse(p)
      check(p.address === undefined || typeof p.address === 'string', 'Use an address.')
      const result = availability(s, p)
      if (p.search === true) {
        const q = String(p.q || '').slice(0, 100)
        const searchId = hash(
          [current(req), q, p.start, p.end, p.address, p.mode, Math.floor(Date.now() / 60000)].join('|'),
        ).slice(0, 16)
        const searches = s.branches
          .filter((b: any) =>
            s.listings.some(
              (l: any) =>
                l.branchId === b.id &&
                result[l.id] &&
                (!q ||
                  [l.title, l.category, l.model, get(s.vendors, b.vendorId).name]
                    .join(' ')
                    .toLowerCase()
                    .includes(q.toLowerCase())),
            ),
          )
          .map((b: any) => ({ id: searchId, at: s.now, branchId: b.id, vendorId: b.vendorId, q }))
        if (searches.length)
          await Space.collection.updateOne(
            { _id: s.id, 'data.searches.id': { $ne: searchId } } as any,
            { $push: { 'data.searches': { $each: searches, $slice: -500 } } } as any,
          )
      }
      res.json(result)
    } else if (req.path === '/quote') res.json(price(s, p, undefined, true).quote)
    else if (req.path === '/change') res.json(changeOffer(s, u, p).quote)
    else {
      const b = get(s.bookings, p.id)
      check(canRead(s, u, b) && u.role !== 'driver', 'Private booking.', 403)
      res.json(cancellation(s, b, u.role !== 'renter'))
    }
  })
  api.use(
    ['/actions/login', '/actions/forgot', '/actions/resetPassword', '/actions/signup', '/actions/handover'],
    rateLimit({ windowMs: 60000, limit: 60 }),
  )
  api.post('/actions/:action', async (req, res) => {
    check(req.params.action !== 'upload' && req.body && typeof req.body === 'object', 'Invalid action.')
    const r: any = await update(req, req.params.action, req.body)
    if (r.key) cookie(res, r.key)
    if (r.remove) await fs.rm(privateDir(r.remove), { recursive: true, force: true })
    if (r.result.error) res.status(r.result.statusCode || 400).json({ error: { message: r.result.error } })
    else res.json(r.result)
  })
  api.post(
    '/upload',
    multer({ storage: multer.memoryStorage(), limits: { files: 1, fileSize: 5 * 1024 * 1024 } }).single(
      'file',
    ),
    async (req, res) => {
      const { s, u } = await context(req)
      check(u, 'Sign in to upload.', 401)
      check(req.file, 'Select a JPEG, PNG or WebP.')
      const image = sharp(req.file.buffer, { limitInputPixels: 16000000 })
      const meta = await image.metadata().catch(() => null)
      check(meta && ['png', 'jpeg', 'webp'].includes(meta.format), 'Use a valid JPEG, PNG or WebP file.')
      const key = id(),
        url = '/api/v1/files/' + key,
        dir = privateDir(s.id),
        dest = resolve(dir, key + '.webp')
      await fs.mkdir(dir, { recursive: true })
      await image
        .rotate()
        .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
        .webp()
        .toFile(dest)
      try {
        const result = await update(req, 'upload', { id: key, url })
        res.json(result.result)
      } catch (e) {
        await fs.rm(dest, { force: true })
        throw e
      }
    },
  )
  api.get('/files/:key', async (req, res) => {
    const { s, u, sess } = await context(req)
    const file = get(s.files, req.params.key)
    const data = view(s, u, sess)
    const refs = [
      ...data.listings.map((l: any) => l.images),
      ...data.vendors.map((v: any) => [v.logo, v.document]),
      ...data.bookings.flatMap((b: any) => [b.before, b.after, b.proof, b.collection].map((i) => i?.photos)),
      ...data.disputes.flatMap((d: any) => [d.photos, ...d.comments.map((c: any) => c.photos)]),
      ...data.threads.flatMap((t: any) => t.messages.map((m: any) => m.files)),
    ].flat()
    check(file.userId === u?.id || refs.includes(file.url), 'Private evidence.', 403)
    res.type('webp').send(await fs.readFile(resolve(privateDir(s.id), file.id + '.webp')))
  })
  api.get('/doc/:id/:type', async (req, res) => {
    const { s, u } = await context(req)
    pdf(s, u, req.params.id, req.params.type, res)
  })
  api.get(['/bookings', '/listings', '/reports'], async (req, res) => {
    const { s, u, sess } = await context(req)
    const v = view(s, u, sess)
    if (req.path === '/reports') res.json(report(v, req.query))
    else {
      const { q, category, status } = z
        .object({
          q: z.string().max(100).default(''),
          category: z.string().optional(),
          status: z.string().optional(),
        })
        .parse(req.query)
      const rows = req.path === '/bookings' ? v.bookings : v.listings
      res.json(
        page(
          rows.filter(
            (x: any) =>
              (!category || x.category === category) &&
              (!status || x.status === status) &&
              [x.id, x.model, x.title, x.category, x.renterName]
                .join(' ')
                .toLowerCase()
                .includes(q.toLowerCase()),
          ),
          req.query,
        ),
      )
    }
  })
  api.get('/export.csv', async (req, res) => {
    const { s, u, sess } = await context(req)
    res
      .type('csv')
      .attachment('Rentora-bookings-cents.csv')
      .send(csv(u, view(s, u, sess)))
  })
  api.use((_req, _res) => check(false, 'Route not found.', 404))
  app.use(express.static('apps/web/dist'))
  app.get('/{*splat}', (_req, res) => res.sendFile('index.html', { root: resolve('apps/web/dist') }))
  app.use((e: any, _req: any, res: any, _next: any) => {
    const status =
      e instanceof z.ZodError || e instanceof multer.MulterError
        ? 400
        : e.code === 11000
          ? 409
          : e.status || 500
    if (status === 500) console.error('Request failed:', e.name, e.code || 'SERVER_ERROR')
    const message =
      e instanceof z.ZodError
        ? e.issues[0].path.join('.') + ' ' + e.issues[0].message
        : status === 500
          ? 'Unexpected error. Reload and retry.'
          : e.code === 11000
            ? 'Inventory changed. Check availability again.'
            : e.message
    res
      .status(status)
      .json({
        error: {
          code:
            (
              {
                400: 'INVALID_INPUT',
                401: 'SESSION_EXPIRED',
                403: 'FORBIDDEN',
                404: 'NOT_FOUND',
                409: 'CONFLICT',
              } as any
            )[status] || 'REQUEST_FAILED',
          message,
        },
      })
  })
  return app
}
