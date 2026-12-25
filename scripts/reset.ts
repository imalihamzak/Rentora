import { createInterface } from 'node:readline/promises'
import { stdin, stdout } from 'node:process'
import { connect, connection, Session, Space, Slot, Pass, Job, Results, atomic } from '../apps/api/src/db.js'
import { demo, check } from '../apps/api/src/util.js'
import { privateDir } from '../apps/api/src/app.js'
import { rm } from 'node:fs/promises'
const prompt = createInterface({ input: stdin, output: stdout })
try {
  check(demo, 'Reset is only available in demo mode.')
  const key = (await prompt.question('Sandbox id from /api/v1/state (space_…): ')).trim()
  check(/^space_[a-f0-9]{20}$/.test(key), 'Expected a single demo sandbox id.')
  const confirmation = await prompt.question('Type RESET to permanently remove only that sandbox: ')
  check(confirmation === 'RESET', 'Reset cancelled.')
  await connect()
  await atomic(async (tx) => {
    const r = await Space.deleteOne({ _id: key }).session(tx)
    check(r.deletedCount, 'No matching sandbox.')
    for (const model of [Session, Slot, Pass, Job, Results])
      await model.deleteMany({ space: key }).session(tx)
  })
  await rm(privateDir(key), { recursive: true, force: true })
  console.log('Refresh the browser to enter a fresh sandbox.')
} finally {
  prompt.close()
  await connection.close()
}
