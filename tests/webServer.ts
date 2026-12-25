import { testDatabase } from './db.js'
const drop = testDatabase()
const db = await import('../apps/api/src/db.js')
const { createApp } = await import('../apps/api/src/app.js')
const { send, maintain } = await import('../apps/worker/src/jobs.js')
await db.connect()
await db.initialize()
const server = createApp().listen(5067, '127.0.0.1')
let lock = false
const timer = setInterval(async () => {
  if (lock) return
  lock = true
  try {
    await maintain()
    for (let i = 0; i < 30 && (await send()); i++) {}
  } finally {
    lock = false
  }
}, 1800)
let stopped = false
async function cleanup() {
  if (stopped) return
  stopped = true
  clearInterval(timer)
  server.closeAllConnections()
  server.close()
  while (lock) await new Promise((r) => setTimeout(r, 50))
  await drop(db.connection)
  process.exit(0)
}
process.on('SIGTERM', cleanup)
process.on('SIGINT', cleanup)
