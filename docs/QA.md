# Testing Rentora

Use Node.js 24, run `npm ci` and start the dedicated MongoDB replica set with `npm run setup:demo`. Browser tests also require Chromium. Install it with `npm run browser:setup` or set `CHROMIUM_PATH` to your Chromium executable.

## Test commands

| Command | Coverage |
| --- | --- |
| `npm run lint` | ESLint rules for application code, scripts and tests |
| `npm run typecheck` | TypeScript checks across the workspace |
| `npm test` | Rate caps, daylight saving time, blocked inventory, cancellations, approval, maintenance and branch permissions |
| `npm run test:integration` | Sign-in, concurrent reservations, file access, payment retries, disputes, reports and worker recovery |
| `npm run build` | Compiles the API and worker, then bundles the React client |
| `npm run test:e2e` | Runs Playwright against the compiled application on local port 5067 |
| `npm run smoke` | Checks API readiness and the two-day excavator quote against the running server |

Use `npm run verify` to run all checks except the live smoke test. The integration and browser runners create and remove isolated databases prefixed with `rentora_test_`. The browser suite writes screenshots in the test output directory.

## Manual checks

- Submit the same reservation twice with a single idempotency key and confirm that it creates one booking.
- Try reserving the last available unit from two sessions in the same demo. One request should succeed and the other should receive a conflict.
- Compare the two settlement paths in the [demo guide](DEMO.md). The $300 deposit should be fully accounted for after either return.
- Use a narrow screen and a keyboard to try the calendar, sort menu, filter dialog and image picker. Escape should dismiss an open picker before its parent dialog.
- Open an invitation in another browser profile. Confirm that it grants the chosen role without access to the demo clock or role switcher.

## Scope

The seeded clock, delivery route, payments, inbox and sample media support repeatable local testing. External payment settlement, live dispatch and message delivery require separate integrations.
