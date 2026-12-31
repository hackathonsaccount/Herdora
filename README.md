# HERDORA V14 · One

Extract everything and open **START-HERE.html** for the film, water planner and clinic worksheet. For the complete application use Node.js 24 and run `node pilot.mjs` in this folder. No package installation or API key is needed to run the included pilot.

See [the V14 demo guide](docs/V14.md) for the exact questions, commercial assumptions, provider roles and files. This is a local evaluation release. It does not change or connect to an existing public site.

## What changed in V14

One can explain delivery deadlines, identify the smallest viable order, show the price of a missed constraint and undo a change. It keeps short-lived planning context through follow-up questions. The private forecast check tests two error adjustments against a baseline using only earlier observations. The clinic exercise compares ten paired timings and exports the assumptions and results. The Devpost film is in public/HERDORA-V14-Devpost.mp4.

Open **Practice farm** and **Ask HERDORA One**. The sample tank opens at 24,000 L. Seven days of heat bring demand to 24,480 L. Compare a delivery with 10% less irrigation and list feed prices. Ask **Protect the reserve**, then **What if delivery is 6 days late?** or **What if the budget is 8?**. The planner selects the most exposed linked tank first. It tracks the tank, delivery assumptions and reserve target across related questions. Review the quantities before doing anything in the field.

- **One** checks access, stale stock, timing, available supply and the purchase cap before comparing linked operating estimates. Use your farm currency for per-delivery fees and caps. The price of water consumed is already in operating costs. An optional FreeAI call ranks the supporting checks using aggregate evidence. Numerical calculations, constraints and saves stay with the application.
- **Track this forecast** stores the original seven-day scenario before additional orders. One matches it to the opening count on day eight. The journal shows the latest 60 private tracked scenarios and counts only matching source, tank, unit and day. Deliveries or changes in demand can affect the result. **Export water plan** creates an SVG with the source name, pricing and totals. Review it before sharing.
- The **shortfall range** uses 512 deterministic resamples of adjacent pairs of daily relative errors across the last 31 days. It needs at least seven eligible comparisons, four adjacent pairs, a recent measurement, current stock and an accessible pump. The displayed percentiles describe a conditional scenario and are sensitive to irregular counts. They have no field calibration. Check the practice example in Morning Rounds to explore this without storing invented observations.
- **Pricing** and **Billing** contain a subscription stress test. Check monthly contribution, break-even and doubled API costs. Charges remain off. Use the existing simulated checkout for testing.
- The server and local build retain existing farm items and database versions. The application needs no new database migration from V12.1. Hosted secrets are excluded from the ZIP. Never use real data in the sample workspace.

## Features carried forward

This release combines the V11 Atlas, cashbook, herd and clinic workflows with V12 daily counts and assignment outcomes. The public practice farm uses fictional records. The hosted application keeps its Supabase data model. No new database migration is needed for an existing V11 deployment.

- Start at **Try a heatwave**. Switch scenarios, inspect the daily tank chart and open the same scenario in practice. Previous practice edits can change results.
- In **Morning rounds**, open **Would a delivery fix it?** Compare an on-time and late delivery. List prices exclude fees. The preview never changes the purchase draft.
- **Forecast accuracy** compares saved baselines with the next morning. After three comparable pairs each later day tests a correction fitted to older errors. At least three test days and a 10% reduction in mean absolute error unlock a separate sensitivity scenario. Delivery days, stockouts, missing pairs, changed links and constrained withdrawals are skipped. Unlogged events can still distort results. The fictional example runs only in the practice panel.
- Ask **Check forecast accuracy** in One for the owner's saved results. **Prioritise with FreeAI** sends a limited summary on demand and caches valid decisions per farm and scenario for one hour. Local calculations and approval checks remain available independently.
- **Business** compares two expenses in the same category and currency after you supply their quantities and confirm equivalent units. Export the difference as a CSV. The difference is a comparison against an earlier unit price, independent of net profit.

For the website, publish the matching Supabase function and site bundle together. The included local pilot uses its own SQLite file and has no hosted credentials.

HERDORA helps an owner answer three questions each morning. How much water and feed do we have? Where could the supply fail this week? Who is following up?

## Run the included build

Use **Node.js 24**. Extract the entire archive. Open a terminal in the extracted folder and run the following command.

```sh
node pilot.mjs
```

Open [the local app](http://127.0.0.1:4371) on the same computer. Keep the terminal open. Press Ctrl+C to stop. The packaged browser build needs no dependency installation. The two optional launchers run the same command on macOS and Windows.

- [Practice farm](http://127.0.0.1:4371/demo?whole=1) opens fictional livestock, fields, feed and a reservoir. Choose **Open the farm**. Practice sessions expire at midnight UTC.
- [New owner](http://127.0.0.1:4371/register) starts an empty farm. Use fictional details. Set the farm time zone and currency, then choose **Set up inventory**. This separate local account keeps its records after a restart.
- The supplied app runs on the loopback address. It has no hosted credentials. The local database and its backups contain private information in plain SQLite files. Protect them. The evaluation build is intended for supervised trials with sample records. Hosted multi-device use requires its own deployment.

## Try the morning workflow

1. Select **Heatwave** and inspect the last day of the chart. The original sample farm needs 24,480 L against 24,000 L available. Its shortfall is 480 L. Projected linked costs increase from USD 559.68 to USD 646.08.
2. Select **Test 10% less irrigation at list feed prices**. End stock becomes 456 L, still below the 3,600 L reserve. Linked costs reach USD 674.75 because this strategy removes the 5% feed discount. The irrigation target requires field verification.
3. Select **Pump outage**. A six-hour interruption blocks 450 L. Check equipment access. The simulator keeps stock and access issues separate.
4. Return to **Routine** and choose **Check stock**. Enter a measured count for one tank or ration. Blank fields keep their previous value. Entering zero records an empty tank or store. Review before confirming.
5. Open **Check pump pressure**, record the result and confirm. The field log and assignment update together. Review any suggested actions separately. Approving a purchase creates an internal draft only.
6. Choose **History** to review the last 31 farm days and download checks and outcomes. Use **Advanced view → Report** to export the active scenario, daily balances and evidence.

**Daily brief** retains the previous summary and Copilot. **Advanced view** retains the full simulator, farm links, risk review, records, finance and report. The existing **Advanced** home preference remains available. Choose **Morning rounds** from that screen to return. Use **All tools** or the mobile **More** menu for the remaining workflows.

## Local storage and backup

The default data directory is `~/.herdora-pilot-v12`. Set `HERDORA_PILOT_DIR` to an absolute private directory to use a different location. The pilot creates a database with uploaded objects inside it. The server listens on port 4371 unless `PORT` is set.

Run `node scripts/backup-pilot.mjs` with the same storage setting. It creates a unique directory under `backups`, checks the SQLite copy and prints its location. Store a protected copy off the device. To rehearse restoration, stop the server, copy the backed-up `farm.sqlite` into a fresh directory, set `HERDORA_PILOT_DIR` to that directory and start the server again. Sign in and check a known count before making any edits. Keep the original and the backup untouched.

## Development

```sh
npm ci
npm run typecheck
npm test
npm run test:pg
npm run build
npm run test:pilot
```

Run `npm run dev` for Vite with a temporary PGlite database. The development database resets on restart. Rebuild after editing client source. The bundled client uses the original files in `public` for local media to avoid duplicating the videos in the archive. The hosted path uses the standard Vite build and a separate Supabase function. Both ends must use V14. The build also regenerates START-HERE.html.

See [the pilot field guide](docs/PILOT-V12.md), [test notes](TESTING.md), [host configuration](ENVIRONMENT.md), and [remaining release work](TODO.md). The older walkthroughs and films describe previous releases.
