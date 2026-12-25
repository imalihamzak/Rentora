import dotenv from 'dotenv'
import crypto from 'node:crypto'
dotenv.config({ quiet: true })
export function testDatabase() {
  const root = process.env.MONGODB_URI!
  const name = 'rentora_test_' + crypto.randomBytes(10).toString('hex')
  const url = new URL(root)
  if (!['localhost', '127.0.0.1'].includes(url.hostname) || url.protocol !== 'mongodb:')
    throw Error('Run tests against a disposable local replica set.')
  url.pathname = '/' + name
  process.env.MONGODB_URI = url.toString()
  process.env.DEMO_MODE = 'true'
  return async (conn: any) => {
    if (conn.name !== name || !/^rentora_test_[a-f0-9]{20}$/.test(name)) throw Error('Unsafe test teardown')
    await conn.dropDatabase()
    await conn.close()
  }
}
