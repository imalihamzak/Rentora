# Local API guide

Express serves `/api/v1`. Use the Vite origin in development or the built application origin. Open `GET /state` before signing in. It sets a guest cookie and returns the current marketplace. The examples below use paths relative to `/api/v1`. For JSON writes include `Content-Type: application/json`, `X-Requested-With: Rentora` and a fresh `Idempotency-Key` for each business operation. Retain updated cookies after login or account changes. Reuse a key only when retrying the same submission. The session, never a supplied user or tenant id, determines the actor.

## A real checkout from the local app

Run this JavaScript in a browser on the local app origin in a fresh demo. It creates a local reservation. Omit the last two commands if you only want to preview the quote.

```js
const call = async (path, body) => {
  const response = await fetch('/api/v1' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'Rentora',
      'Idempotency-Key': crypto.randomUUID()
    },
    body: body && JSON.stringify(body)
  })
  const data = await response.json()
  if (!response.ok) throw new Error(data.error.message)
  return data
}
const { start, end } = await call('/state')
await call('/actions/login', {
  email: 'jamie@rentora.test', password: 'Rentora-Demo-2026!'
})
const request = {
  vendorId: 'canyon', start, end, mode: 'delivery',
  address: '124 Barton Springs Road, Austin, TX',
  items: [{ listingId: 'mini-excavator', qty: 1, addons: [] }]
}
const offers = await call('/availability', { start, end, q: 'mini excavator', search: true })
const quote = await call('/quote', request)
const { id } = await call('/actions/hold', request)
await call('/actions/pay', { id, terms: true, scenario: 'success' })
```

`offers['mini-excavator']` gives available count, rental price and approximate distance. The quote includes the following fields, with all amounts in cents.

```json
{
  "rental": 36000, "delivery": 4000, "collection": 4000,
  "total": 44000, "deposit": 30000, "commission": 3600,
  "net": 40400, "instant": true
}
```

The payment returns the booking id and its actual state. Read `GET /state` to retrieve the timeline. A payment failure is a recorded business outcome. Inspect `status` and the stored reason even if the command itself returned HTTP 200.

## Reads, previews and downloads

| Method and path | Purpose |
|---|---|
| GET /health and GET /ready | Process liveness and current MongoDB primary. |
| GET /state | Authorized projection, current identity, role-dependent records and presentation settings. |
| GET /listings?q=mini&category=Excavators&page=1&limit=10 | Text and category search on visible offers. |
| GET /bookings?status=confirmed&page=1&limit=25 | Scoped reservations. List endpoints return `items`, `page`, `limit` and `total`. Limit is 1 to 100. |
| POST /availability | Start, end and optional address, mode and query. Set `search` to true for search analytics. The response is keyed by listing id. |
| POST /quote | Prices and validates the basket. The hold enforces the service address and creates slots. |
| POST /change | Send `{id,start,end}` to preview rescheduling or extension. |
| POST /cancel | Send `{id}` for a preview with `refund` and `retained`. |
| GET /reports?from=2026-04-01&to=2026-04-30&branchId=yard0 | Branch is optional. The result includes totals and paged booking references. Financial details require owner or admin. |
| GET /events | Session-scoped SSE endpoint. A message prompts the browser to refresh data. |
| GET /doc/BOOKING/TYPE | Replace BOOKING with the actual reference. Available types are `agreement`, `invoice`, `receipt`, `handover`, `return`, `credit`, `adjustment` and `statement`. Eligibility depends on the role and recorded events. |
| GET /export.csv | Scoped booking export. Fleet users receive the operational columns. |
| POST /upload | Multipart field `file`, one JPEG, PNG or WebP up to 5 MB and 16 megapixels. Let the browser set the multipart boundary. Returns `{url}`. |
| GET /files/ID | Authorized derivative of an uploaded image. Public catalogue media is available through published listings. |

## POST /actions/NAME

Send a JSON object. Substitute real ids from the current state. For an inspection of a single machine submit fields like these alongside its booking id.

```json
{
  "id": "RN-EXAMPLE",
  "serial": "TX-73104",
  "hours": 125,
  "fuel": 100,
  "condition": "Good",
  "checklist": ["Serial matched", "Condition checked", "Meter & fuel verified"],
  "notes": "Walk-around complete.",
  "photos": ["/api/v1/sample/1.svg"],
  "ack": true
}
```

For multiple units supply `readings` containing `unitId`, `serial`, `hours`, `fuel` and `condition` per unit. The shared inspection fields are still required. The current `version` is checked when supplied. The operations UI sends it on inspection and assignment actions.

| Action names | Payload and effect |
|---|---|
| login, switch, logout | Email and password for login. Switch takes a fixture email in demo mode. Logout takes an empty object. |
| signup, verify, forgot, resetPassword | Sign up with name, email, password and role renter or owner. Verification takes a token. Forgot takes email. Password reset takes token and password. Demo previews use local links. |
| profile, deactivate | Profile accepts name, phone, string addresses and email/SMS preferences. Deactivate requires the current password. |
| invite, join, tour, clock, reset | Invite by fixture email. Join with the single-use token. Tour takes `active`. Clock takes `id` and `to` set to delivery, collection, inspection, payout, hour or day. Reset requires `confirm: true` and revokes only that sandbox. |
| favorite, cart | Toggle one listingId or save `baskets`, an array of vendor-specific requests. |
| hold, pay | Hold accepts the quote shape. Pay requires id and accepted terms. Simulator scenarios are success, decline, timeout, authorization, duplicate and late. |
| approve, reject, noShow, cancel | Pass the id. Rejections, no-shows and cancellations require a reason. |
| change, reassign | An amended hire requires id, start and end. The payment simulator can fail the change. Reassignment takes id, unitId, replacementId and optional `preview: true`. |
| prepare, assign, accept, start, arrive, route, failStop | Prepare with inspection fields, assign with driverId, then use assigned driver actions with id. Route takes a 0–100 progress value. Failed stops require a reason. |
| code, handover, acknowledge | Refresh code as renter. Submit departure proof with the current code as driver or yard. The renter acknowledges with the booking id. |
| collectStart, collect, inspect | Collection start takes id. Collect and inspect take evidence. A claim adds `amount: 12000`, a reason, and items such as `[{name:'Cracked side panel',amount:12000}]`. |
| challenge, comment, escalate, recommend, withdraw, resolve | Booking id identifies the case. Responses take text and optional photos. Internal notes are staff-only. Recommend and resolve take an amount in cents and a reason. Only admin resolves financial claims. |
| refund, payout, simulate | Refund takes id, amount and reason. Payout takes id and reason. Both accept success or failure. The replay action takes duplicate or late. |
| message, read | Message takes a listingId, bookingId or threadId, text, files and optional support flag. Read takes threadId, notificationId, mailId or `all: true` for alerts. |
| review, reply, moderate | Review takes booking id, rating 1–5 and text. Replies use review id and text. Moderation uses review id, hidden and reason. |
| onboard, vendor, branch, listing, unit, maintenance, finishMaintenance | Submit a company, update terms, configure branches, create inventory or schedule and complete service. Field validators live in `apps/api/src/identity.ts` and `ops.ts`. |
| inviteStaff, acceptInvite, staff | Invite by email, name, role and branchIds. Accept with token and password. Access changes use staff id, active, branchIds and reason. |
| vendorStatus, listingStatus, userStatus, category, commission, retry | Administrative controls. For example `{commission: 12, reason: 'New rate'}` affects future quotes. Retry takes the id of a failed outbox job. |

## Failures

A stock conflict uses HTTP 409 and a structured object such as `{"error":{"code":"CONFLICT","message":"Only 0 available for this entire window. Try fewer units or different dates."}}`. A failed transaction leaves the original assignment intact. Other common statuses are 400 for invalid input, 401 for a missing session, 403 for insufficient authority, 404 for an unavailable record and 410 for a used or expired link. Read the message, refresh availability and obtain a new quote when appropriate.

