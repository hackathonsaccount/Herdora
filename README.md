# HERDORA V9

Start at [the 80-second film](https://herdora.muhammad-har-7613.chatgpt.site/demo), [the clinic desk](https://herdora.muhammad-har-7613.chatgpt.site/demo?clinic=1) or [the V9 guide](docs/V9.md). HERDORA One connects a dated farm observation to a herd comparison, existing follow-ups and a decision the farmer can review. The demo uses fictional records and prices.

A farmer can find a change in an animal's history, review an available veterinary visit and compare delivered feed prices. The supplier sees a purchasing request. The vet receives access through the approved visit. Each farmer can link the work to one animal without exposing its medical history to the seller.

See the previous [three-minute walkthrough](docs/DEMO.md), [tool contracts](docs/TOOLS.md) and [evidence-based review](docs/V7.md). See [competitive positioning](docs/competition-v6.md) and the [research and business plan](docs/pilot-v6.md) for the proposed Al Ain pilot. Direct DeepSeek needs a server credential for a live test. The optional Inferdex configuration uses the free model by default and falls back to local interpretation. Payments are off.

Better Veterinary Care. Healthier Herds. Smarter Farming.

HERDORA gives farmers, veterinarians and practice schedulers a shared way to follow cattle and sheep care. Each animal has a persistent history. The server evaluates each visitor’s role, farm, practice membership and appointment access.

## Launch demo

Open the [three-minute pitch](https://herdora.muhammad-har-7613.chatgpt.site/story?mode=pitch) or [Run Bella’s case](https://herdora.muhammad-har-7613.chatgpt.site/one) on a fictional farm. Check the source notes, ask who still needs a follow-up and test the price of next-day delivery. One now connects records, open work, appointment availability and delivered quotes in one request. Weekly reviews and feed expense scenarios use the same farm data.

## Try it

Open `/one` and select **Try HERDORA One**. Ask “How is Bella doing?”, then choose the suggested observation and confirm it. Open **Supply market**, request a quote for pasture hay and reply as the sample supplier. The Arabic entry point is `/ar`. See [audit](docs/ONE.md), [pilot plan and comparisons](docs/PILOT.md) and [deployment configuration](ENVIRONMENT.md).

Open the public site and choose **Try the demo**, then **Farmer demo**. Open Bella (COW-001), add an observation, choose **Use in intake** and request a visit. Switch to the chosen fictional veterinarian, accept the request and complete the consultation with a follow-up date. Return to Bella’s farm record. The sample workspace also includes a practice and a sandbox administrator. Use fictional information only.

A second tour starts at `/intelligence`. Select **Try Herd Intelligence**, send the three sample observations for review, reply in the demo vet role and return to the farm. The sample farm stays isolated from registered accounts. The threshold and category classifier are illustrative. No diagnosis or professional verification is implied.

Open **Pitch deck** in the footer or go to `/story` for the interactive presentation. Use the Previous and Next buttons or the left and right keys. See [the guided demo](docs/DEMO.md).

## Visual design

Use the moon or sun in the header to switch themes. Your browser remembers the setting. The Grove pixel typeface ships in `public/grove.woff`, with its source in `scripts/build-grove.py`. The theme styles live in `app/grove.css`.

## Development

Use Node 24 and npm. Install the locked packages with `npm ci`, then run `npm run build`. The app uses React, TypeScript and Vinext on Cloudflare Workers. D1 provides SQLite and R2 stores protected files. The bindings are configured in the hosting manifest and Vite configuration.

For an empty local database, apply the eleven SQL migrations once in sorted order. For an existing installation, run only pending files.

```bash
for migration in drizzle/*.sql
do
  node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file "$migration" || exit 1
done
npm run dev
```

Use the managed preview launcher in a Sites workspace. The first demo selection seeds its own farm. A normal farmer registration creates an empty farm. Run `node tests/workflows.mjs` for isolated handler tests and `node tests/field.mjs` for device storage and `node_modules/.bin/tsc --noEmit` for type checking.

## Deploy

Keep the existing project ID, D1 binding and R2 binding in the manifest. Build with the Sites build helper, use the Sites source workflow to push the reviewed commit and package its Worker, client assets and migrations. Deploy the matching archive to the existing public site and wait for a terminal status. Hosted migrations run automatically before deployment. Local data stays local. Do not edit an applied migration.

Read [environment and setup](ENVIRONMENT.md), [architecture](docs/ARCHITECTURE.md), [test coverage](TESTING.md), [remaining work](TODO.md) and [development history](DEVELOPMENT_LOG.md).
