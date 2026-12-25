# System design

## Runtime

The Vite client uses React Router and TanStack Query, accessible HTML dialogs, Zod forms, Tailwind CSS and shared styles. Equipment artwork, schematic maps, sample evidence, Inter and Manrope ship with the app. In development Vite forwards API calls, downloads and live events to Express. The production-style server serves the same client build and API on one origin.

The API validates incoming actions, resolves the visitor through a signed cookie and runs the domain services inside a MongoDB transaction. Browser totals, roles, driver assignments and arbitrary status changes cannot be submitted as authoritative state. Luxon converts between UTC and the Austin business timezone. The worker handles local delivery previews, reminders, expiration and cleanup. No externally hosted service participates.

## Data and concurrency

| MongoDB model | What it owns |
|---|---|
| Template | Versioned, synthetic starting dataset created by setup. A new demo copies it once. |
| Space | A versioned sandbox aggregate with users, role and branch memberships, companies, applications, categories, branches, listings, serial-numbered units, maintenance, baskets, favourites, bookings, quotes, assignments, inspection snapshots, disputes, reviews, threads, media references, alerts, local mail, payment events, ledger and audit history. |
| Session | Hashed session handle, sandbox and current user, invitation restriction, guest basket and saved items. Signed HTTP-only SameSite cookie, 12-hour wall-clock TTL. |
| Pass | Hashed single-use invitation for exactly one sandbox and account, expires after ten minutes. Verification, staff and password links are separate single-use flows. |
| Slot | One occupied UTC hour per unit and sandbox, with the reservation or service record as its owner. A unique index enforces exclusivity. |
| Job | Transactional outbox record with delivery payload, due time, lease key, lease deadline, retry count and outcome. |
| Result | Cached response keyed by session, action and idempotency key. Expires after 24 hours. |

The aggregate is deliberately bounded to small, disposable demos. It simplifies consistent role projections and financial updates. A busy public service would need separate tenant, booking, ledger, attachment and message collections, pagination throughout, retention controls and load testing before reaching the MongoDB document size limit. Secondary indexes cover catalogue category and status, company and booking references, assigned drivers and start times, email, session membership, slot ownership, job polling and expiry.

A write reads a snapshot, checks actor and state, reclaims expired holds, and updates the aggregate with its previous version as a condition. Replacing occupied intervals deletes the specific prior owner's slots and acquires the entire new set inside that transaction. A failed change rolls back the deletion. The unique compound index on sandbox, physical unit and UTC hour provides a second conflict check. MongoDB transient errors trigger bounded retries. A confirmed hire no longer participates in the checkout expiration check. Critical UI submissions also carry request keys. Reusing the same key for a different intent is invalid client behaviour.

## Availability

- Window boundaries are whole hours with explicit ISO offsets. The API rejects ambiguous instants, closed dates, out-of-hours handoffs, negative intervals and windows longer than about 31 days. Rental periods are half-open. Equal endpoints are allowed for successive bookings only when preparation and turnaround permit them.
- Select a physical unit for an entire hire. A combined basket uses the largest preparation and turnaround buffer across its lines. Accessories have finite stock. Delivery requires two available vendor time slots, a recognized Austin-area address and the configured service radius. The address model uses fixed neighbourhood coordinates and an approximate distance. It does not perform street-level geocoding.
- The first available eligible units are selected deterministically. The order records their identifiers. An equivalent replacement requires a fresh conflict check and preparation. An overdue machine remains blocked even beyond its planned dates. A departure check rejects a second dispatch until the first hire has returned and cleared.
- Weekly rates cover seven local days. Whole local days use the daily rate, including 23- and 25-hour clock changes. Remaining actual hours use the hourly rate capped at a day. Remaining days and hours are capped at a week. The sample cancellation formula is fixed. Terms, rental prices, delivery amounts, deposits and platform commission are configurable. Booking snapshots retain the accepted terms and commission.
- The sandbox clock starts on a fictional Friday. Its labelled controls advance business deadlines. Checkout holds also expire after ten real minutes. Requests expire by the earlier of the start time or 24 hours. Session, invitation and handover-code expiry always use wall time.

## Access boundaries

| Actor | Read and write scope |
|---|---|
| Guest | Published offers, reviews, stores, estimate, comparison and guest cart. Sign-in is required to reserve. |
| Renter | Own hires across vendors, handover code, changes, cancellation, receipts, support, dispute responses and review. |
| Owner | Own company, staff, branches, fleet, orders, policies, financial records, payout and vendor replies. |
| Fleet | Company and permitted branch operations, unit scheduling, order preparation, collection and inspection. Vendor earnings and payout commands are restricted. |
| Driver | Only assigned stops and operating details, serials, route events, proof and collection. Cannot retrieve the renter’s code. |
| Support | Assigned conversations, relevant bookings and claims, evidence and recommendations. Can moderate reviews. |
| Admin | Marketplace applications, listings, users, commissions, reports, adjustments, audit and failed jobs. |

The demo role selector deliberately permits entry into the seeded identities within a visitor’s own isolated copy. It is a presentation tool. Shared invitations fix the second session to its selected role. Changing accounts rotates the session, clears role-dependent query data and reopens the event stream. Disabling staff revokes sessions. Private support notes stay out of the renter and vendor responses.

## Order transitions

| Condition | Allowed outcome |
|---|---|
| Available quote | Renter starts a ten-minute hold. A quote alone does not allocate inventory. |
| Hold | Renter accepts terms and confirms simulated payment. Instant offers confirm. Requests wait for a vendor decision with no capture yet. Abandoned holds expire. |
| Pending | Approval attempts payment. Rejection, expiration and failed payment release reserved stock. |
| Confirmed | Vendor may prepare and assign a driver. Renter may change the dates. A cancellation releases inventory and settles the refund. |
| Ready | A delivery driver accepts, begins the route, marks arrival and validates the code. For pickup the yard validates it. |
| Delivered | The renter acknowledges receipt to activate the hire. |
| Active | A compatible paid extension retains the unit. For delivery a driver starts collection. For pickup the yard can receive the return directly. |
| Collected | Staff compare evidence and meter readings. An inspected clean return completes the rental. A claim freezes the hold and places the machine in service. |
| Disputed | The renter challenges, support recommends or escalates, and an administrator resolves. A vendor can withdraw a claim. A separate service decision clears damaged equipment. |
| Completed | The renter can review once. The owner or admin can disburse eligible funds. Refund failures block payout until retried. |

## Money, events and evidence

All persisted amounts are integer cents. Jobs never send money. The local payment service validates a scenario and applies its events and balanced journal entries in the same transaction. Duplicate event references have no further effect. A late charge or failed deposit authorization posts a reversing entry. The original invoice keeps the captured quote. A receipt reflects current totals. A change adds history and a damage decision creates a separate downloadable adjustment.

| Case | Rent and travel | Security hold | Applied | Released | Renter cost | Vendor | Platform |
|---|---:|---:|---:|---:|---:|---:|---:|
| Clean | $440 | $300 | $0 | $300 | $440 | $404 | $36 |
| Claim of $120, award of $75 | $440 | $300 | $75 | $225 | $515 | $479 | $36 |

The fee is 10% of the $360 base for these examples. Delivery, collection and damage recovery are excluded. Security authorizations use separate memorandum accounts. Revenue equals captured rental less refunds plus applied damage. Vendor entitlement equals revenue less commission. A disbursement reduces the outstanding vendor balance. Clean releases never count as a refund. Late cancellation retains half the base rent. Vendor cancellation returns the full outstanding charge.

Server-sent events carry invalidations only. Every refresh runs through the authorized projection. The worker claims pending or expired leases, checks the recipient and stale reminders, stores each simulated delivery once and records its outcome. It uses up to four attempts with delayed retries. Administrators can retry a failed job. A disabled worker leaves saved orders intact. In-app alerts are part of the booking write.

Media is decoded, rotated, resized and encoded as WebP outside the static root. Access uses scoped references. Documents are rendered from stored snapshots at authorized download time. CSV amounts are cents. Reports use inclusive local date filters and rental start dates for financial counts. Booked unit hours are clipped to the period. Fleet utilization divides them by total non-retired fleet hours less scheduled service downtime. Search counts deduplicate the same session, query, location, dates and fulfillment choice within a minute. They are activity counts, not an attribution model.

