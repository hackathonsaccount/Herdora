> Earlier release notes. The current data, hosting and provider configuration is documented in [V10](V10.md) and [Environment](../ENVIRONMENT.md).

# Architecture

## Application

The root and catch-all page mount the same client router. The page module owns navigation, session refresh and post-action synchronization. The UI module contains shared inputs, dialogs and navigation metadata. Other modules separate public views, accounts, herd care, visits, practice operations, billing, administration and dashboards. Body text uses Inter and the decorative labels use Silkscreen. Local font licenses are in public.

GET /api returns a role-filtered snapshot. POST /api accepts JSON with an action and validated action-specific fields. GET /api?photo=ANIMAL_ID checks animal access before reading R2. The Worker routes all three through lib/server.ts. The shared module defines slot generation, intake rendering, date helpers and reminder selection.

## Ownership and storage

- Users have a role, a review state and role-specific details. A farmer owns one farm, named groups and animals with unique IDs within that farm. Database foreign keys keep animal ownership consistent with bookings.
- The user ID in the session is resolved server-side. HTTP-only sessions expire after seven days, bind to the hosted visitor when available and rotate on role switches. Passwords use salted PBKDF2 with Web Crypto. Public write routes have a time-window counter. The admin bootstrap is disabled until a trusted account ID is configured.
- Each seeded demonstration has its own scope. Registered farmers also have personal fictional vets for evaluating requests. Switching is restricted to the principal or its permitted sample users. Demonstration professionals carry a Demo status. Credentials are never fabricated for a real account.
- Availability rules store UTC weekdays, times, excluded dates and capacity in the professional profile. Reservations snapshot the fee and commission. Unique partial indexes prevent active double bookings for a vet or animal. The slot picker and server use the same schedule logic.
- Vets see patient histories for their own requested, confirmed, rescheduled and completed visits. Consent is given when submitting the booking. Completed relationships retain access until the farmer withdraws the visit grant. A cancellation or no-show without another authorized visit ends patient access. Visit participants retain their own appointment and message history.
- Staff membership requires vet acceptance. Viewer and Scheduling permissions govern practice access to appointment metadata and scheduling actions. Practice responses omit clinical notes, messages and concerns.
- The records table holds append-only events. Record type and typed form data distinguish vaccinations, treatments, breeding events, weights, observations, intake and signed-in consultation notes. An appointment can have one completion record. Corrections and completed reminders are additional events, never silent mutations. The latest recorded weight is reflected on the animal.
- Notices store appointment events. Timed reminders derive from dated care records and read receipts. New overdue status has a distinct read key. The visit room polls for messages every 4.5 seconds. Other app pages refresh every 30 seconds while visible.
- Plans, subscriptions and the transaction ledger distinguish illustrative subscriptions from visit fees. Earnings are calculated from demo checkouts excluding simulated refunds. No transaction is marked as a real charge. The audit log records important changes. The inbox is for contact requests.

## Testing

The test adapter invokes the same request handlers with a SQLite database initialised from the production migration. Fixtures cover account registration, session transitions, two farms, professional review, two practices, reservations, role permissions, clinical completion, reminders, subscriptions and demo isolation. It does not emulate cloud provider billing or an external video service.

## HERDORA care and access extensions

The public and nested pages initialize the shared client router with the requested path. The client obtains a role-filtered snapshot and refreshes it after each mutation. The presentation is available at `/story`.

Migration 0002 adds soft archival to groups. Reserved times are unique by vet and by animal, excluding cancelled, declined and no-show visits. The Rescheduled state holds the proposed time. The farmer must confirm the current proposal before completion. Practice membership alone grants no appointment access. The appointment_practices relation scopes each booking to at most one authorized office. Historical unassigned visits remain independent.

Record links preserve corrections and follow-up completions. Only the original author can append a correction. Intake answers store the actual question text, response and position alongside a separate template summary. These changes apply to new entries. Prior summaries remain unchanged.

Supporting files are stored under opaque keys in R2. The attachments table links each file to a record. File downloads use a new authorization check against the requesting farmer or authorized verified or fictional veterinarian before returning the object. The client does not receive the storage key. Files are downloaded as attachments with type sniffing disabled. Signature checks do not replace malware scanning.

Migration 0003 adds access_withdrawals. A farmer can end a completed visit’s grant. If no other qualifying visit remains, the vet loses access to the animal profile, timeline, photos and files. Visit metadata, the submitted concern and messages remain in appointment history.

The administrator reports aggregate selected operational audit actions within the current scope. Demo checkout failures create ledger entries without changing an active plan. This simulation does not process payments. Optional intent inference is described below.

## Herd Intelligence and field notes

Migration 0004 stores veterinary review requests, their selected evidence, field submission keys, pilot enquiries, WebRTC signaling and provider billing events. Each alert groups tagged observations by species and current herd within the requesting farm. Two consecutive three-day UTC windows each count distinct animals. An increase to at least three triggers a review flag. A small multinomial naive Bayes text classifier trained on illustrative phrases offers suggestions that require farmer confirmation. Other, follow-up and superseded observations stay out of the counts. This threshold has no clinical validation.

Sharing is explicit. The server recomputes the current pattern, verifies the selected evidence and vet, and creates a separate review grant with an inbox notice. The vet sees only the notes selected for the request through this grant. A reply returns to the farmer. Withdrawal hides the review from the vet. Bookings have separate permissions.

Field notes uses a service worker scoped to /field with an allowlist of static resources and a user-independent shell. API responses are never cached by the worker. The optional device queue encrypts the minimal roster and pending observations with AES-GCM using a locally derived PBKDF2 key. A farmer must unlock it and be signed in to the matching account to sync. A unique submission ID prevents duplicate inserts during retries. Clearing browser data loses unsent work.

Confirmed virtual visits exchange WebRTC offers and answers between authenticated participants. The room expires after one hour and is removed on hangup or later cleanup. The app stores signaling, not media. Billing and cloud tags have server-side opt-in gates described in ENVIRONMENT.md.

## One and Market

Migration 0005 adds tasks, a currency-specific cashbook, confirmation drafts and erasure requests. Monetary values use integer minor units for the supported two-decimal currencies. The farm time zone determines task due dates and local reporting months. Existing clinical records and herd signal windows use UTC. Migration 0007 keeps the most recent eight questions in a session-scoped thread with 30-minute expiry. Confirmed notes remain in the animal history.

The Worker resolves the session, matches owned animals, and validates all text, tags, dates and amounts. One reads only the signed-in farm. Cloud intent assistance is optional. Valid writes create previews for ten minutes. Confirming rechecks the owner and animal, uses the draft ID as the unique event key, deletes the draft and appends the event and audit row in one batch. Discarding deletes the draft. Abandoned drafts are cleaned up on subsequent previews. Settings exports the accessible workspace to JSON. Deletion is a review request with a separate human process for verifying ownership, retention obligations and final removal.

Migration 0006 adds product listings, reports, enquiries and an event log. A supplier is a distinct application role encoded as an immutable server-set subtype of the existing practice principal so existing foreign keys and constraints stay intact. Suppliers cannot use clinical, farm or scheduling rights. Registered businesses must be reviewed by a configured trusted administrator. An isolated fictional merchant serves each sample workspace. Existing samples can add a catalogue without losing prior records. Reset starts a new sample scope and ends the old browser session. It does not erase old demo rows.

A farmer reviews and requests a quote. The selected supplier may quote or decline. Only the farmer may request the order, only the supplier can accept it and only the farmer confirms receipt. Cancelling before acceptance and declining exclude fees. A scoped admin can log a refund against a completed transaction. State transitions are guarded inside the D1 batch. Estimated fees use the request-time rate and exclude any transaction no longer in Completed state. No money is processed. Supplier, clinic and vet reporting trials have a server-side plan check.

## V6 execution and boundaries

```mermaid
flowchart TB
  A[Signed-in farm member] --> B[Worker checks session and active membership]
  B --> C[Local request parser]
  C --> D{Cloud opt-in}
  D -->|Yes| E[Masked prompt and validated tools]
  D -->|No| F[Server plan]
  E --> F
  F --> G[Read scoped records]
  G --> H[Evidence and choices]
  H --> I[Preview for actor and farm]
  I --> J{Confirmation}
  J -->|Discard| K[Discard draft]
  J -->|Approve| L[Recheck role, availability and terms]
  L --> M[D1 batch with single-use receipt and audit]
```

The session principal is the person. The effective owner identifies the farm. A second farm has a non-login owner row and an explicit membership. Farm changes rotate the session and modifying a member invalidates that member's active farm sessions. A client-supplied farm protects against stale tabs. It grants no membership.

New appointment grants expire 30 days after the scheduled date and update at rescheduling or completion. Historical appointments retain prior rules. Withdrawals, cancellations and declines remain independent. Role filters protect file reads. Supplier access is restricted to trade information. The farm_links relationship is visible to the buyer side only. The server matches each selected animal to the active owner.

An enquiry freezes its fee rate when requested. A seller quotes an all-in amount and states the included delivery. Unit and order totals use integer minor units. Only confirmed receipts count toward completed volume. The optional dispatch and dispute states, administrative cancellation and recorded full refund update the same state ledger. A recorded refund moves no funds. Only an external settlement integration can do that.

The current snapshot approach reads a whole farm. Adopt cursor pagination and retention jobs before large-scale rollout. Production backup, access review and load testing remain outstanding.

## V7 decision support

The server resolves names and tags before using the last scoped turn. lib/plans.ts combines read requests. lib/evidence.ts summarizes observations, prior measurements and spending. lib/coverage.ts compares two seven-day windows and checks work through the next six days plus today. lib/choices.ts filters visit calendars and dated offers. A relative delivery promise starts on the quote update date. Prices use minor units and no currency conversion. lib/economics.ts supplies the public and administrator scenarios.

Migration 0008 adds topic and focus to the existing turn table and indexes for record, task, expense and appointment lookups. One stores only the scoped context needed to resolve follow-ups. The provider can receive a previous tool family but never receives stored notes. An optional group selection is checked against the current server turn before a draft is generated. At approval the server reloads that draft and verifies the animals, date and duplicates. The one_batches and batch_tasks rows connect an approval receipt to the individual tasks in the same write batch. The client avoids a full farm refresh for a read or preview and refreshes after approval.
