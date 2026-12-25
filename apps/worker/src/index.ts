import { connect } from '../../api/src/db.js'
import { send, maintain } from './jobs.js'
await connect()
console.log('Rentora worker ready · local inbox, reminders, lease recovery and cleanup')
let next = 0
while (true) {
  try {
    if (Date.now() >= next) {
      await maintain()
      next = Date.now() + 6000
    }
    for (let i = 0; i < 40 && (await send()); i++) {}
  } catch (e: any) {
    console.error('Worker retry:', e.message)
  }
  await new Promise((r) => setTimeout(r, 1200))
}
