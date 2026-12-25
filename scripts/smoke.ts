import assert from 'node:assert/strict'
import dotenv from 'dotenv'
dotenv.config({ quiet: true })
const api = 'http://127.0.0.1:' + (process.env.PORT || 5000) + '/api/v1'
const ready = await (await fetch(api + '/ready')).json()
assert.equal(ready.ready, true)
const r = await fetch(api + '/state')
const s = await r.json()
assert.equal(s.demo, true)
const quote = await fetch(api + '/quote', {
  method: 'POST',
  headers: {
    'X-Requested-With': 'Rentora',
    'Content-Type': 'application/json',
    Cookie: r.headers.get('set-cookie')!.split(';')[0],
  },
  body: JSON.stringify({
    mode: 'delivery',
    start: s.start,
    end: s.end,
    items: [{ listingId: 'mini-excavator', qty: 1 }],
    address: 'Austin, TX',
  }),
})
assert.equal(quote.status, 200)
const data = await quote.json()
assert.deepEqual([data.total, data.deposit, data.net, data.commission], [44000, 30000, 40400, 3600])
console.log(
  'PASS MongoDB ' +
    ready.replica +
    ' · ' +
    s.listings.length +
    ' public listings · $440 charge + $300 hold. No charge created.',
)
