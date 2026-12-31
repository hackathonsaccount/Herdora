# V10 · Whole-farm upgrade

The V9 audit identified an existing livestock data model, account and membership rules, offline field capture, resource planning and a role-separated clinic and supplier workflow. The upgrade retains those services and introduces revisioned operational records and a single reviewed planning sequence. See docs/V10.md for decisions and TESTING.md for results.

## Earlier work

# Development log

## December 24, 2026

Started with the supplied product requirements and visual update in an empty workspace. Chose the hosted React and Worker stack with D1 and R2. Created a pixel-art landscape, consistent animal and staff sprites, a medical cross and sprout mark, and a readable data interface.

Implemented role-based views, conditional bookings, persistent messages, append-only events, reminders, admin operations and simulated billing. Kept simulated professional profiles separate from registered professionals. Added isolated sample data and a repeatable test fixture.

Applied the schema locally. Walked through a virtual request for Bella in the browser, switched to the assigned demo vet, accepted, completed the visit and checked the dated follow-up in the farmer’s record. Adjusted contrast at the illustrated hillside, tested phone-width layouts and checked intake progression. Added weekly event counts and preserved the current demo when revisiting the showcase. Split the UI into feature modules and tightened concurrent appointment writes.

## December 25, 2026

Inspected the existing site, schema, integrations and documentation. Ran the original preview and 81 handler checks before editing. Kept the Worker, D1, R2, existing account system and farm art.

Rebranded the site as HERDORA. Added a patient marker, interactive record preview, role handoffs, FAQ and keyboard-controlled presentation. Extended the farm workflow with optional animal details, reminder preferences, group renaming and archival, documents, original intake answers, linked corrections, treatment details and mobile profile tabs.

Separated declined requests from cancellations. Added practice-assigned bookings, a weekly agenda, farmer approval of reschedules and per-visit access withdrawal. Added simulated subscription failure and operational activity reports. Applied migrations 0002 and 0003 locally. Expanded tests to 155 requests and checked the connected journey in the browser.

## December 25, 2026 · Herd Intelligence

Added a public case walkthrough, chart and evidence selection, opt-in vet review and reply workflow, encrypted field queue, a small local classifier, optional cloud tagging, virtual visit signaling and optional hosted subscription checkout. Added a pilot form, admin follow-up stages and an editable pricing example. Expanded verification to 214 handler requests, mocked provider tests, field storage checks and a browser tour of the review workflow. No commercial, clinical or pilot results are claimed.

## HERDORA One

1. Audited the v4 project, migrations, authorization, test fixtures and deploy path. Ran 214 handler requests and field storage checks. Findings are in docs/ONE.md.
2. Added farm-scoped tasks and cashbook storage, feeding records, a simpler overview, regional preferences and a review queue for deletion requests.
3. Added owner-scoped One reads and expiring, single-use action previews. Inference is opt-in with a constrained intent vocabulary. The two-language panel also supports browser-dependent speech and local fallback.
4. Added supplier registration, review, catalogue, reports and scoped two-party requests. Animal data stays out of supplier responses.
5. Added trial reports for suppliers, vets and practices. Rates are fixed per request. The market ledger models completed fees by currency and reverses them on a recorded refund. No payouts or real orders are processed.
6. Added a right-to-left Arabic introduction and One interface, farm-zone reminders and separate totals per currency. Other workspaces remain English and subscription simulations remain in USD.
7. Completed demo entry points, a reset flow, market replies across roles, updated pitch and pricing hypotheses. Tested 324 local handler requests plus field storage, type checks, production build, client secret scan and browser workflows. The pilot plan covers interviews that have not yet been conducted.

## V6 · 26 December 2026

Audited the V5 release and routes before editing. Baseline ran 324 request checks, the encrypted field check and TypeScript. See docs/V6.md. V5's previous gateway free model remains the deployed selection. Direct DeepSeek is an optional server configuration.

Extended the same Worker, React app and authorization model. Added migration 0007, farm switching, invitation roles, visit grant expiry, scoped conversation turns, a tool registry, immutable approvals, combined observation and reminder writes, vet availability and price comparisons. Added a private supply link, daily briefing, business model controls, alternate pricing scenarios, a timed presentation and a customer research protocol.

The final local suite passed 426 requests. Previews caught a quote CSS conflict and crowded phone suggestions. The corrected phone layout uses compact labels. The sample farm was used to exercise confirmation, availability, price differences and linked records. The existing pilot form, live payment settings and free cloud-provider preference were preserved.

## 27 December 2026 · V7

Upgraded One from the V6 baseline with source-linked group investigation, weekly follow-up checks, deadline and price trade-offs, record lookup, feed scenarios, reviewed batch reminders, responsive evidence views and a timed pitch mode. Added migration 0008 and expanded the handler suite from 426 to 490 requests. The pricing model includes negative margins. Live payments remain off. See docs/V7.md for the acceptance scenarios and limitations.
