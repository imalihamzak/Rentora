# Rentora

Rentora is an equipment rental marketplace for Austin, Texas. Renters compare machines, reserve a specific time window and follow delivery. Fleet teams prepare and inspect each unit. Drivers record handovers, while owners and support staff handle payouts and damage claims.

![Rentora marketplace showing the equipment search, rental dates and categories](docs/screenshots/01-marketplace.png)

## Run locally

Use Node.js 24 with npm and either MongoDB Community Server or Docker Compose. Start from a fresh clone.

```sh
git clone https://github.com/imalihamzak/Rentora.git
cd Rentora
npm ci
npm run demo
```

Open [localhost:5173/demo](http://localhost:5173/demo) and choose **Try a rental**. Use **View as** to switch among 11 accounts across six roles. The [walkthrough](docs/DEMO.md) covers a successful rental and a disputed return.

On Windows x64, you can also double-click **Start Rentora.cmd**. The launcher can download portable copies of Node.js and MongoDB, builds the app, and opens the demo on the first available port from 5173 to 5182. Press Enter in its terminal to stop the demo. This option uses its own database on port 27138.

For a container-only setup, run `docker compose up --build` from the repository root. Use one startup method at a time.

All accounts, inventory and transactions are fictional. Payments, delivery updates, email and SMS run locally. Use sample details when testing.

## Follow a booking

| Step | What to try |
| --- | --- |
| [Search](docs/screenshots/02-search-map.png) | Compare rates and availability across nearby suppliers. |
| [Choose equipment](docs/screenshots/03-equipment.png) | Check the machine, rental terms and deposit. |
| [Check out](docs/screenshots/04-checkout.png) | Book the mini excavator for two days at $180 per day. Delivery and collection bring the total to $440. A separate $300 deposit is held. |
| [Schedule the fleet](docs/screenshots/05-fleet-calendar.png) | Assign a unit and driver, allowing time for preparation and turnaround. |
| [Deliver](docs/screenshots/06-driver-stop.png) | Follow the stop on the [mobile handover screen](docs/screenshots/07-mobile-handover.png) and verify the renter’s code. |
| [Inspect the return](docs/screenshots/08-return-inspection.png) | Compare readings and photos, release the deposit or open a claim. |
| [Settle](docs/screenshots/09-reconciliation.png) | Reconcile the $404 vendor payout and $36 platform commission. In the [dispute example](docs/screenshots/10-dispute-resolution.png), a $75 adjustment leaves $225 to release. |

![Fleet calendar showing reservations, service windows and assigned equipment](docs/screenshots/05-fleet-calendar.png)

## Project structure

| Directory | Responsibilities |
| --- | --- |
| [apps/web](apps/web) | React, TypeScript and Vite storefront, operations console and mobile driver views |
| [apps/api](apps/api) | Express API, MongoDB transactions, inventory allocation, account permissions and settlement |
| [apps/worker](apps/worker) | Notification delivery, lease recovery, reminders and expired reservations |
| [packages/shared](packages/shared) | Shared validation rules and types |
| [tests](tests) | Pricing and inventory rules, database integration and Playwright journeys |

## Development

The development server proxies API calls to port 5000. Setup creates a local session secret and a dedicated MongoDB replica set on port 27127. Run `npm run setup:demo` to check the database separately and `npm run dev` to start the API, worker and frontend. Use Ctrl+C to stop development, then `npm run db:stop` for the managed native database.

```sh
npm test
npm run test:integration
npm run build
npm run browser:setup
npm run test:e2e
```

The integration and browser suites require a running local replica set. `npm run verify` combines linting, type checking, tests and the build. Run `npm run smoke` with the API running to check the example quote.

[Architecture](docs/ARCHITECTURE.md) · [API reference](docs/API.md) · [Setup and deployment](docs/DEPLOYMENT.md) · [Testing](docs/QA.md)
