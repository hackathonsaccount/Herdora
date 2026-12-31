# V14 setup and deployment

The portable pilot runs with Node 24 and the prebuilt client. See [README](README.md) for local storage. The pilot uses SQLite, the existing schema files and a local object table. Its data does not sync to Supabase.

For hosted V14, build and stage the matching Supabase function and frontend together. The morning check uses the existing versioned farm items and resource plans, with no new hosted tables. Keep both components on matching versions when rolling back. Test the morning actions and a fresh login in staging before switching traffic. This release did not change or verify the live service.

The downloadable hosting manifest contains an empty placeholder. Configure a separate project and fresh credentials before any hosted deployment. The local app ignores the manifest.

## Hosting and database

ChatGPT Sites hosts the public application and its server-side bridge. Supabase runs PostgreSQL, the private file bucket and the application API. There is no separate hosting account to configure. Use the project ID issued for your own deployment.

### Supabase

The existing project has already applied migration `20261229170311`. Do not run the bootstrap again on a populated database. For a new Supabase project apply `supabase/migrations/20261229170311_herdora_whole_farm.sql` once inside a transaction, using the Supabase migration runner. The database needs citext in the extensions schema. The old SQL in drizzle/ is for the SQLite regression suite and local pilot.

Then apply `supabase/migrations/20261230111903_herdora_atlas_intelligence.sql` once in a transaction. Both migrations are already applied on the existing project. The runtime uses the hosted Supabase Auth admin API for opaque, farm-specific login identities, and uses private application sessions for access control. The public email in the app is a login identifier and is not verified. No service-role credential belongs in the site or source archive.

Create a private bucket named `herdora-private` with a 1,200,000-byte limit and allow image/jpeg, image/png and application/pdf. Keep the herdora schema outside the Data API. The service connects over the database URL using one transaction per request, including an explicit search path. Keep direct browser access disabled. The 60 tables have row-level security enabled. The privileged server checks each membership, owner and access level. RLS does not substitute for those checks.

Create an independent, high-entropy random server token for each environment. Put the token only in the Sites secret manager as HERDORA_SITE_TOKEN. Store its lower-case SHA-256 hex digest in herdora.site_access with id chatgpt. Use bound values in an administrative session. Never use a public API key as the token. Rotate both sides together. The ZIP supplies no server credentials.

`npm run build` bundles the Edge Function into `.sites-runtime/edge/index.ts` separately from the published site. Upload that entrypoint as `herdora-api` on Supabase with the function deployment tool. It uses the platform-supplied SUPABASE_DB_URL, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. Keep those private. Its own server-token check runs before any application request. Gateway JWT verification is disabled only for this function because it uses custom authentication. A request without the server token must return 401.

### ChatGPT Sites

Set the following values in the hosting environment. Never add a public build-time prefix to these variables.

| Setting | Value |
| --- | --- |
| SUPABASE_URL | HTTPS project URL ending in .supabase.co |
| SUPABASE_REGION | Supported Edge region near PostgreSQL. Current default is eu-central-1 |
| HERDORA_SITE_TOKEN | Secret matching the registered digest |
| ONE_PROVIDER | freeai |
| FREEAI_BASE_URL | https://www.freeai.com/api/v1 |
| FREEAI_MODEL | auto/coding:free |
| FREEAI_API_KEY | Secret issued by FreeAI |
| MAPBOX_ACCESS_TOKEN | Public Mapbox token for the interactive client layer and Mapbox requests. Use a dedicated restricted public token. A secret token is rejected. |
| MAP_MONTHLY_LIMIT | Optional ceiling for mediated Mapbox requests, default 250 |
| AI_MONTHLY_LIMIT | Optional ceiling for AI operations, default 15000 |
| HERDORA_ADMIN_ID | Optional trusted review account, configured by the site owner |

Use `npm ci` and the Sites source workflow to build and publish the exact commit. The build uses Vite for dist/client and produces a fetch handler at dist/server/index.js. Save the verified archive as a version and deploy it to the existing public site. Preserve account checks on the API. Check the demo, a normal sign-in and private file access. When rolling back, choose a version compatible with the active Supabase database. Do not restore an earlier database over live writes.

For a local production-style smoke test against a **separate test project**, set values in an ignored .env file, build, and run `node --env-file=.env server/serve.mjs` on localhost port 3000. This optional local server ignores client-supplied hosting identity headers.

### AI and optional services

The authenticated model test calls /models followed by /chat/completions. Run `node --env-file=.env scripts/check-freeai.mjs` locally or **Test FreeAI connection** on a personal farm. The command only returns status, advertised capabilities and model identifiers. The free router can select different underlying models. Quotas and latency depend on the provider. A model may respond with empty content or invalid JSON. Local checks and records remain available.

DeepSeek can be explicitly configured using ONE_PROVIDER=deepseek and the corresponding server key. No automatic paid switch occurs. Cloud ranking and planning are optional. Turn them off when working with sensitive material. The existing separate observation categoriser, video relay and Stripe sandbox remain optional. Leave payment variables unset until the commercial and webhook flows have been independently verified.

If a key was ever visible in chat or a screenshot, rotate it in its provider console, replace the secret and republish. Never commit .env, testing credentials, user uploads, database exports or service-role keys.
