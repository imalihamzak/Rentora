import { uri, connect, connection } from '../apps/api/src/db.js'
import { resolve } from 'node:path'
import { check } from '../apps/api/src/util.js'
try {
  check(
    uri === 'mongodb://127.0.0.1:27127/rentora_demo?replicaSet=rs0',
    'Stop your own configured replica with its normal tools.',
  )
  await connect()
  const admin = connection.db!.admin(),
    opts = await admin.command({ getCmdLineOpts: 1 })
  check(
    resolve(opts.parsed.storage.dbPath) === resolve('.data/db'),
    'Only the project-local MongoDB process can be stopped here. Use docker compose stop mongo for Docker.',
  )
  try {
    await admin.command({ shutdown: 1, timeoutSecs: 3 })
  } catch (e: any) {
    if (!e.name.includes('Network')) throw e
  }
  console.log('Stopped the dedicated MongoDB server. Files are preserved.')
} finally {
  await connection.close(true)
}
