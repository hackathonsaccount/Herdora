# HERDORA runtime

| Name | Use |
| --- | --- |
| DB | Required Cloudflare D1 binding. Tables come from the SQL migrations. |
| SUPABASE_URL | Required server-only Supabase project URL for file storage. |\n| SUPABASE_SERVICE_ROLE_KEY | Required server-only Supabase secret key for private file storage. Never expose it to browsers. |\n\nCreate a **private** Supabase Storage bucket named `herdora-files`. The Worker uses its service key to upload, retrieve and delete photos and supporting documents; application session and role checks remain in the Worker.
| HERDORA_ADMIN_ID | Optional server-only setting. Use the internal ID of a trusted, registered reviewer from Settings. Keep unset during evaluation. |

The landing page, demonstration, presentation and pilot form are public. Registered farm and professional data require a valid HERDORA session and the applicable role or sharing grant. The internal administrator control appears only for the configured reviewer. The isolated demo administrator cannot verify registered professionals.

No third-party keys are required for evaluation. Guided intake uses a template. The category model runs on-device. Demo video is local preview only. All demo prices and transactions are illustrative. Alerts are in-app.

- OPENAI_API_KEY enables optional category suggestions for signed-in farmers who explicitly agree to send the observation text. Keep disabled pending provider and privacy review.
- HERDORA_STRIPE_MODE must be test or live and match STRIPE_SECRET_KEY. Configure STRIPE_WEBHOOK_SECRET for the same Stripe account and mode. Use separate databases for test and live. Register POST /api/stripe for customer.subscription.created, customer.subscription.updated, customer.subscription.deleted, invoice.paid and invoice.payment_failed. Enable the customer portal. Do not enable live billing during evaluation. Subscription status is separate from simulated visit transactions.
- Confirmed virtual appointments with a verified vet can use WebRTC. Optionally configure STUN_URL or TURN_URL, TURN_USERNAME and TURN_CREDENTIAL. Browser peers receive ICE settings. Use restricted, short-lived credentials. Direct connectivity varies by network. No relay is configured by default.
- Public pilot enquiries are stored in D1. Only a configured platform administrator can manage them in the dashboard. No automatic email or professional verification is enabled.

Availability rules and care dates use UTC. Appointment times render in the device time zone. Select a care notification lead time in farm settings. The site stores sessions, operational audit entries and booking activity. No third-party analytics service is connected.

Use `.env.example` as a list of names only. Configure secrets through the host. Never commit runtime values or local database files.

## HERDORA One

V7 requires migration 0008 after 0001–0007 and uses the existing bindings. No new keys are needed. The local parser runs without a cloud model.

Configure INFERDEX_API_KEY as a secret on the Worker. INFERDEX_MODEL defaults to inferdex/muse-glimmer-1.5:free. The only alternate Inferdex ID accepted here is deepseek/deepseek-v4.1-flash, which is paid and disabled by default. Set DEEPSEEK_API_KEY as a private Worker secret for the direct adapter. ONE_PROVIDER=deepseek explicitly selects it when both keys are present. With only the direct key, that adapter is used. DEEPSEEK_MODEL defaults to deepseek-flash. Only deepseek-v4-pro is accepted as a direct override. Direct requests use the fixed https://api.deepseek.com/chat/completions endpoint. Do not enable paid calls without approval. A failed request never switches to a paid provider. No secret belongs in a browser build, archive or tracked configuration.

Requests use POST to the fixed provider chat completions URL. The free configuration is opt-in, capped at 25 attempts per UTC day per farm and rate-limited by visitor. The current command and an optional allowlisted previous topic label are sent, with best-effort masking of known animal names, tags, emails and long numbers. Free text can still contain personal information. The model can propose up to four distinct function calls with no supplied arguments or one JSON intent. See docs/TOOLS.md. A 6.5-second timeout, invalid output, quota or provider failure keeps the local parser available. Verify model availability and provider handling before a real pilot.
