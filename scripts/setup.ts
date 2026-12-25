import fs from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import crypto from 'node:crypto'
import mongoose from 'mongoose'
const wait = (n: number) => new Promise((r) => setTimeout(r, n))
if (Number(process.versions.node.split('.')[0]) < 22) throw Error('Install Node 22.14+ or Node 24.')
const secret = crypto.randomBytes(48).toString('hex')
if (!fs.existsSync('.env'))
  fs.writeFileSync(
    '.env',
    fs.readFileSync('.env.example', 'utf8').replace('SESSION_SECRET=', 'SESSION_SECRET=' + secret),
    { flag: 'wx', mode: 0o600 },
  )
else {
  const file = fs.readFileSync('.env', 'utf8')
  if (/^SESSION_SECRET=[ \t]*\r?$/m.test(file))
    fs.writeFileSync('.env', file.replace(/^SESSION_SECRET=[ \t]*\r?$/m, 'SESSION_SECRET=' + secret))
  else if (!/^SESSION_SECRET=/m.test(file)) fs.appendFileSync('.env', '\nSESSION_SECRET=' + secret + '\n')
}
const { uri, connect, initialize } = await import('../apps/api/src/db.js')
if (!process.env.SESSION_SECRET) throw Error('Set SESSION_SECRET in .env to a random local secret.')
const managed = uri === 'mongodb://127.0.0.1:27127/rentora_demo?replicaSet=rs0'
const direct = 'mongodb://127.0.0.1:27127/admin?directConnection=true'
async function probe() {
  const c = new mongoose.mongo.MongoClient(direct, { serverSelectionTimeoutMS: 800 })
  try {
    await c.connect()
    return await c.db().command({ hello: 1 })
  } catch {
    return null
  } finally {
    await c.close()
  }
}
if (managed && !(await probe())) {
  const root = resolve(process.env.ProgramFiles || 'C:/Program Files', 'MongoDB', 'Server')
  const windowsMongo =
    process.platform === 'win32' && fs.existsSync(root)
      ? fs
          .readdirSync(root)
          .sort()
          .reverse()
          .map((v) => resolve(root, v, 'bin', 'mongod.exe'))
          .find((x) => fs.existsSync(x))
      : undefined
  const exe = process.env.MONGOD_BIN || windowsMongo || 'mongod'
  if (spawnSync(exe, ['--version']).status === 0) {
    fs.mkdirSync('.data/db', { recursive: true })
    const args = [
      '--dbpath',
      resolve('.data/db'),
      '--replSet',
      'rs0',
      '--bind_ip',
      '127.0.0.1',
      '--port',
      '27127',
      '--logpath',
      resolve('.data/mongo.log'),
      '--logappend',
    ]
    if (process.platform !== 'win32') args.push('--nounixsocket')
    const child = spawn(exe, args, { stdio: 'ignore', detached: true, windowsHide: true })
    child.unref()
    await wait(600)
    if (child.exitCode !== null)
      throw Error('Could not start dedicated MongoDB. Check .data/mongo.log before retrying.')
    console.log('Starting dedicated MongoDB in .data/db')
  } else if (spawnSync('docker', ['compose', 'up', '-d', 'mongo'], { stdio: 'inherit' }).status !== 0)
    throw Error(
      'Install MongoDB Community (mongod on PATH), start Docker Desktop or set MONGODB_URI for an existing replica set.',
    )
  for (let i = 0; i < 35 && !(await probe()); i++) await wait(500)
  const c = new mongoose.mongo.MongoClient(direct, { serverSelectionTimeoutMS: 4000 })
  await c.connect()
  try {
    if (!(await c.db().command({ hello: 1 })).setName) {
      const opts = await c.db().admin().command({ getCmdLineOpts: 1 })
      if (!opts.parsed.replication?.replSet && !opts.parsed.replication?.replSetName)
        throw Error('A different MongoDB service occupies the demo port.')
      try {
        await c
          .db()
          .command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: '127.0.0.1:27127' }] } })
      } catch (e: any) {
        if (e.code !== 23) throw e
      }
    }
  } finally {
    await c.close()
  }
}
try {
  await connect()
  await initialize()
  console.log('MongoDB primary ready. Indexes and demo data checked. Run npm run dev.')
} catch (e: any) {
  console.error('Setup failed:', e.message, 'Check .env and .data/mongo.log. See README.md.')
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
