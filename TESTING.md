# V14 checks · 30 December 2026

Node.js 24 passed type checking, the production build, the SQLite suite and the PostgreSQL replay via PGlite. The two database runs each finished 767 application requests, including expected denials. The new planner suite includes 2,016 possible arrival checks. The portable test exercises ranged video delivery, captions, registration, inventory, restart and restoration. In a local browser the homepage and practice farm were exercised through the reserve, late arrival, budget and cost explanation.

Cloud provider checks use test doubles. No live services, card charges, customer outcomes or production performance were validated. Vite reports large chunks, including the optional Mapbox client.

Run `node tests/v14.mjs` and `node tests/pilot.mjs` from the extracted directory. For the full development suite follow README.md.

# V13 checks

Run npm test, npm run test:pg, npm run typecheck, npm run build and npm run test:pilot. tests/v13.mjs covers reserve volumes, delay, budget tradeoffs, pump faults, sample-size guards, simulation repeatability and monthly economics. The two database replays exercise follow-ups, signed-in owner tracking, invalidated previews, duplicates and cross-farm isolation.

# V12.1 checks

Run npm run typecheck, npm test, npm run test:pg, npm run build and npm run test:pilot. The learning suite covers chronological backtesting, excluded readings, comparison thresholds, delivery timing, equipment constraints and financial input validation. The workflow suite includes simulated FreeAI responses, confirmation checks, cache isolation and owner queries. The PostgreSQL replay uses PGlite. The following V12 results are historical.

# HERDORA verification

## V12 · 30 December 2026

The release was checked locally using Node 24 and fictional records. Commands are run from the extracted project root.

| Check | Result |
| --- | --- |
| `npm run typecheck` | Passed for the included TypeScript targets. |
| `npm test` | Passed, including 745 counted workflow requests on SQLite, 101 scenario balance cases and the existing scale, provider and offline suites. |
| `npm run test:pg` | Passed the 745-request workflow on PGlite using the PostgreSQL adapter. This is a local compatibility test. |
| `npm run build` | Passed. Vite reports a size warning for the optional Mapbox bundle loaded on demand. |
| `node tests/pilot.mjs` | Passed asset, registration, correction, restart, login, SQLite backup, integrity and restoration checks. Run after the build completes. |
| `python3 tests/browser.py` | Passed in headless Chromium with desktop, 390 px and 320 px layouts. Covered new owner setup, routine and heat scenarios, pump outage, data entry, history, assignment outcome, draft approval, downloads, Arabic layout and practice isolation. |

The browser test requires Python Playwright and Chromium. Set `CHROMIUM_PATH` to use a locally installed binary. Set `AXE_PATH` to the axe-core script for scoped automated checks. These passed on the tested morning and form views, including the dark dashboard and small Arabic layout. This is not a full accessibility audit. The existing app contains English-only screens. Physical phones, external AI and mapping services, production hosting, independent security testing and farm trials remain unverified.

Earlier test notes below describe other releases.

## V10 · 30 December 2026

- Node 24. All four commands exited successfully. Run from the root of the extracted source.
- `npm run typecheck` checked the application and host adapter. The Deno function is bundled separately and verified through deployment.
- `npm test` passed the gateway, offline queue, scale, routing and SQLite workflow suites. The workflow suite exercised 660 requests including cross-farm checks, changes to linked inputs, stale revisions, approval replay and account recovery.
- `npm run test:pg` passed the 660-request workflow suite against a fresh PostgreSQL-compatible PGlite database with the same migration and SQL adapter. It is a local test. It does not issue test mutations on customer farms.
- `npm run build` produced a split public and workspace client, the Sites server and the Supabase function bundle.
- An authenticated FreeAI probe checked the model list, a Chat Completions response and a validated short list of scenario priorities. A short response limit and a timeout initially prevented validation. The final live practice test returned two allowed priorities.
- A hosted rollback rehearsal checked the importer, isolated demo creation and a full dashboard read. Live verification used only practice data, including a 480 L draft, a second read and logout. Tests never placed a supplier order.
- Local browser verification covered the public page, practice session and all three heatwave strategy summaries. The complete UI was not tested on every device or across all languages. A production backup restore was not run.

Previous test notes below describe the release active at the time.


## V9 · 28 December 2026

- Run `npm test` under Node 24. The workflow harness now applies all 11 migrations. Its 630 counted requests include expected denials. Direct device ingestion checks also verify wrong units, expired measurements, replay, isolation and revocation. The test uses a local SQLite adapter and simulated devices.
- Thirty fixed English and Arabic prompt examples cover selection of the two new reasoning paths, context and deferral to existing handlers. These are regression cases. They cannot estimate user-level accuracy. Synthetic checks include 300 resource projections with a conservation invariant, historical forecast replay, offline queue conflict handling and private rate comparisons.
- The duplicate confirmation check accepts either order of completion and requires one success, one rejection, one stored receipt and one confirmation event.
- In a managed browser preview the 80-second film loaded, Bella’s case showed four animals in the week, two pending follow-ups, and the delayed hay gap changed from 720 to 1,440 kg with a 20% increase in demand. Physical sensor integration, field reconnect, end-to-end accessibility, independent security review and customer validation remain open.

The remaining sections record earlier versions.


## V8 · 27 December 2026

581 handler requests include the previous regression suite and expected failures. Added first-shortage routing, saved limits, private per-farm memory, role checks, 16 concurrent forecast reads, competing approvals, stale inventory, rolling forecasts, Arabic follow-ups and a local SQLite backup and restore comparison. See [V8](docs/V8.md) for the synthetic scale checks and their limits.

## V7 · 27 December 2026

490 handler requests through independent demo and registered sessions. The new checks include the combined case, scoped group selections, duplicate and stale previews, cross-account denial, rechecking remaining work, monthly follow-ups, Arabic queries, date ceilings and offers that cannot satisfy both constraints. Separate assertions cover foreign keys, SQLite integrity, offer dates, refund assumptions and per-order break-even. Requests include expected rejections. They are not 490 independent end-to-end tests.

Browser checks covered the public case button, related notes, delivery deadline and budget, changing just one condition, choosing a subset, confirming its demo task, the weekly view, fee sliders, deck jump control, keyboard navigation and pause/resume controls. The One workspace had no horizontal document overflow inside 360 and 820 px preview frames. The narrow screen also rendered a case. These are Chromium checks. Physical devices and assistive technologies remain untested.

## Automated

Run `node tests/workflows.mjs` with Node 24. It initializes a fresh in-memory SQLite database from all nine migrations with foreign keys enabled. A D1-compatible wrapper runs the production handlers and batches. A memory-backed object store supplies the file operations.

The V6 run passed 426 handler requests, including the 324 baseline requests, plus assertions for data, roles, expected rejections, foreign keys and database integrity. It covers registration, login and logout, farm and group actions, records and corrections, unknown animal data, original intake answers, professional approval, booking conflicts, proposed time approval, clinic isolation with a shared vet, documentation, reminders, access withdrawal, protected photos and files, simulated billing and demo role isolation.

Additional cases cover public pricing only, restricted rosters, distinct animals in non-overlapping windows, corrections, separate groups and species, scoped review consent, reply, withdrawal, field submission deduplication, call participants and transitions, pilot contact privacy, optional model requests, server-priced Stripe Checkout, invalid webhook signatures and duplicate events. Provider tests use local fixtures. Run `node tests/field.mjs` for encrypted device storage and incorrect passphrase handling.

Use `node_modules/.bin/tsc --noEmit` to check types. Build the deployment archive with the Sites build helper. No external keys are needed.

## Manual

The browser walkthrough used local D1 with fictional data. A farmer recorded an observation for Bella, reused it in guided intake and submitted a request to Dr. Maya Chen. The assigned demo vet reviewed her history, accepted, documented the visit and added a dated follow-up. The farmer view retained all three record types and the care task after a reload.

Checked the landing page at desktop, 820 and 390 CSS pixels, plus phone-width dashboard, appointments, patient tabs and presentation. Browser-injected cursor attributes produced a development hydration warning. The rendered controls remained usable.

The Herd Intelligence walkthrough also exercised a returning demo farm, sample loading, sharing three notes with a second demo vet, switching roles, replying and reading the response on the farmer view. The field page reported offline readiness. Physical offline reconnect and two-peer calls have not been verified.

## Not covered

Physical devices, assistive technology, hosted R2 byte transfers, independent penetration and privacy review, backup and load testing, real professional identity checks and external integrations remain unverified. Hosted release status verifies publication only. The browser walkthrough used the local preview.

## One and Market

The extended suite checks ambiguous names, tag lookup, intent parsing, incomplete inputs, consent, privacy, model mocks, invalid JSON shape, timeouts, simulated 429 responses, review, cancellation, expiry, replay, task completion, currency separation, same-tenant supplier discovery, business review, trial permissions, quote lifecycle, commission snapshots, refund exclusion, catalogue upgrade and demo reset. The database passes SQLite integrity and foreign-key checks.

The local browser check covered a fictional record, an approved observation and a subsequent read, the Arabic One layout at 390 CSS pixels, an 810-pixel catalogue view and a farmer-to-supplier quote and response. No physical microphone, provider billing, real clinic approval, real supply order, multi-device visit or end-user interviews were tested.

## V6 · 26 December 2026

The baseline passed 324 production handler requests. The expanded suite passed 426 on Node 24. These are requests across workflows, including expected failures. The harness uses a distinct visitor address for each independent browser. It applies migrations 0001–0007, enables foreign keys and checks final database integrity. The field encryption test, TypeScript without emit, diff whitespace check and production build passed. There is no lint script in the project.

New checks cover the five brief prompts, duplicate-tag clarification, pronoun resolution, clear history and the eight-turn limit, a note plus a dated task, time filtering, a daily briefing, consent, tampering, replays, stale slots, expired offers, unmatched units, shipping, private links, scoped access, dispatch, disputes and recorded refunds. Membership tests exercise invitation, acceptance, worker and manager restrictions, owner-only requests, revocation and a second farm. Direct DeepSeek uses a simulated response. No key is needed to run the suite.

A local browser session saved a fictional Bella observation, opened history plus vet times, checked the prefilled concern, consent and fee, confirmed a request and verified its Requested status from her profile. The sample pair showed USD 155 against USD 165. An earlier CSS selector conflict broke the comparison columns. After separating the styles, the phone quote result and tablet daily briefing fit their 360 and 820 pixel frames without page width overflow. The desktop brief linked to records and the feed ledger. These are manual browser checks. Real animal assessments, provider licensing, interviews, settlements and physical devices are outside this verification.
