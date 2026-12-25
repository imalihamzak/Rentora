import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { randomBytes } from 'node:crypto'
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'node:net'
import { setTimeout as wait } from 'node:timers/promises'
import mongoose from 'mongoose'
process.chdir(dirname(fileURLToPath(import.meta.url)))
const host = '127.0.0.1',
  dbPort = 27138
const data = resolve('.data', 'quickstart'),
  secret = resolve(data, 'secret')
mkdirSync(resolve(data, 'db'), { recursive: true })
if (!existsSync(secret)) writeFileSync(secret, randomBytes(48).toString('hex'), { flag: 'wx', mode: 0o600 })
Object.assign(process.env, {
  SESSION_SECRET: readFileSync(secret, 'utf8'),
  DEMO_MODE: 'true',
  SECURE_COOKIES: 'false',
  MONGODB_URI: 'mongodb://' + host + ':' + dbPort + '/rentora_demo?replicaSet=rs0',
})
const probe = async (port) => {
  const sock = createServer()
  try {
    sock.listen(port, host)
    await once(sock, 'listening')
    return true
  } catch {
    return false
  } finally {
    if (sock.listening) await new Promise((r) => sock.close(r))
  }
}
let mongo,
  worker,
  server,
  stopping = false
async function finish(code = 0) {
  if (stopping) return
  stopping = true
  if (server) {
    server.close()
    server.closeAllConnections()
  }
  if (worker && worker.exitCode === null) worker.kill()
  if (mongo && mongo.exitCode === null && mongoose.connection.readyState === 1) {
    try {
      await mongoose.connection.db.admin().command({ shutdown: 1, timeoutSecs: 2 })
    } catch {}
  }
  await mongoose.disconnect().catch(() => {})
  if (mongo && mongo.exitCode === null) {
    await Promise.race([once(mongo, 'exit').catch(() => {}), wait(4000)])
    if (mongo.exitCode === null) mongo.kill()
  }
  process.exit(code)
}
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => void finish())
try {
  if (!(await probe(dbPort)))
    throw Error('Demo database port 27138 is busy. Close any earlier Rentora QuickStart first.')
  let port = 5173
  while (port < 5183 && !(await probe(port))) port++
  if (port >= 5183) throw Error('No free demo port in 5173-5182.')
  console.log('Starting MongoDB Community with dedicated demo storage ...')
  const args = [
    '--bind_ip',
    host,
    '--port',
    String(dbPort),
    '--replSet',
    'rs0',
    '--dbpath',
    resolve(data, 'db'),
    '--logpath',
    resolve(data, 'mongo.log'),
    '--logappend',
  ]
  if (process.platform !== 'win32') args.push('--nounixsocket')
  mongo = spawn(process.env.MONGOD_BIN || 'mongod', args, { stdio: 'inherit', windowsHide: true })
  await once(mongo, 'spawn')
  mongo.once('exit', () => {
    if (!stopping) {
      console.error('MongoDB stopped. Check .data/quickstart/mongo.log.')
      void finish(1)
    }
  })
  const direct = new mongoose.mongo.MongoClient(
    'mongodb://' + host + ':' + dbPort + '/admin?directConnection=true',
    { serverSelectionTimeoutMS: 20000 },
  )
  await direct.connect()
  try {
    const admin = direct.db()
    try {
      await admin.command({ replSetGetStatus: 1 })
    } catch (e) {
      if (e.code !== 94) throw e
      await admin.command({
        replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host: host + ':' + dbPort }] },
      })
    }
    for (let i = 0; i < 80; i++) {
      if ((await admin.command({ hello: 1 })).isWritablePrimary) break
      await wait(250)
    }
  } finally {
    await direct.close()
  }
  const { connect, initialize } = await import('./dist/apps/api/src/db.js')
  const { createApp } = await import('./dist/apps/api/src/app.js')
  await connect()
  await initialize()
  worker = spawn(process.execPath, ['dist/apps/worker/src/index.js'], { stdio: 'inherit', windowsHide: true })
  await once(worker, 'spawn')
  worker.once('exit', () => {
    if (!stopping) {
      console.error('Worker stopped.')
      void finish(1)
    }
  })
  server = createApp().listen(port, host)
  await once(server, 'listening')
  const origin = 'http://' + host + ':' + port
  const url = origin + '/demo'
  const ready = await fetch(origin + '/api/v1/ready')
  if (!ready.ok || !(await ready.json()).ready || !(await fetch(url)).ok)
    throw Error('Rentora did not respond to the startup check.')
  console.log(
    '\nRentora is ready. Choose Try a rental.\n' +
      url +
      '\nKeep this window open. Press Enter here to stop Rentora.\n',
  )
  if (process.platform === 'win32' && !process.env.NO_BROWSER) {
    const open = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
      windowsHide: true,
      stdio: 'ignore',
    })
    open.on('error', () => console.log('Open ' + url + ' in your browser.'))
    open.unref()
  }
  process.stdin.once('data', () => void finish())
} catch (e) {
  console.error(e.message)
  await finish(1)
}
