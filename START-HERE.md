# HERDORA V9

[Open HERDORA](https://herdora.muhammad-har-7613.chatgpt.site/) · [Watch the film](https://herdora.muhammad-har-7613.chatgpt.site/demo) · [Visit the clinic desk](https://herdora.muhammad-har-7613.chatgpt.site/demo?clinic=1)

## Demonstrate three decisions

1. Choose **Run Bella’s case**. Ask One “Case review for COW-001”. Compare the original note with the weekly herd pattern. Inspect any suggested reminders before approving them.
2. Ask “All deliveries 10 days late”, then “And if usage rises 20%?” The sample hay shortfall rises from 720 kg to 1,440 kg. Open the digital twin to explore stock, timing and pack sizes. Ask “Reset to baseline” to clear the scenario.
3. At the clinic desk, follow a callback from assignment through a retry to contact. The report counts completed calls. Use the calculator to explore how much time the practice would have to save to justify the proposed fee.

## What's new in this release

1. HERDORA One shows case evidence, comparable herd observations and open follow-ups.
2. English and Arabic prompts support context for follow-up questions and draft actions.
3. Forecasts compare three methods using past records and display benchmark error.
4. The digital twin models up to 12 resources and 12 planned deliveries per resource.
5. The purchase planner estimates shortfalls, pack quantities and quote coverage with daily CSV export.
6. Saved counts help check usage assumptions. A revocable gateway connection can suggest a fresh count for owner review.
7. Offline field notes retry transient failures and hold conflicting animal tags for review.
8. Practice reporting shows callback completion, retries and workload by owner over 30 days.
9. A clinic pricing calculator and a guided demo illustrate the business case using fictional data.
10. Bounded request handling, account isolation checks and regression tests cover failure paths.

## Run and inspect

Read [README.md](README.md) for Node 24 setup and the local database, [docs/V9.md](docs/V9.md) for the workflow and gateway instructions and [TESTING.md](TESTING.md) for test coverage. After installing dependencies with `npm ci`, run `npm test`, `npm run typecheck` and `npm run build`. Use a fresh local database for the setup example. Keep your own credentials outside the source tree.

The presentation folder contains the existing 80-second launch film in full HD and its English subtitles. The public folder contains the smaller web edition and earlier tours. The film shows the earlier product workflow. Use the live demo for the new V9 features.

The archive contains application source, example data, migrations, documentation, tests and media. No production database or secret credentials are included. The examples and benchmarks use synthetic data. Forecasts estimate reporting activity. They do not diagnose animals. Payments remain off. Physical hardware, field conditions and commercial results still require testing.

To verify the files on Linux, run `sha256sum -c SHA256SUMS` inside this directory.
