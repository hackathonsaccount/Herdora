# HERDORA One · V7 tools

## Trust boundary

The Worker derives the actor, active farm, membership and demo scope from the session. Registered owners retain implicit authority over their first farm. Manager access is limited to internal operations. Workers can read care records, submit observations and complete reminders through the farm interface. One itself requires a farmer who is an owner or manager. The last three actions in the table require an owner.

The typed registry in lib/provider.ts generates strict, empty-object parameter schemas. Tool selection can be inferred. IDs, dates, prices, access decisions, SQL and write arguments cannot come from a model. The Worker binds the original text, authenticated context and explicit choices after validation. Four distinct native function calls at most, unique IDs, no extra arguments. A single-key JSON intent also works. Unsupported combinations fall back to local handling. There is one model round. The server composes responses from retrieved rows. No chain of model reasoning or second pass over private rows is needed.

| Tool | Trusted inputs and business operation | Output and refusal behavior |
| --- | --- | --- |
| investigate_animal | Named or scoped animal, observations, open work, costs and calendar | Dated record cards and a private summary |
| compare_animals | Two to four uniquely matched subjects | Equal observation windows, actual measurement dates and tasks |
| find_related_observations | Herd, species, category and three-day window | Distinct animals, prior three-day count and 14-day plot |
| read_weights | Recorded measurements | Change between the last two valid measurements, with dates |
| read_vaccination | Most recent given vaccine record | Date and recorded due date, with no inference from a planned dose |
| read_vet_notes | Latest authorized consultation | Author, original notes and stored next steps |
| explain_followup | Animal tasks and unresolved care dates | Earliest open date and record links |
| check_followups | Seven-day comparison or a recent matched group | Upcoming visits, tasks, care follow-ups and remaining gaps |
| forecast_feed_cost | Percentage and recent feed expenses | Baseline, previous equal period and a constant-quantity scenario by currency |
| rank_offers | Comparable quotes with stated time and budget | Eligible costs or alternatives that change a single constraint |
| group_reminders | Current server-side result, optional allowed subset and date | Preview up to 12 tasks, exclude duplicates and batch approved changes |
| list_animals | Scoped roster, optional species or attention filter | Counts, first six rows and expandable remainder |
| find_animal | Exact normalized name, ear tag or recent scoped subject | Unknown requests ask for a tag. Duplicate names return choices. |
| get_animal_summary | Selected animal | Status, breed, seven-day count, care date and scheduled visit if present |
| get_health_history | Animal ID rechecked against the active farm | Up to five latest entries with corrections respected |
| get_upcoming_appointments | Farm, optional animal and current UTC instant | Pending and confirmed future appointments in the farm zone |
| get_farm_summary | Farm, task dates, open visits, herd groups, feed entries and quotes | Daily brief with evidence links. Missing price pairs have no winner. |
| get_expense_summary | Validated ISO dates, category, direction, optional animal | Totals per currency. Invalid ranges fail. |
| get_reminders | Scoped tasks and care records | Outstanding dates, optionally vaccination only |
| find_vet | Session scope, service, animal species and optional location | Eligible profiles, with an empty state for no matches |
| get_vet_availability | Published hours, capacity, blocked days, occupied slots and animal calendar | Up to 40 open times per displayed professional. Recheck on submit. |
| search_suppliers | Listings belonging to approved sellers or the isolated demo | Distinct seller count and listing details |
| search_products | Product category and supported keywords | Matching list prices, stock labels and quantity requirements |
| compare_supplier_quotes | Authenticated buyer's current offers | Match title, category, quantity, unit, currency and included delivery across different suppliers. Show next comparable difference. Expired, unavailable and incomplete pairs cannot win. |
| help | Ambiguous, urgent or unsupported requests | Ask for clarification or direct to a qualified vet. Never provide treatments. |
| create_observation | Owned animal, explicit description, category, optional dated reminder | Preview the status flag. Approval stores both entries in one batch. |
| create_reminder | Farm, optional animal, date and title | Preview. Reject past dates on confirmation. |
| record_expense | Positive minor units, supported currency, day, category and optional animal | Preview. Missing or ambiguous amounts require correction. |
| request_vet_appointment | Professional, service, time, animal, concern, fee and affirmative sharing | Preview then revalidate and reserve. Status remains Requested. |
| request_supplier_quote | Listed product, quantity, seller fee rule, message, optional private link | Preview then create an enquiry. Clinical details stay out of the supplier view. |
| create_order_request | Selected current offer for this buyer | Preview terms and recheck availability. Acceptance belongs to the seller. No charge. |

## Execution and recovery

The supported compound routes include history plus availability, observation plus reminder, supply search plus delivered comparison, and a multi-source daily brief. Additional actions are selected using cards. Free-form requests cannot trigger an arbitrary sequence of writes. The provider may enrich uncertain reads. Clear local instructions take precedence. A model-only request for a write is ignored.

Reads return a summary, relevant links, authorized items and the source label. Previews return a draft ID. Confirmations require explicit true and the matching actor, session and farm within ten minutes. The approved payload is loaded server-side. A unique applied-draft receipt, operation and audit entry are batched. Invalid choices return a non-success response or a clarification. A stale preview needs a new review. Discard never commits the business action. A submitted appointment or order is still pending.

The session holds at most eight questions and short replies per farm, expiring after 30 minutes per turn. A subject can resolve “she” or “its” on a follow-up. Switching farms rotates the session. Clear history removes the conversation and leaves committed records. An event row measures input route or elapsed confirmation time without copying the question. This time alone cannot establish a time saving.

## Integration test

Run node tests/workflows.mjs with Node 24. The test uses SQLite transactions and provider fixtures. It checks malformed and repeated calls, fabricated model arguments, masking, consent, stale slots, cancelled previews, revoked membership, isolated sellers and refunds. With an approved provider configured, opt in using a fictional sample question on the demo and inspect the source label. A provider label records a validated plan. Clinical and commercial facts still come from the application. See [environment setup](../ENVIRONMENT.md).
