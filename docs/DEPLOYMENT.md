# Local builds and deployment boundaries

## Run the compiled application locally

Use Node 24 and a working MongoDB replica set as described in [the README](../README.md). Run the commands at the root of the repository.

```sh
npm ci
npm run setup:demo
npm run build
npm start
```

Open [the compiled demo](http://localhost:5000/demo). Express handles both the API and SPA navigation. The worker runs beside it. `npm run api`, `npm run worker` and `npm run web` launch the source processes individually in development. The live API probe is `/api/v1/health` and primary readiness is `/api/v1/ready`. Startup fails if the database is unavailable. Setup creates the indexes and template before you open the demo.

## Docker Compose alternative

With Docker and Compose installed, stop other processes on 5173 and 27127 first.

```sh
docker compose up --build
```

Open [the container demo](http://localhost:5173/demo). The app waits on the single-node MongoDB health check, generates its configuration inside the container, then runs the API and worker. The host port mappings use loopback. MongoDB advertises its loopback address for native clients. The app container uses the Compose service name with a direct replica connection. Database and uploaded media use named volumes. Recreating the app container can rotate its locally generated signing secret and end old browser sessions. `docker compose down` stops the stack with volumes retained. Do not use a volume deletion flag for data you want to keep.

## Configuration

| Variable | Local default or requirement |
|---|---|
| DEMO_MODE | true for the portfolio app. Set false with a separate ordinary database to remove the fixture picker, invitations, clock, sandbox reset and seeded data. |
| MONGODB_URI | `mongodb://127.0.0.1:27127/rentora_demo?replicaSet=rs0`. Use a unique database per environment. |
| SESSION_SECRET | Generated on setup. Keep it private and persistent. No external credential is needed. |
| MONGOD_BIN | Optional full path of a local Community Server executable for automatic startup. |
| BIND_HOST and PORT | 127.0.0.1 and 5000 for the API. Keep Vite’s development proxy target in sync when changing the port. |
| SECURE_COOKIES | false for loopback HTTP. Use secure cookies behind correctly configured HTTPS. |
| CHROMIUM_PATH | Optional Playwright browser executable path for the test runner. |

## Scope of this release

Rentora runs as a local demonstration. No deployment, payment processor, card capture, SMS transport, identity provider or commercial map service is configured. In standard mode start against a different empty database and rerun setup. That mode is a development baseline. Account administration, verified external mail delivery, payment infrastructure and production operating procedures still need implementation for a commercial launch.

A future hosted demo needs an always-on API, worker, writable replica set, private media directory shared across processes, HTTPS, correct proxy headers and a persistent cookie secret. Keep sandbox lifetime and upload limits, protect the private volume, review the demo role picker and restrict it to synthetic data. Back up the database and media together. Revisit horizontal scaling, retention, bulk exports, abuse controls and monitoring before inviting public traffic. Test the restore process and local simulator boundaries before exposing it. Hosting may incur costs. This project is intended to run locally.

