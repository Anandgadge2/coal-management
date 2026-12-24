# Coal transport platform · Antigravity implementation brief

**Release 4 • Web portal + Android + iOS • Single-file handoff**

Save this document as `ANTIGRAVITY.md` in the project root. Open the project folder in Antigravity and paste the following prompt. This file contains the requirements, page forms, database model, APIs and test plan. No previous brief is needed.

## Copy this into the agent

```text
Read ANTIGRAVITY.md completely. Treat this revision as the product brief. Inspect the existing repository, preserve working functionality and report conflicts before replacing any architecture. Write a short plan, then implement the actual application. Do not stop at mockups.

First produce docs/coverage.md with one row per P-number from this file. Include route, actor, input fields, database columns, API, validations, error states, test name and status. Map every field to persistent data or a named calculation. Add any missing migrations and contracts before marking a page complete. A dashboard alone is not completion.

Use the stage order in section 12. Build one runnable journey at a time. Start with identity, navigation, forms, real database, seed, role isolation and the buyer request. Continue through Association booking, FIFO, QR, arrival timer, loading, delivery and private grievances. Implement both mobile platforms, offline capture, English, Hindi and Odia. Keep optional GPS and billing behind flags. Never use real credentials, contact real users, charge money or deploy without authorisation.

For every route create the necessary forms, records, details, state transitions and confirmations. Reuse verified records instead of asking users to retype data. Test save, reload, errors, permissions and concurrent submissions. Every KPI needs a matching filtered detail view. Cover the first-login spotlight tour, skip, replay and reduced motion. Use generic organisation labels. Do not allow manual queue jumping.

Run relevant real tests. Maintain STATUS.md and docs/coverage.md after each milestone. Report changed files, exact local setup commands, synthetic accounts, verified results, pending questions and untested platforms. Never mark an unrun check passed. If interrupted, resume from the first incomplete journey.
```

## How to navigate this brief

- **Start here** for the business flow, Association rules and field conventions.
- **Sections 1–3** for scope, roles and architecture.
- **Sections 4–6** for the data model, consistency rules and API requirements.
- **Sections 7–10** for the design system, KPI drill-downs, spotlight tutorial, offline operation and languages.
- **Sections 11–13** for operations, acceptance tests and sign-off.
- **Section 14** for the numbered page and form catalogue. Use its routes as canonical. Map any shorthand KPI, tour or navigation path to its corresponding page with filters. API paths are independent.

## The two queues and the complete flow

1. The supplier sets monthly supply across three initial dispatch sites and includes applicable e-auction quantities. Support additional sites and suppliers through configuration.
2. Buyers submit coal requests. The supplier decides them in first-come, first-served order per listing. Approval produces a quantity entitlement, not a truck booking.
3. A buyer books transport with the Association. It checks the route and coordinates eligible carriers. Buyers may nominate multiple carriers or use the verified pool. No nomination creates a guaranteed turn.
4. Separately, verified transporters and local owners check in available trucks and rank three destinations. The system gives vehicles a FIFO sequence at the reporting point.
5. Match the earliest eligible truck to an open transport booking. Issue a trip and QR authority. Start the 30-minute reporting clock.
6. Log arrival, check the pass and physical details, reserve quota, enter weights manually, allow exit, collect delivery proof and obtain independent confirmation.
7. Keep the order open until the agreed quantity is accepted. Outstanding disputes or lapsed entitlements require reconciliation. The driver can report an incident independently of the trip status.

```mermaid
flowchart TD
 S[Supplier schedule and auction quantities] --> R[Buyer request and numbered receipt]
 R --> A{Supplier approves?}
 A -->|No| X[Give reason and leave stock unchanged]
 A -->|Yes| B[Daily quota and buyer transport booking]
 B --> C[Association verifies demand]
 V[Verified vehicle and driver] --> Q[Check in and rank three destinations]
 Q --> F[Common FIFO queue]
 C --> M[Match first eligible truck]
 F --> M
 M --> P[Assign trip and QR pass]
 P --> T{Reported within adjusted 30 minutes?}
 T -->|No| L[Cancel trip and release slot]
 L --> Z[Move truck to queue tail]
 Z --> F
 T -->|Yes| G{Pass and quota valid?}
 G -->|No| N[Deny and log reason]
 G -->|Yes| H[Reserve and weigh]
 H --> W{Weight within hold?}
 W -->|No| Y[Block exit for supervisor review]
 W -->|Yes| D[Post weight and dispatch]
 D --> E{Receiver accepts?}
 E -->|No| J[Open discrepancy case]
 E -->|Yes| K[Close trip and update balance]
 K -->|More eligible demand| M
 K -->|Fully delivered| O[Close booking]
```

### Binding Association rules

- The latest transport workflow extends the supplier and carrier journey in the client guide. Carrier nominations define eligibility. Only the matching service assigns the actual vehicle. Association staff review and monitor. The transporter's dispatcher verifies availability and communicates the resulting assignment.
- A booking against 1,000 t at 25 t per full load estimates 40 **trips**. It need not use 40 distinct vehicles. Recompute from actual quantities. For 1,010 t at 25 t, estimate 41 trips with 10 t in the final one if permitted.
- Unbooked kg = allocation kg − expired kg − quantities already committed across bookings, including dispatched quantities. Count each kg once. For cancelled bookings retain amounts already used. If expiry reduces entitlement below commitments, flag shortage, pause excess matching and surface the shortfall instead of promising delivery.
- A booking has exclusive quantity states. Requested = unassigned + assigned before entry + reserved at gate + posted awaiting exit + in transit or awaiting acceptance + accepted + disputed + cancelled remainder. Transition quantities, never add a trip count to kg. A disputed load stays accounted for at its original dispatched kg until resolution. Keep actual received kg separately.
- Use one ordered pool per configured Association service area for the pilot. Number entries atomically with server time and sequence. Only one waiting or assigned entry for a vehicle or driver. No offline backdating. Validate three distinct destinations. A queue entry can only match sites served by its reporting point.
- Proposed tie-breaker pending sign-off. Inspect vehicles in sequence, then each truck's ranked preferences, then oldest eligible booking and stable ID. Preserve original position for temporarily ineligible vehicles. Record why an earlier vehicle could not match. Do not skip an earlier vehicle merely because another worker has its row locked.
- At match time lock the pool, booking and allocation in a consistent order. Subtract active pre-entry commitments from assignable free quota. Recheck booking demand, carrier allowance, vehicle capacity, current shift and valid documents. Create the assignment, trip, deadline, credential and outbox event in one transaction. An assignment is a scheduling commitment, not a coal deduction. On admission convert that commitment into one gate hold atomically. Do not count either amount twice.
- A reusable vehicle QR resolves the active assigned trip. Cancelling a trip invalidates that trip authority. A reusable vehicle credential alone can never admit a vehicle. A new QR does not restart the clock.
- Deadline = server assignment time + 30 minutes + approved excluded time. Count only the union of applicable traffic or outage intervals. Arrival exactly at deadline is on time. A 10:00 assignment with a verified 10-minute traffic delay ends at 10:40. Distinguish verified physical arrival from completion of gate checks.
- An idempotent timeout job and gate officer lock the same assignment. Check accepted arrival, approved exclusions, pending incident review and state again before cancellation. During a documented outage, defer irreversible cancellation until an authorised review reconciles local arrival evidence. Never auto-admit from a device timestamp.
- On a genuine no-show, cancel the trip only, invalidate its authority, release the scheduling commitment, restore unassigned demand, append a new queue entry at the tail and notify the next eligible vehicle. Do all effects once. Preserve the original position and event trail. A gate denial or equipment failure is a separate reviewed outcome.
- If another site or pool shares an allocation, use a common allocation lock before calculating availability. Use a global lock order for shared transactions. Do not invoke external providers under a database lock.

### Form conventions for every page

1. In section 14 inputs without a question mark are required for the named action. A question mark means optional. Filters are optional except the active scope and required report date boundaries. Conditional fields are required only when their trigger applies. Values derived from a verified parent must be prefilled and read-only.
2. Every collection has list and detail states. For editable masters supply Create, Edit, View and Archive or Deactivate with impact preview. Use detail routes or accessible drawers with deep links. For transactional records use named actions only. Never add Delete or unrestricted Edit to posted weights, receipts, audit or history.
3. Give each field a visible translated label, control type, hint, example, validation message and required/optional indicator. Use searchable scoped selectors for foreign keys, radio buttons for exclusive decisions, tags for multiple selections, date/time pickers in site time, grouped toggles for permissions and accessible reorder buttons for preferences.
4. Enter tonnes using at most three decimal places, convert exactly to integer kg and reject fractional kg. Use positive quantities except a permitted zero receipt with discrepancy reason. Use international phone input, normalised plates, verified contact changes, valid date order and meaningful length limits. Reject whitespace-only inputs. Never use floating point for ledger or money.
5. Keep internal IDs, timestamps, verified role, issuer, receipt order, totals, clock, assignment, status, revision and author read-only. Recompute all derived values and validate tenant and record relationships on the server. Changing a parent selection clears stale child values.
6. For documents capture type, issuer when applicable, number if relevant, issue and expiry dates where applicable, file, verification status and reason. Show allowed types and configured size before upload, progress, retry, cancel and protected preview. Validate actual file content and quarantine pending scans.
7. Preserve draft input on validation or network failure. Show inline errors and a linked summary. Focus the first invalid control. Use explicit units and local dates. Provide Cancel, dirty-form warning, disabled pending submit, success receipt and next action. Sensitive forms must not persist on a shared browser without consent.
8. Require a reason and preview for rejection, suspension, transfer, cancellation, correction and override. Show record ID, affected quantity or amount, current state and resulting state. A stale version opens comparison instead of overwriting. Suppress duplicate submits at both layers.
9. Lists need role-scoped search, filters, clear filters, stable sorting, pagination, result count, loading/empty/no-match/error states and URL-restored filters. Distinguish zero, missing and stale. Include selected record history, audit metadata and only permitted export actions.
10. Implement explicit access denied, unavailable, maintenance, expired session and not-found states with safe navigation, retry or reauthentication. Never expose another organisation’s data in an error. Store field definitions in typed schemas shared through OpenAPI and generate matching client validation.

## 1. Product contract

A supplier publishes a limited quantity of coal. Buyers request it in order, assign approved quantities to transporters and track collection. The platform verifies a real vehicle and driver, controls daily entitlement, records actual dispatch, confirms receipt at destination and lets drivers raise private grievances with accountable officers.

| Confirmed scope | Implementation consequence |
|---|---|
| Multiple suppliers and mines | Separate organisations, site permissions, independent listings, queues, stock and policies |
| Multiple carriers per buyer allocation | One parent balance with carrier sublimits. No duplicated entitlement |
| Configurable three-day policy | Support rolling windows and fixed blocks with versioned examples before activation |
| Vehicle QR and trip QR | Both issue paths supported. Each gate admission consumes a unique trip authority |
| Responsive web and Android + iOS | Next.js web and a shared Flutter project with separate native builds |
| Offline mobile operation | Local data, durable commands, safe reconciliation and explicit limits in §9 |
| Hindi, English, Odia | Full web, app, help, tour, errors, notification and document translation |
| Government officers | Individual accounts, jurisdiction queues and grievance workflow inside CoalFlow |
| Destination confirmation | Delivery proof, authorised recipient acceptance and shortage handling |
| Optional GPS | Switchable per organisation and trip, no tracking dependency for delivery |
| Optional payments, billing and invoices | Disabled by default. Separate financial permissions and reconciliation |
| Configurable volumes | Set vehicle, driver and daily trip limits independently. Test capacity against declared pilot targets |
| Greenfield | No legacy coal software dependency and no weighbridge hardware integration. Manual weight records |
| Product experience | Modern minimal SaaS, meaningful linked KPIs, smooth accessible motion and optional guided onboarding |

## 2. Surfaces, roles and scope

Each identity can have several grants. Select exactly one active organisation, role and allowed site or district context. Re-authorise every read, export, mutation, background task and subscription. Do not combine privileges from different contexts. A supplier and buyer share only explicitly related records. Use projection DTOs to mask contacts and sensitive fields.

| Role | Home and primary action | Visibility boundary |
|---|---|---|
| Platform admin | Organisations, provisioning, configuration, system health | Platform metadata, no routine grievance narratives or payment credentials |
| Supplier officer | Supply calendar, publish listing, decide queue | Own supplier and authorised sites |
| Buyer manager | Offers, requests, allocations, split among carriers | Own organisation and eligible published offers |
| Association coordinator | Booking review, reporting points, delay review and queue monitoring | Own pool and authorised bookings, no unilateral sequence edits |
| Independent vehicle owner | Registration, check-in, three preferences, personal queue status | Own approved fleet only |
| District monitor | Aggregate fairness and grievance reports | Assigned jurisdiction, no private narrative by default |
| Transport dispatcher | Fleet, check-in and assigned trip management | Own fleet and eligible trips |
| Driver | Next trip, digital pass, report issue | Assigned trips and personal cases |
| Entry officer | Scan, match, reserve and admit | Assigned entry gate and shift |
| Weight clerk | Enter tare, gross, manual slip and post | Site admitted vehicles |
| Exit officer | Match loaded vehicle and confirm exit | Site loaded trips |
| Receiver | Incoming deliveries and discrepancies | Assigned destination and authorised purchase |
| Operations supervisor | Holds, corrections, reconciliation and reports | Assigned sites, no unrestricted case access |
| Grievance coordinator | Routing exceptions and transfers | Delegated districts and complaint types |
| Department officer | Acknowledge, investigate and resolve | Personal login plus department, category and jurisdiction grants for Revenue, RTO or Police/SP |
| Finance operator | Issue invoice, record payment and reconcile | Explicit financial grant on involved organisation |
| Auditor | Read-only records and authorised exports | Explicit scope with redacted fields |

## 3. System design

Use a modular monolith first. All business writes go through Express 5 on Node.js commands. Next.js 16 renders the portal and Flutter runs field workflows. Neither client writes directly to PostgreSQL. Run one worker process from the same domain modules. Avoid a separate service per table.

```mermaid
flowchart TD
 W[Next.js portal] --> API[Express 5 on Node.js API]
 M[Flutter Android and iOS] --> API
 M <--> L[Encrypted local SQLite]
 API --> I[Identity provider]
 API --> DB[(PostgreSQL)]
 API --> O[Private file store]
 DB --> R[Outbox relay]
 R --> Q[Redis and BullMQ]
 Q --> J[Worker]
 J --> DB
 J --> P[Push notifications]
 J --> X[Optional payments and maps]
 API --> S[Scoped live updates]
```

| Component | Responsibilities |
|---|---|
| Web | Next.js 16 App Router, strict TypeScript, Tailwind, shadcn/ui, Lucide, Motion, TanStack Query/Table, accessible charts with table equivalents |
| Mobile | Flutter with Riverpod, go_router, Drift with encrypted SQLite, camera scanner, secure platform key storage, foreground sync and opportunistic retries |
| Server | Express 5 on Node.js REST /api/v1, generated OpenAPI clients for Dart and TypeScript, runtime validation, cursor lists, scoped event streams |
| Persistence | Neon PostgreSQL and Prisma migrations. Use reviewed SQL for locks, partial indexes, exclusion constraints and optional PostGIS. Redis is disposable |
| Jobs | Outbox relay, retryable notifications, overdue cases, expiry reconciliation, CSV/PDF exports, file scanning and payment reconciliation |
| Identity | Managed OIDC, browser server session and mobile authorisation code with PKCE. Phone OTP for invited drivers where supported. Privileged roles require MFA |
| Assets | Private S3-compatible storage, short-lived scoped URLs, size and content validation, quarantine, malware scan, deletion policy |
| Operations | Structured logs, traces, metrics, environment separation, Docker and CI, managed secrets and automated backups |

Follow the supplied architecture for new development. Use Next.js 16 with an HTTPS API proxy to Express 5 on Node.js, HttpOnly Secure SameSite=Lax web sessions, HSTS and CSP, and Neon PostgreSQL with verified TLS and pooled connections. Preserve working environments and use configuration instead of hard-coded deployment URLs. Mobile uses the same service contracts with mobile credentials. Ensure a persistent worker or reliable scheduler runs timeout checks even when no web request is active. Include privacy notice and personal export through /privacy. Obtain review before claiming legal compliance.

### Repository

- apps/web — role layouts, route guards, dashboard widgets, accessible forms, tours
- apps/mobile — features by workflow, local repositories, translations, outbox, native configuration
- apps/api — modules for identity, supply, quotas, fleet, passes, gates, delivery, cases, finance, configuration, insights and sync
- apps/worker — jobs calling the same application services
- packages/domain — pure state machines, integer allocation math, policy fixtures and clock interface
- packages/contracts — OpenAPI source snapshots, generated clients, event schemas and error codes
- packages/design — source token JSON and generators for CSS variables and Flutter ThemeData
- packages/db — Prisma schema, SQL migrations, grants and synthetic seeds
- tests — concurrency, contracts, accessibility, browser, device, offline and load journeys
- infra and docs — local compose, deployment manifests, operational runbooks and decision records

Route handlers validate shape and context. Application services authorise and orchestrate. Domain functions enforce state transitions. Repositories execute transactions. Integration adapters run after commit. Keep server policy authoritative even if mobile calculates an estimate.

## 4. Database dictionary

Use separate tables below. Columns listed are the domain fields in addition to a UUID primary key id and created_at timestamptz. Mutable rows include updated_at and version bigint for optimistic concurrency. Fields ending in _id reference the named parent unless explicitly external or polymorphic. Use NOT NULL unless marked ? or conditionally absent during a lifecycle. U means unique tuple. Use text plus checks or enums for finite states. All quantities ending _kg are non-negative bigint except explicitly signed adjustments. Unit is kg internally. Store money as bigint minor units with currency code. Use date for service days and timestamptz for instants. Store UTC and interpret dates in the site's IANA zone, default Asia/Kolkata. JSON is for versioned settings, snapshots or metadata, never the sole source of ledger balances.

### 4.1 Identity, organisations and settings

| Table | Domain columns | Constraints and purpose |
|---|---|---|
| organisations | legal_name, display_name, kind, gstin?, pan_ref?, cin?, address, district_id?, status | U verified registration where present. Pending → verified or rejected, suspended blocks writes |
| users | identity_subject, display_name, phone_ref?, email_ref?, locale, status | U identity_subject. Store contact values encrypted or as vault references |
| districts | state_code, district_code, name_key | U state_code + district_code |
| sites | supplier_id, code, name, district_id, timezone, coordinates?, active | U supplier_id + code |
| gates | site_id, code, direction, active | U site_id + code. Entry, exit or both |
| destinations | buyer_id, name, address, district_id, coordinates?, active | Buyer-controlled delivery points |
| roles | code, name_key | U code |
| role_permissions | role_id, permission | U pair, e.g. gate.admit, case.assign |
| memberships | user_id, org_id, role_id, status, valid_from, valid_until? | U active user + org + role |
| access_scopes | membership_id, site_id?, district_id?, gate_id?, destination_id?, department_id?, scope_kind | Check allowed combinations. Never infer global access from nulls |
| shifts | membership_id, gate_id, starts_at, ends_at | End after start. Validate active grant |
| devices | user_id, installation_ref, platform, push_token_ref?, last_sync_at?, revoked_at? | U user + installation. Rotate tokens |
| org_settings | org_id, gps_enabled, finance_enabled, max_vehicles?, max_drivers?, max_trips_daily?, quota_timezone, effective_at | Positive limits or null for uncapped. Keep revision history |
| usage_counters | org_id, metric, period_key, used | U org + metric + period. Lock on create, cancel or activation |
| policy_versions | site_id, revision, mode, window_days, qr_mode, calendar_kind, effective_at, approved_by | U site + revision. Immutable once referenced |
| service_calendar | site_id, service_day, is_open, reason? | U site + day. Snapshot approved schedule |
| onboarding_progress | membership_id, surface, tour_key, tour_version, step_key?, state, completed_at?, skipped_at?, last_event_at | U membership + surface + tour + version |
| preferences | user_id, surface, reduced_motion, density, saved_filters_json | U user + surface. Never persist unauthorised filters |

### 4.2 Supply and quota

| Table | Domain columns | Constraints and purpose |
|---|---|---|
| coal_grades | supplier_id, code, label | U supplier + code |
| listings | site_id, grade_id, policy_id, opens_at, closes_at, start_day, end_day, published_kg, approved_kg, next_seq, status | Positive published, approved ≤ published, valid intervals |
| listing_eligibility | listing_id, buyer_id | U pair. Explicit buyer access |
| requests | listing_id, buyer_id, requested_kg, seq, received_at, status, decided_by?, decided_at?, reason? | U listing + seq. Positive amount. Rejection requires reason |
| allocations | request_id, policy_id, approved_kg, start_day, end_day, schedule_snapshot, state | U request. Buyer and site via request and listing |
| nominations | allocation_id, carrier_id, cap_kg?, starts_on, ends_on, status | Multiple carriers. One active row per allocation and carrier |
| quota_buckets | allocation_id, service_day, valid_through, entitlement_kg, held_kg, lifted_kg, expired_kg | U allocation + day. Sum held, lifted and expired ≤ entitlement |
| reservations | trip_id, nomination_id, planned_kg, admitted_at, state, closed_at? | U trip. Open, settled, exception or released |
| reservation_parts | reservation_id, bucket_id, reserved_kg, posted_kg, returned_kg | U pair. Posted + returned ≤ reserved |
| quota_ledger | allocation_id, bucket_id, reservation_id?, event_kind, kg, command_id, line_no, actor_id?, occurred_at, reverses_id? | Append only. U command + line. Positive magnitude, event kind determines direction |
| exceptions | allocation_id, trip_id?, kind, opened_by, reason, reviewed_by?, remedy?, status | Attributed supervisor resolution, no self-approval |

### 4.3 Vehicle, gate, dispatch and delivery

| Table | Domain columns | Constraints and purpose |
|---|---|---|
| vehicles | carrier_id, plate_norm, capacity_kg, type, status | U active normalised plate. Preserve original display separately |
| drivers | carrier_id, user_id, licence_ref, licence_expiry, status | U active user + carrier |
| documents | org_id, entity_type, entity_id, document_type, asset_id, expires_on?, verified_by?, status | Allowlisted owner types. Validate ownership and expiry |
| trips | code, nomination_id, vehicle_id, driver_id, destination_id, service_day, planned_kg, state, assigned_at, gps_enabled | U code. Positive quantity ≤ vehicle capacity |
| trip_events | trip_id, from_state?, to_state, actor_id, occurred_at, command_id, reason? | Append only. U trip + command + to_state |
| passes | mode, vehicle_id, nomination_id, trip_id?, token_digest, valid_from, valid_until, revoked_at?, issued_by | U digest. Trip required only for trip mode |
| scan_events | pass_id?, gate_id, trip_id?, officer_id, device_id, result_code, occurred_at | Include failed scans without QR contents |
| visits | trip_id, pass_id, gate_id, entry_officer_id, entry_at, exit_gate_id?, exit_officer_id?, exit_at? | U trip. Exit after entry. A vehicle pass can appear across distinct visits |
| weight_records | visit_id, site_id, slip_no, tare_kg, gross_kg, net_kg, operator_id, posted_at, evidence_id? | U visit and U site + slip. Generated net = gross − tare > 0 |
| deliveries | trip_id, reported_by, arrived_at, received_kg, receiver_id?, accepted_at?, state, discrepancy_reason?, proof_asset_id? | U trip. Only authorised receiver finalises |
| delivery_events | delivery_id, actor_id, action, note?, occurred_at, command_id | Preserve dispute and correction timeline |
| tracking_sessions | trip_id, device_id, started_at, ended_at?, permission_state | U open session per trip. Optional |
| location_points | session_id, sample_id, captured_at, lat, lon, accuracy_m | U session + sample. Validate ranges. Partition by time when justified |

### 4.4 Grievance, finance and support

| Table | Domain columns | Constraints and purpose |
|---|---|---|
| departments | org_id, code, name_key, active | U org + code. Revenue, RTO, Police/SP, mine and support |
| grievance_routes | category, district_id, department_id, priority, acknowledge_minutes, resolve_minutes, effective_at, active | One effective route per category + district. Store route snapshot on case |
| grievances | ticket_no, trip_id?, reporter_id, district_id?, category, narrative_ref, incident_at, location?, route_id?, department_id?, assignee_id?, status, ack_due_at?, resolve_due_at?, priority | U ticket. Private by default. Unmapped cases enter triage |
| grievance_events | grievance_id, actor_id?, action, from_status?, to_status, visibility, note_ref?, occurred_at | Public-to-reporter and internal messages separate |
| case_evidence | grievance_id, asset_id, uploaded_by, visibility | U case + asset. Inherit case restrictions |
| escalations | grievance_id, stage, due_at, sent_at?, recipient_membership_id | U case + stage + due time |
| invoices | issuer_id, buyer_id, number, currency, subtotal_minor, tax_minor, total_minor, due_on, status | U issuer + number. Issued invoices immutable |
| invoice_lines | invoice_id, delivery_id, description, basis_kg, rate_minor_per_t, amount_minor, tax_minor | Guard against duplicate active billing of same delivery |
| payments | invoice_id, provider, external_order_ref, external_payment_ref?, amount_minor, currency, status, settled_at? | U provider + external payment when present |
| payment_events | provider, external_event_ref, payment_id?, verified_at, payload_hash, outcome | U provider + event. Replay-safe |
| credit_notes | invoice_id, number, amount_minor, reason, approved_by | U invoice + number. Keep independent refund history |
| refunds | payment_id, external_ref, amount_minor, state | U payment + external_ref. Sum successful refunds ≤ settled |
| assets | owner_org_id, object_key, mime, byte_count, checksum, scan_status, retention_until? | U key. Private storage |
| notifications | user_id, event_id, template_key, locale, channel, state, read_at? | U recipient + event + channel |
| commands | actor_id, scope_key, operation, client_key, request_hash, state, result_ref?, server_seq, processed_at? | U actor + scope + operation + client key. Retain through retry horizon |
| change_log | seq, scope_key, entity_type, entity_id, version, action | U seq. Includes removal tombstones. Recheck access at read |
| outbox | event_id, aggregate_type, aggregate_id, event_type, payload, available_at, attempts, published_at? | U event_id. Emit compact references, no private narratives |
| audit_log | actor_id?, scope_key, action, target_type, target_id, command_id?, correlation_id, redacted_diff, occurred_at | Immutable. Include sensitive reads, decisions, exports and grants |
| report_jobs | requested_by, scope_key, report_type, filters, snapshot_at, state, asset_id?, expires_at | Recheck grants before download |

### 4.5 Relationships and physical design

```mermaid
erDiagram
  SITES ||--o{ LISTINGS : publishes
  LISTINGS ||--o{ REQUESTS : receives
  REQUESTS ||--o| ALLOCATIONS : grants
  ALLOCATIONS ||--|{ QUOTA_BUCKETS : schedules
  ALLOCATIONS ||--o{ NOMINATIONS : splits
  NOMINATIONS ||--o{ TRIPS : plans
  VEHICLES ||--o{ TRIPS : serves
  DRIVERS ||--o{ TRIPS : drives
  TRIPS ||--o| RESERVATIONS : holds
  RESERVATIONS ||--|{ RESERVATION_PARTS : draws
  QUOTA_BUCKETS ||--o{ RESERVATION_PARTS : funds
  TRIPS ||--o| VISITS : admits
  VISITS ||--o| WEIGHT_RECORDS : records
  TRIPS ||--o| DELIVERIES : confirms
  TRIPS o|--o{ GRIEVANCES : concerns
  GRIEVANCES ||--|{ GRIEVANCE_EVENTS : records
```

- Add composite FKs or transactional checks for nomination to allocation, assignment to carrier, destination to buyer, gate to site, weight to visit and matching pass. Map approved_by, decided_by and other human actor references to users with audited grant context. Scope keys are server-generated.
- Restrict historical deletion. Never cascade-delete financial, quota, trip or grievance history. Separate redactable personal fields from immutable audit metadata.
- Index foreign keys and query paths below. Use partial unique indexes on vehicle and driver for trips in admitted, loaded, in_transit or awaiting_receipt states. Reject scheduling overlaps when time slots are supplied. Enforce one current trip pass per trip and one active vehicle pass per nomination + vehicle with explicit deactivation on expiry.
- Recommended indexes follow. Add measured query plans to performance tests before introducing summary tables.

```sql
CREATE INDEX pending_queue ON requests(listing_id, seq) WHERE status = 'pending';
CREATE INDEX quota_due ON quota_buckets(allocation_id, valid_through, service_day);
CREATE INDEX fleet_day ON trips(nomination_id, service_day, state);
CREATE INDEX driver_history ON trips(driver_id, service_day DESC, id);
CREATE INDEX case_inbox ON grievances(department_id, district_id, status, resolve_due_at);
CREATE INDEX relay_due ON outbox(available_at) WHERE published_at IS NULL;
CREATE INDEX scoped_sync ON change_log(scope_key, seq);
CREATE INDEX vehicle_history ON location_points(session_id, captured_at DESC);
```

### 4.6 Additional tables for supply planning, Association and FIFO

Apply the same primary key, tenant, time, audit and concurrency conventions as above.

| Table | Fields | Constraint |
|---|---|---|
| monthly_schedules | site_id, grade_id, month, scheduled_kg, status, approved_by | Unique site + grade + period + active revision |
| auction_awards | schedule_id, award_ref, kg, proof_asset_id, incremental | Unique supplier reference. Include incremental awards once |
| association_members | association_org_id, carrier_org_id, owner_user_id?, verified_by, valid_from, valid_to?, state | Verified local owners get a carrier identity |
| queue_pools | association_org_id, code, next_sequence, active | One administrative ordering scope |
| reporting_points | pool_id, name, district_id, address, hours, verifier_id, active | Unique code per pool |
| reporting_routes | point_id, site_id, destination_id, valid_from, valid_to? | Unique effective route |
| transport_bookings | reference, allocation_id, association_org_id, destination_id, point_pool_id, requested_kg, preferred_payload_kg?, from_day, to_day, contact_ref, instructions?, status, opened_at? | Unique reference. Lock against duplicate demand |
| booking_movements | booking_id, assignment_id?, from_state, to_state, kg, command_id, line_no | Immutable transfers. Unique command + line |
| queue_entries | pool_id, point_id, vehicle_id, driver_id, seq, reported_at, status, previous_entry_id? | Unique pool + seq. One live entry per truck and driver |
| queue_preferences | entry_id, destination_id, rank | Unique entry + rank and entry + destination. Rank 1–3 |
| match_decisions | entry_id, booking_id?, reason_code, rule_version, checked_at, actor_kind | Keep evidence for every bypass |
| assignments | entry_id, booking_id, trip_id, planned_kg, assigned_at, base_deadline, adjusted_deadline, state | Unique entry and trip. Check planned kg positive |
| gate_arrivals | assignment_id, gate_id, officer_id, observed_at, received_at, evidence_id?, outcome | One accepted arrival per assignment. Preserve other scan attempts |
| delay_reviews | assignment_id, type, starts_at, ends_at, evidence_id?, state, reviewer_id?, reason | Apply only approved time. Merge overlapping intervals |
| assignment_cancellations | assignment_id, reason, released_kg, replacement_entry_id?, occurred_at | Unique assignment. Link exactly one requeue on timeout |
| carrier_profiles | org_id, ownership_kind, verified_at?, supplier_verifier_id?, status | Support both independent owners and fleets |
| trip_weight_drafts | visit_id, tare_kg, captured_by, captured_at, draft_slip_no? | One draft per visit. No effect on lifted kg |
| invitations | org_id, recipient_ref, role_id, expires_at, state, invited_by | One active grant invitation per scope |
| privacy_requests | user_id, kind, scope, notice_version, state, export_job_id? | Separate private export permissions |

Add listings.schedule_id and passes.deactivated_at. Map individual owners to a verified carrier membership. For open pools create the carrier's eligibility link at first match with nullable cap_kg. A null cap means no separate carrier ceiling. Explicit caps plus total uncapped usage must still respect the shared balance. Persist all remaining section 14 form data through typed columns or dedicated child tables. Include proof references, addresses, receiver details, booking contact, history and decision reasons. Document the final schema-to-field mapping.

```mermaid
erDiagram
  ALLOCATIONS ||--o{ TRANSPORT_BOOKINGS : funds
  QUEUE_POOLS ||--|{ REPORTING_POINTS : covers
  REPORTING_POINTS ||--o{ QUEUE_ENTRIES : receives
  QUEUE_ENTRIES ||--|{ QUEUE_PREFERENCES : ranks
  QUEUE_ENTRIES ||--o| ASSIGNMENTS : matches
  TRANSPORT_BOOKINGS ||--o{ ASSIGNMENTS : needs
  ASSIGNMENTS ||--|| TRIPS : creates
  ASSIGNMENTS ||--o| GATE_ARRIVALS : records
  ASSIGNMENTS ||--o{ DELAY_REVIEWS : allows
  ASSIGNMENTS ||--o| ASSIGNMENT_CANCELLATIONS : ends
```

## 5. Business invariants and transaction design

### 5.1 Supply and FCFS

1. Supplier creates a draft with a site, grade, eligibility list, quantity, application window, lifting calendar and policy preview. Validate dates, then publish. Freeze commercial terms once the first receipt exists.
2. A buyer submits a positive quantity in kg. Lock the listing, recheck open interval [open, close), eligibility, command uniqueness and verified organisation. Allocate next_seq and timestamp inside this transaction. Queue priority is committed receipt order per listing. Never sort by device clock or offline creation time.
3. Approve only the first pending request under the listing lock. Reject with a reason or approve the requested amount in full. For insufficient stock hold for review. No implicit partial grants or skipping. Closure prevents new requests and leaves unresolved decisions visible.
4. Commit approval, stock counter, allocation, policy snapshot, daily buckets, audit and outbox atomically. A rejected request consumes no stock. Available listing kg = published − approved. No automatic resale of lapsed quantities.
5. A buyer may set carrier caps. Lock the parent allocation on each change. Sum of all consumed carrier quantities plus outstanding commitments cannot exceed the grant. Use sum of current caps including retained historical usage on closed nominations. Never reduce a cap below its lifted + held. Close by releasing only unspent cap. A cap is a ceiling and does not reserve daily buckets.

### 5.2 Configurable quota

Use integer arithmetic including intermediate multiplication. Given Q kg over D eligible service days, release on one-based day i is floor(i × Q / D) − floor((i − 1) × Q / D). Reject D = 0. For 1,000 kg over three days release 333, 333 and 334. Allow positive window size W, default 3. Ineligible dates never release. Default calendar includes all local dates. Optional working-day calendars count only the approved schedule. Close at midnight following the last local date, no automatic extension.

| Mode | Last eligible service index for bucket i |
|---|---|
| Rolling | min(D, i + W − 1) |
| Fixed block anchored at allocation start | min(D, ceil(i / W) × W) |

Derive future, eligible and expired from site date even if a job is late. Expire only unused, unheld quantities. Apply oldest valid bucket first. Record unique expiry events by bucket and applicable residual movement, including any later release of an expired hold. Run reconciliation on reads and commands using one authoritative balance function. Materialised counters must match the ledger.

| No previous pickup, 300 t / 30 days | Day 1 | Day 2 | Day 3 | Day 4 | Day 5 |
|---|---:|---:|---:|---:|---:|
| Rolling free t | 10 | 20 | 30 | 30 | 30 |
| Rolling expired t | 0 | 0 | 0 | 10 | 20 |
| Fixed free t | 10 | 20 | 30 | 10 | 20 |
| Fixed expired t | 0 | 0 | 0 | 30 | 30 |

Rolling example with an 18 t lift on day 4 leaves 2 t from day 3 plus 10 t from day 4. On day 5 another 10 t releases, giving 22 t. The prior 10 t lapse stays recorded.

**Always reconcile** approved = future + free eligible + held + lifted + expired. All five terms are mutually exclusive. Unassigned carrier capacity is a separate dimension. Never add it to free kg. A carrier can currently collect min(parent free, cap − own lifted − own held when a cap exists). If two carriers each display overlapping availability, label it shared and recompute at admission.

Policy editor must preview both schedules against a missed pickup, a partial pickup and the final short block. Require an effective date, change reason, authorised approver and revision. Changes apply to new allocations. A live correction is a separate audited adjustment with before/after validation.

### 5.3 Trip, QR and physical movements

Trip states follow scheduled → pass_ready → admitted → loaded → in_transit → awaiting_receipt → delivered. Cancel before entry with a reason. Disputed receipt enters disputed until the receiver and supervisor decide. After entry, use controlled exception commands with evidence. Never delete a visit or overwrite a posted weight.

| QR configuration | Binding and verification |
|---|---|
| Trip | Single scheduled trip, carrier, driver assignment, vehicle, site and validity. Consume with the unique visit. Revoke on assignment change |
| Vehicle | Reusable for one vehicle and nomination within validity. Resolve the current eligible trip and driver at scan. If multiple match require explicit authorised selection and physical verification. Never admit against vehicle alone |
| Both | Permit either credential. Both resolve to the same unique visit and reservation per trip. Second scan returns existing visit details or denial |

Use random opaque credentials via an established secure library. Store digest for verification, deliver QR securely to assigned device, rotate lost passes and audit revocation. No personal information in QR, logs, URLs or analytics. Presenting the QR does not authenticate a driver. Match the real plate and driver. A camera fallback lookup requires authenticated staff, verified trip and same checks.

**Admission transaction** — authenticate and validate active shift, lock allocation → nomination → trip → pass → vehicle → driver → eligible buckets in fixed order. Recheck state, current documents, identity, gate site, valid dates, pass scope, capacity, usage caps and available kg. Reject excess with the exact available quantity. Write reservation parts oldest first, visit, trip event, ledger holds, audit and outbox. Do not post a lift on scan. Retry serialization conflicts with the original command key. Two 8 t trucks against 10 t must leave one hold and 2 t free.

**Weight** — manually enter both weights and a site-unique slip, optionally photograph it. Show calculated net, planned quantity and difference before commit. Under locks settle the original parts oldest first. Post net once and return unused holds to eligible or expired balance. For an 8 t hold and 7 t actual from 10 t free originally, end with 3 t free, 7 t lifted. Hold excess or inconsistent weights for supervisor review. No automatic overdraw. Block exit until reconciled. Open visits crossing the cutoff keep their holds. Freeze affected allocation admissions until supervisor reconciliation. Never silently time out a physical visit.

**Exit and delivery** — check visit, plate and posted weight, log exit officer and timestamp. Driver marks arrival with proof, received quantity and optional remark. Authorised receiver at the assigned destination confirms independently with name, time and receipt reference or proof. A driver cannot accept their own delivery. Differences require a reason and dispute review. Delivery changes no mine quota. Finalise receipt once and keep evidence history. Delivery works with GPS off.

### 5.4 Grievances

Driver chooses current or past trip, incident category, district, description and optional image, voice, video or landmark. Permit a case with no trip when appropriate. Show who can see the details. Obtain location only with permission. A submitted case gets a server ticket, event history and status. Private evidence is never exposed to the transporter by default.

- Proposed configurable routing maps revenue issues to Revenue, permit issues to RTO, threats or obstruction to Police/SP, loading errors to mine operations. Unknown jurisdiction, inactive route or unavailable officer goes to monitored triage. Require client-approved routing before production.
- Submitted → triage or assigned → acknowledged → investigating → resolved → closed. Allow transfer and reopening with reasons, visible history and new deadlines. Assignment is distinct from officer acknowledgement. Never claim external dispatch.
- Officers log in individually and see only their authorised inbox. Claim work atomically. Recheck destination jurisdiction on transfer and remove prior access unless separately authorised. Expose reporter-safe updates and keep internal notes separate.
- Configure acknowledgement and resolution deadlines by severity and department, deduplicate escalation jobs and show overdue age. Do not present the app as an emergency response service.

### 5.5 Optional modules and sizing

**GPS** — organisation flag plus trip permission. Start only during a permitted active trip, show visible tracking status, stop at arrival, cancellation or revocation. Use both mobile platforms' permission flows. Queue samples while offline, discard duplicates and label stale points. Never imply live position from a cached sample. Disabled means no tracking SDK activation, permission prompt or background job.

**Finance** — organisation flag plus finance permission. Proposed default invoices use accepted delivery quantity and approved rate snapshot. Define payer, payee, rounding, taxes and terms before activation. Use fixed-point arithmetic. Draft → issued → partially paid → paid or credited. Integrate hosted provider checkout in sandbox first. Verify callbacks using provider SDK, deduplicate event, lock invoice, check currency and amount, record settlement atomically and reconcile to provider statements. Browser redirects cannot mark paid. Use credit notes and approved refunds. Never store card details. With flag off hide menus, deny writes and preserve authorised access to historical records.

**Capacity** — scoped limits for active vehicles, active drivers and accepted trip schedules per carrier service date. Use configured carrier timezone consistently for counters. Lock counter on activation or scheduling. Retried commands count once. Reassigning a date updates both counters in stable order. Warn at configurable threshold, reject over cap and show which administrator can raise it. Lowering limits preserves existing trips. Limits are business controls and do not guarantee throughput.

## 6. API contract and events

Use /api/v1. Commands include Idempotency-Key and expectedVersion for edits. Server derives actor and scope from authenticated context. Return opaque IDs, server time and correlation ID. Transmit bigint kg and minor amounts as decimal strings. Encode timestamps as ISO 8601 UTC and service days as YYYY-MM-DD. Cursor responses contain items, nextCursor and asOf. Default 25, max 100. Generate request, response and typed error schemas in OpenAPI. Paths with braces are parameters.

| Endpoint | Inputs → result |
|---|---|
| GET /me and POST /session/context | Valid memberships → select grant, scoped permissions, flags and locale |
| POST /organisations and POST /memberships | Profile or invite plus role and scopes → pending record |
| PUT /organisations/{id}/settings | Limits, flags, effective date, version → audited new revision |
| POST /sites/{id}/policies/preview and POST /sites/{id}/policies | Policy and sample calendar → schedule or immutable revision |
| POST /listings and POST /listings/{id}/publish | Draft terms → ID, then open listing |
| GET /listings and POST /listings/{id}/requests | Filters or requestedKg → offers or numbered receipt |
| GET /listings/{id}/queue and POST /requests/{id}/decision | Ordered rows or action, reason, version → decision and allocation |
| GET /allocations/{id}/balance and POST /allocations/{id}/nominations | As-of balance or carrierId, capKg, dates → nomination |
| POST /vehicles and POST /drivers | Verified carrier and compliance fields → fleet record |
| POST /schedules and POST /schedules/{id}/awards | Monthly plan or incremental award and evidence → available supply |
| POST /associations/{id}/members and POST /reporting-points | Membership or reporting coverage → scoped record |
| POST /transport-bookings and POST /transport-bookings/{id}/review | Allocation, route, kg and window or decision → booking state |
| GET /queue and POST /queue/check-in | Pool, truck, driver, ordered preferences → server position |
| POST /internal/match | Worker only, pool ID → transactionally created assignment and trip or reason for waiting |
| GET /assignments/{id} and POST /assignments/{id}/delays | Current deadline or traffic/outage evidence → review |
| POST /delays/{id}/decision and POST /internal/expire-assignments | Reviewer decision or worker tick → adjusted deadline or idempotent cancellation |
| POST /gate/arrivals | Assignment proof, gate and plate → accepted arrival time and verification status |
| POST /trips/{id}/cancel | Authorised reason → reviewed trip state. No general-purpose manual truck assignment |
| POST /passes and POST /passes/{id}/revoke | Mode, binding and expiry or reason → protected credential or revocation |
| POST /gate/verify and POST /gate/admit | Token, gate and selected trip → masked result, then confirmation proof and plate match → visit |
| POST /visits/{id}/weight and POST /visits/{id}/exit | Slip, tareKg, grossKg, evidence or exit gate → posted balance or dispatch |
| POST /exceptions/{id}/resolve | Evidence, reason and remedy → reviewed outcome |
| POST /trips/{id}/arrival and POST /deliveries/{id}/decision | Proof, receivedKg → pending receipt. Accept or dispute → status |
| POST /grievances and GET /grievances/{id} | Category, district, evidence and optional trip → ticket or filtered timeline |
| POST /grievances/{id}/events | Claim, acknowledge, transfer, update, resolve or reopen with reason → event |
| POST /assets/init and POST /assets/{id}/complete | Size, mime, checksum → protected upload and scanning status |
| GET /dashboard and GET /insights/{metric}/rows | Scope, date range, filters, optional snapshot → cards or matching details |
| GET /me/tours and PUT /me/tours/{key} | Role, surface, version, step, action → persisted state |
| POST /sync/push and GET /sync/pull | Commands or cursor → individual outcomes and scoped changes |
| POST /tracking/sessions and POST /tracking/{id}/points | Trip permission and sample batch → accepted sample IDs |
| POST /invoices and POST /invoices/{id}/checkout | Accepted deliveries or invoice → draft or hosted checkout |
| POST /payments/webhooks/{provider} | Provider-authenticated callback → durable event result |
| POST /reports and GET /reports/{id} | Report and filters → queued job, then authorised download |

For all other section 14 pages add scoped collection GET, detail GET, permitted POST/PATCH and explicit decision endpoints to OpenAPI. Never expose generic CRUD for state transitions. Include signed attachment access and documented 401, 403, 409 and 422 responses.

Example error, HTTP 409

```json
{"code":"QUOTA_EXCEEDED","params":{"requestedKg":"8000","availableKg":"2000"},"retryable":false,"correlationId":"demo-42"}
```

Return 401 for expired session, 403 for forbidden operation, 404 for absent or out-of-scope objects, 409 for state conflict, 422 for invalid fields, 429 for limits and 503 for temporary outage. Localise code and parameters on both clients. Distinguish retryable transport failures from permanent business conflicts.

Write domain state, command outcome, audit and outbox in one transaction. Same key and payload returns the original safe result after authorisation. Different payload on the same key returns 409. Workers deduplicate event IDs, retry with bounded backoff and expose dead letters for review. Events include AllocationApproved, HoldCreated, LiftPosted, TruckExited, DeliveryConfirmed, CaseAssigned, CaseOverdue and PaymentSettled. Live events invalidate scoped caches and trigger refetch. Avoid sending private details in push payloads.

## 7. Portal and app experience

### 7.1 Design system

Build a restrained modern logistics SaaS workspace. Use shadcn/ui dashboard-01 and sidebar-07 as composition references. Use original CoalFlow components and operational data. No institutional banners, ticker strips, rainbow tiles, dense boxed forms, fake growth badges, unreadable glass overlays or decorative charts.

| Token | Specification |
|---|---|
| Canvas, surface, border | #F5F6FA, #FFFFFF, #E5E6EF |
| Ink, secondary, selected | #191B2D, #565B72, #EFEDFF |
| Primary, hover | #5340C9, #412FA4 with white text |
| Success, caution, danger | #116049 on #DEF6EE, #814406 on #FFF1D8, #942B34 on #FCE8E7. Include text and icon |
| Type | Geist or system sans, Noto Sans Devanagari and Noto Sans Oriya for local scripts. 14/21 body web, 16/24 mobile, 28/36 title, 36–52 metric. Tabular digits |
| Layout | 4 px base, 16–24 px gaps, 16 px panel radius, 10 px controls, subtle 1 px dividers. One dark ink summary panel per dashboard at most |

Desktop ≥1200 px has a 224 px collapsible rail, compact header, organisation switcher, search, language, notifications and help. Main area uses 12 columns and max width 1440 px. Tablet 768–1199 uses a compact rail, two cards per row and drawers. Phones use one column, 16 px gutters, labelled cards in place of wide tables and sticky primary actions clear of safe areas. Driver tabs are Home, Trips, Pass, Grievances and Profile. Gate opens on Scan. Never put essential actions behind hover.

**Buyer example at 1440 px** — title and allocation selector, date context and Assign transporter action. First row shows available today with nearest expiry across six columns, held quantity and outstanding receipts across three columns each. Second row shows 30-day lifting versus released quantity and carrier breakdown. Below, show exceptions ordered by urgency. On mobile show available today, expiry detail and the next action before trend charts. Never add together overlapping carrier limits.

| Surface | Required interaction |
|---|---|
| Supply and queue | Saved filters, clear queue sequence, sticky table header, quick preview sheet and reasoned decision. A sorted view cannot reorder approval priority |
| Allocation | Daily release calendar, expiry breakdown, accessible chart, split editor showing remaining unassigned tonnes before saving |
| Fleet | Search by plate or driver, compliance filters, trip timeline and assignment conflict explanation |
| Gate | Large camera area, lookup fallback, bold plate, masked driver, status and one explicit confirm. Prevent double taps |
| Weight | Numeric keypad, kg suffix, live net preview, slip evidence and confirm summary showing released hold |
| Receipt | Expected and received kg side by side, proof preview and clear Accept or Dispute |
| Grievance | Category tiles, voice or text, privacy preview, acknowledgement timeline. Department inbox shows age, owner and next action |
| Reports | Site and date controls, accessible chart toggle, drill-down table and scoped export. Distinguish snapshot and live data |
| Settings | Preview policy consequences, feature dependencies and cap usage. Show effective date and impact before save |

### 7.2 KPI cards are navigation

Every KPI is an accessible link or button with a visible destination clue. Render a short label, primary number with unit, useful context, timestamp and action. One whole-card target. No nested controls. Give it a keyboard focus ring and meaningful screen reader name. Never display a placeholder zero during loading. An honest empty result remains clickable and explains how to proceed.

| Audience and card | Exact computation and context | Click opens |
|---|---|---|
| Supplier · Unallocated supply | Sum published minus approved per open listing, once per listing. Show nearest closing date | /supply/listings?state=open with listing balances |
| Supplier · Waiting for approval | Count pending requests, show age of oldest receipt | /supply/queue?status=pending ordered by listing and sequence |
| Buyer · Available today | Sum free eligible kg across distinct active allocations. Show amount expiring at next cutoff | /allocations?bucket=free with per-day detail |
| Buyer · At risk tonight | Free kg whose last service date is today. Exclude future and held | /allocations?bucket=expiring with carrier planning action |
| Buyer · In gate holds | Sum outstanding reservation parts. Show oldest hold duration | /trips?state=held |
| Association · Unassigned demand | Sum unassigned kg on active bookings by site and destination | /association/bookings?state=unassigned |
| Association · Trucks waiting | Count waiting entries, oldest age and median wait by pool | /association/queue?state=waiting |
| Association · Deadline approaching | Assigned without accepted arrival and less than five minutes left | /association/assignments?deadline=near |
| Owner · My queue entry | Live position, server time and eligibility explanation | /association/queue?scope=own |
| District · No-shows | Distinct timeout cancellations by point and day | /association/cancellations?reason=timeout |
| Dispatcher · Ready to schedule | Distinct active compliant vehicles with no conflicting assignment on selected date | /fleet/vehicles?availability=ready |
| Driver · Next pickup | Earliest upcoming assigned trip with site and time, otherwise empty action | /trips?state=upcoming then selected trip |
| Entry · Denied scans | Count denied scan events this shift, show leading reason and distinct vehicle count where known | /gate/arrival?view=scans&result=denied |
| Weight clerk · Awaiting weight | Admitted visits without posted weight. Show longest wait | /weights?state=pending |
| Exit · Ready to leave | Loaded visits with no exit and no blocking exception | /gate/exit?state=ready |
| Supervisor · Lifted today | Sum posted net kg by site local posting date, adjusted by authorised reversals | /reports?type=lifting&basis=posted |
| Receiver · Awaiting acceptance | Count reported arrivals with pending receipt | /deliveries?state=awaiting_receipt |
| Officer · Overdue grievances | Distinct open cases past applicable acknowledgement or resolution deadline. Show oldest breach | /cases?deadline=overdue |
| Admin · Approaching limit | Organisations at or above configured threshold for at least one capped metric | /admin/limits?filter=near-limit |
| Finance · Outstanding | Issued total less credits and net applied payments per currency, excluding voids. Separate overpayments | /finance/invoices?state=outstanding |
| GPS · Stale devices | Tracking-enabled active trips beyond configured freshness threshold, including no sample | /tracking?freshness=stale |

Server returns metric key, unit, exact value, context parameters, asOf, scoped snapshot ID, allowed route key and filters. Map route keys through a client allowlist. Derive summary and detail rows from the same scoped query, group before joins and use a bounded snapshot for drill-down. Summed quantities must reconcile to detail totals across all pages. On expiration offer refresh and disclose changed values. Preserve site, supplier, period, timezone, query, scroll and focused card on Back. For screen readers announce the filtered page title and result count.

Example for one allocation on rolling day 4 without pickups

```json
{"metric":"free_today","value":"30000","unit":"kg","context":{"expiringKg":"10000"},"asOf":"2027-06-04T03:30:00Z","snapshotId":"demo-s4","routeKey":"allocationList","filters":{"site":"mine-a","serviceDay":"2027-06-04","bucket":"free"}}
```

Display “30 t available today” and “10 t expires tonight”. Clicking opens three 10 t eligible buckets from days 2–4. Compare completed periods to equivalent completed periods only. For a zero baseline show “No prior activity”. Avoid arrows implying more denials or complaints are positive. If a metric is unauthorised or disabled omit its value, route and tour step.

### 7.3 Motion and scrolling specification

| Interaction | Timing | Behaviour |
|---|---|---|
| Card hover and press | 140 ms ease-out, 90 ms press | Lift 2 px and reveal arrow, press returns to baseline. Same focus cue on keyboard |
| Route or tab | 180 ms ease-out | Fade and translate at most 6 px. Keep shell stationary and move focus to heading |
| Drawer and modal | 220 ms enter, 160 ms exit | Opacity and transform. Trap focus, lock background, restore trigger and scroll position |
| KPI refresh | 150 ms | Crossfade changed value. No rolling counters for operational quantities |
| Chart | 260 ms first appearance | One reveal. Do not replay on polling, hover or every filter change |
| Spotlight | 180 ms | Move cutout after target settles. Recalculate on resize, scroll, font load and keyboard appearance |
| Anchors and validation | Native smooth scroll or 240–320 ms on mobile | Use scroll margin below sticky bar. Scroll to first invalid field and focus it |

Keep native wheel, touch, keyboard and scrollbar behaviour. No scroll hijacking, looping effects or mandatory intro animation. Use transform and opacity, reserve skeleton dimensions, cancel stale transitions on rapid navigation and virtualise long lists. Do not reset scroll on background refresh. Respect prefers-reduced-motion, Flutter disableAnimations and the account setting. With any enabled use instant movement and no smooth scrolling. Never delay a safety-related result to finish animation.

Target 4.5:1 normal text contrast, visible 3 px focus, minimum 44 px touch targets on web and 48 logical px on mobile. Test 200% zoom, keyboard-only navigation, TalkBack, VoiceOver and long translated labels. Provide labelled alternatives to maps, QR and charts.

## 8. First login and spotlight tutorial

### 8.1 First-run sequence

1. Offer English, हिन्दी and ଓଡ଼ିଆ before login. Persist selection locally and sync to profile after authentication. First authentication requires connectivity.
2. Authenticate, choose an authorised role and organisation when multiple exist, select the relevant site. Complete required security steps separately. A pending invitation or missing grant leads to an access explanation.
3. Wait for permissions, enabled features and the first usable home view. Present “Welcome to CoalFlow” with the role, what the user can achieve, estimated time, Start tour and Skip for now. Avoid repeated automatic prompts.
4. On Start, spotlight one real component at a time using a soft dimmed backdrop, 8 px cutout padding, 12 px corner radius and a short anchored popover. Use stable data-tour keys on web and stable widget keys on Flutter. Include Step n of m, title, one action-oriented sentence, Back, Next, Skip and Finish. First step has no Back. Keep Skip visible throughout.
5. Finish records completion and returns focus to the suggested first task. Skip immediately dismisses, marks skipped and leaves every feature usable. Provide Help → Guided tour and Profile → Replay tutorial. Replay never resets business records.

### 8.2 Role-specific steps in order

Each arrow denotes a distinct highlighted element. Use read-only examples for empty accounts. For each key register route, target, translation keys, permission predicate, fallback and preferred placement.

| Role | Spotlight path |
|---|---|
| Admin | Organisation switcher → Invite users → Role scopes → Limits → Audit log |
| Supplier | Available supply → Create listing → Queue order → Approval preview → Lifting report |
| Buyer | Browse offers → Request quantity → Available today → Split carriers → Delivery history |
| Association | Incoming bookings → Review coverage → Queue position → Match reason → Delay reviews |
| Owner | Vehicle approval → Reporting point → Preferences → Queue status → Assigned pass |
| District monitor | District selector → Queue age → Cancellations → Grievance summary |
| Dispatcher | Vehicle compliance → Driver check → Report truck → Automatic assignment → Pass mode |
| Driver | Next trip → Show QR → Trip progress → Confirm arrival → Raise grievance → Offline queue |
| Entry officer | Scan → Check plate and driver → Quota result → Admission confirmation preview |
| Weight clerk | Waiting vehicles → Slip number → Gross and tare → Net preview |
| Exit officer | Ready vehicles → Weight verification → Exit confirmation preview |
| Receiver | Incoming trips → Proof → Received quantity → Accept or dispute |
| Supervisor | Active holds → Exceptions → Reconciliation → Reports |
| Coordinator | Triage → District mapping → Transfer → Escalations |
| Department officer | My inbox → Acknowledge → Internal notes → Reporter update → Resolution |
| Finance | Accepted deliveries → Draft invoice → Payment status → Reconciliation |
| Auditor | Scope → Filters → Record history → Approved export |

Example buyer step definition

```json
{"tour":"buyer.home","version":1,"step":"available","route":"/allocations","target":"buyer.quota.free","requires":"allocation.read","titleKey":"tour.buyer.free.title","bodyKey":"tour.buyer.free.body","fallback":"buyer.allocations.heading","placement":"bottom"}
```

Sample copy for the third buyer step. Title “What can I collect today?” Body “This balance excludes tonnes already held at the gate. Open it to see what expires tonight.”

### 8.3 Persistence and edge cases

- Key progress by membership, surface, tour and version. States unseen → active → completed or skipped. Interruption saves last stable step and offers Resume or Skip on return. Skipped and completed tours stay dismissed across logins. A new version offers optional What's new. Explicit replay starts a new attempt.
- Filter unavailable steps before counting. Navigate only to authorised routes. Wait for layout and target for at most two seconds, scroll into view once, then position. Fall back to the section heading or skip missing targets. If none remain, show contextual help. Never obstruct scanning or urgent reporting.
- Use accessible dialog semantics, announce progress, move focus inside, support Tab, Shift+Tab and Escape to skip. Mobile Back returns one step or dismisses on the first. Place popover above or below the target, use a bottom sheet on narrow screens and avoid the keyboard. Keep controls reachable at large text sizes.
- Guided actions never issue a payment, grant access, approve coal, submit a complaint, activate GPS, capture media or admit a truck. Highlight a preview only. Block underlying destructive controls during a tour.
- Offline save progress per user locally. Sync with expected version. A stale active event cannot reopen a dismissed attempt. Sign-out and role changes remove overlays and clear the prior view. Record start, skip, completion and missing-target counts without collecting business content.

## 9. Offline operation and reconciliation

Mobile is offline-capable for previously authenticated users on enrolled devices. Web is online-first. This proposal permits field capture during outages. Physical admission, official posting and commercial approvals require an authoritative connection because two isolated devices cannot safely share the last tonne.

| Operation | Offline behaviour | On reconnect |
|---|---|---|
| Read assigned work and show previously issued pass | Encrypted cached snapshot with last verified time and expiry. Hide expired pass | Refresh assignments and revocations |
| Gate verification | Collect scan reference and plate for review. Clearly show “Not verified — connect to admit” | Require fresh officer confirmation and online validation. Never auto-admit |
| Manual weight | Save draft, slip and evidence | Revalidate visit and require authorised posting |
| Arrival and receipt | Record pending evidence and proposed receipt | Upload evidence, validate trip version, submit once and show confirmed or conflict |
| Grievance | Save text, voice and media with local reference. Label “Waiting to send” | Create server ticket. Retry evidence independently and link when scanned |
| GPS | Buffer authorised samples under size and time limits | Deduplicate samples. Never restart cancelled tracking |
| Onboarding | Save local state | Merge by role, tour version and attempt |
| FCFS request, FIFO check-in, allocation, QR issuance, exit, payment | Draft only where useful. No final success or implied queue position | Explicit submission after fresh balance and permissions |

Local tables include cached_records(scope, type, id, version, payload, verified_at), pending_commands(key, scope, operation, body, base_version, dependency_key, state, attempts, retry_at), pending_files(id, encrypted_path, checksum, uploaded_parts), sync_cursors(scope, cursor) and local_tours. Keep keys in platform protected storage. Require device unlock and a time-bounded offline session. Remove secrets on logout. Warn about pending work before logout, isolate unsent data under the original identity and purge on authorised device reset. Never show it to a different user.

**Sync algorithm**

1. Persist local change and pending command atomically with stable UUID. Mark queued, sending, confirmed, needs review or failed in the UI. Provide Sync now, pending count and last successful sync.
2. On foreground, reconnect or manual retry, renew session and recheck grants. Pull changed entities and tombstones by opaque server cursor. Rebuild expired cursors without dropping pending work.
3. Process dependencies first and serialize mutations per entity. Send key, expected version and client capture time. Server uses its clock for queue and quota. Recheck permissions on every command. Persist individual acknowledgements before advancing cursor.
4. Retry timeouts and temporary outages with bounded exponential backoff and jitter. A lost response reuses the same key. Show 409 conflicts with local and server values. Never auto-overwrite weight, finance or quota. A permission loss quarantines the command for review.
5. Pull authoritative results, refresh cards and display server ticket or receipt. Mobile background scheduling is best effort. Always provide foreground recovery.

If fully disconnected mine operations are essential, plan a separate site-authority design with a single local authority and pre-reserved stock before enabling offline admission. This requires additional operational sign-off.

## 10. Languages and content

Use en-IN, hi-IN and or-IN. Share message IDs and ICU plural rules, generate web JSON and Flutter ARB, localise validation and server error codes. Embed compatible fonts for PDF output. Preserve registration numbers, currency codes, IDs and entered narratives. Translate system messages, not user evidence. Store canonical dates and quantities and format them for the selected locale. Changing language must preserve form state, scroll and tour position. Require native-language review for field and financial wording before release.

| Key | English | हिन्दी | ଓଡ଼ିଆ |
|---|---|---|---|
| tour.start | Start tour | परिचय शुरू करें | ପରିଚୟ ଆରମ୍ଭ କରନ୍ତୁ |
| tour.skip | Skip for now | अभी छोड़ें | ଏବେ ଛାଡ଼ନ୍ତୁ |
| tour.next | Next | आगे | ପରବର୍ତ୍ତୀ |
| tour.back | Back | पीछे | ପଛକୁ |
| tour.finish | Finish | समाप्त करें | ଶେଷ କରନ୍ତୁ |
| sync.pending | Waiting to send | भेजना बाकी है | ପଠାଇବାକୁ ବାକି ଅଛି |

## 11. Security, operations and deployment

- Use short-lived tokens, secure browser cookies, CSRF protection on cookie-authenticated writes, input validation, TLS and managed secrets. Apply per-actor, per-device and per-operation rate controls. Revoke sessions on suspension. Use scoped SQL policies where applicable with transaction-local identity and default deny.
- Require independent authorisation for role escalation, financial adjustments and manual quota corrections. Audit old/new redacted values, time, actor, scope and reason. Never log raw tokens, OTPs, licence details, complaint evidence, personal coordinates or financial credentials.
- Enforce object-level scope for every nested record, file URL, dashboard, notification, report and cached query. Private links expire quickly. Block unscanned uploads. Agree retention windows separately for movement, grievances, documents, audit and payments. Test restore and restricted deletion.
- Reports cover supply, FCFS history, daily balances, carrier allocation, visits, slips, deliveries, exceptions, grievance ageing and optional finance. Use site-local half-open intervals, exact kg in exports and explicit timezone. Protect spreadsheet cells from formula interpretation. Log export scope and expiry.
- Use local, test, staging and production environments. Local compose runs PostgreSQL, Redis, private object store, API, worker and web. Mobile uses a configurable development API address. Provide .env.example with DATABASE_URL, REDIS_URL, API_ORIGIN, OIDC_ISSUER, OIDC_CLIENT_ID, OBJECT_STORE_ENDPOINT, BUCKET, GPS_ENABLED=false, FINANCE_ENABLED=false and provider secret references. Never expose server secrets to clients.
- CI checks pinned dependencies, lint, type checks, unit tests, migration from blank and previous schema, contracts, real PostgreSQL integration, browser journeys, translations, Flutter analysis and device tests. Android build on supported SDK runners. Use macOS with Xcode for iOS builds. Distribution requires owner signing identities and store accounts. No automatic publication.
- Roll out compatible schema additions before consumers. Keep old mobile contracts functioning through the declared upgrade window. Use feature flags, single-site shadow pilot, daily slip reconciliation and controlled expansion. On mismatch pause affected writes, preserve evidence and roll back compatible app versions. Do not replay gate actions automatically.
- Instrument API latency, database locks, worker lag, overdue tickets, unmatched payments, pending sync age, duplicate replays and reconciliation deltas. Alert on any nonzero ledger imbalance. Test backup restoration and document recovery time and point objectives with the operator.

### Suggested performance gates

Treat these as test targets, not promised production capacity. Parameterise suppliers, carriers, fleet size, drivers, daily trips, simultaneous scans, samples per minute and offline burst size. Start with two suppliers, three mines, two buyers, three carriers and overlapping memberships. Test configured limits at N−1, N and N+1. Benchmark at expected peak and twice peak with a shared allocation hot spot. Proposed p95 targets on agreed pilot equipment are dashboard under 2 seconds and gate API under 1 second excluding camera and network. Report actual latency, failed requests and worker recovery. Never trade correctness for speed.

## 12. Acceptance tests and definition of done

| ID | Exercise | Pass condition |
|---|---|---|
| A01 | Two suppliers, one buyer and two active contexts | No cross-supplier private data in lists, deep links, counts, downloads or cache |
| A02 | Simultaneous requests and duplicate approvals | Unique receipt order, oldest decision only, single stock debit |
| A03 | Both window modes, partial pickup, calendar gap, midnight, remainder and close | Matches §5.2 and invariant at every step |
| A04 | Split 10,000 t into 4,000, 3,500 and 2,500, then add 1 t | Reject excess. Reducing below held + lifted also fails |
| A05 | Two gates use vehicle and trip QR for one trip simultaneously | Exactly one visit and one hold. Reusable vehicle QR works on a later eligible trip |
| A06 | Two 8 t reservations compete for 10 t, winning truck posts 7 t twice | One admission. Final balance 3 t free and 7 t lifted |
| A07 | Truck exits without weight or receives less at destination | Missing weight blocks exit. Short receipt opens dispute without changing lift |
| A08 | Submit grievance offline, restart and retry after lost response | One server ticket, attachments linked once, no exposure to employer |
| A09 | Route unknown district and transfer to valid department | Monitored triage, correct new officer access, separate acknowledgement |
| A10 | Toggle optional flags off and on | No hidden requests, permissions or jobs when disabled. Duplicate payment callback applies once |
| A11 | First login, skip, reload, resume interruption, replay, change role and switch language | No forced repetition or lost steps. No real command on tour interaction |
| A12 | Each KPI with active filters, zero, late data, Back and keyboard | Totals match detail, active context and scroll restored, timestamp visible |
| A13 | Reduced motion, 200% zoom, long Odia labels and keyboard-only navigation | No clipped controls, forced animation or inaccessible focus |
| A14 | Offline scanner, revoked pass, stale version, unsent receipt and account switch | No silent success, stale writes or other user's cached content |
| A15 | Limits reached simultaneously and shifted service date | No cap bypass or double count |
| A16 | 360, 390, 768, 1280 and 1440 px plus real Android and iOS devices | Screenshots, tap targets, offline sync, camera permissions and locale checks recorded |
| A17 | Check in two eligible trucks and retry the first check-in | Two unique positions. Earlier eligible truck wins |
| A18 | Truck 1 has no matching destination. Truck 2 matches | Truck 2 assigned, truck 1 keeps position with logged reason |
| A19 | Concurrent worker attempts across pools | One assignment per truck, no booking overcommitment |
| A20 | Arrive at 10:30 for 10:00 assignment, verify at 10:32 | Arrival accepted. No auto cancellation |
| A21 | No arrival, timeout runs twice | One cancellation, one release and one tail requeue. Booking stays open |
| A22 | Overlapping approved delays of 10:05–10:15 and 10:10–10:20 | 15 extra minutes only. Deadline 10:45 |
| A23 | Cancel trip with reusable vehicle QR | Old assignment cannot admit. Future valid trip remains possible |
| A24 | Exercise each P-number with valid and invalid form data | Role, persistence after reload, errors, empty states and accessibility evidenced |
| A25 | 1,000 t order, first full 25 t delivery | 975 t outstanding, 39 full trips equivalent. No duplicate allocation |
| A26 | Driver offline at deadline during recorded outage | Evidence pending, no automatic gate approval, review before penalty |

### Implementation order

| Stage | Deliverable | Exit evidence |
|---|---|---|
| M0 | Repository, local services, migrations, seed, scopes, design tokens, three locales, web and mobile shells, onboarding engine | Clean setup, role switch isolation and skippable tour |
| M1 | Supplier listing → buyer request → oldest approval → quota → multi-carrier split. Real linked KPIs | One database-backed vertical slice and concurrency results |
| M2 | Association, booking, fleet, FIFO, preferences, assignment timer, exceptions, both QR modes, gate, weight, exit and delivery | End-to-end physical workflow with exception cases |
| M3 | Durable offline queue, grievance routing, officer inbox, evidence and notifications | Offline restart, triage and privacy results |
| M4 | Reports, exports, settings and optional GPS and finance adapters | Feature-off tests and sandbox reconciliation |
| M5 | Device, language, security, performance, recovery and pilot | Release checklist, unresolved risks, user guide and operating runbook |

Every stage includes responsive layouts, translated strings, accessible loading, empty, denied, offline and retry states, scoped data, test evidence and updated contracts. Never mark stub integrations or unrun builds complete.

## 13. Decisions still needed before live use

Keep the confirmed scope in §1. Track only unresolved operating details. Obtain written decisions on shortfall handling, non-working days, policy change authority, manual slip evidence, recipient proof and tolerances, district routing and escalation hours, retention, offline session lifetime, capacity targets, hosting, payment provider, tax rules and distribution credentials. Until confirmed use synthetic fixtures, exact-quantity grants, calendar days, zero automatic tolerance, monitored triage and disabled external integrations. Do not block local development on live credentials.

Confirm the pool boundaries, tie-breaker across bookings, delay approval authority, policy if fewer than three destinations exist, cancellation treatment for no other waiting vehicles and approval of final partial loads. These are configurable operational decisions. Use the documented defaults in local demonstrations.

## 14. Page-by-page forms and actions

**73 pages and workflows.** A page may be a routed view, drawer or mobile screen. Use the same underlying permissions and domain rules on every surface. All filters, actions and field requirements below supplement the common conventions at the start of this file.

### Access, onboarding and common pages

Use /allocations as the searchable, filterable parent list for /allocations/:id. Show buyer, site, period, grade, approved, free, expiring, held, lifted and expired quantities. Open the daily breakdown when a row is selected. Gate arrival includes a scoped read-only scan history. The trip register exposes hold status. Populate all master selectors from scoped API records.

#### P01 · Sign in

- **Route** `/login` · All users
- **Inputs and filters** — Language, email or mobile number, sign-in method, verification code when challenged.
- **Display** — Masked identifier, resend countdown, session status.
- **Actions and checks** — Request code, verify, retry, recover access. Rate-limit attempts. Never reveal whether an account exists.

#### P02 · Account recovery

- **Route** `/recover` · Account holder
- **Inputs and filters** — Registered contact, recovery code, replacement factor when instructed by identity provider.
- **Display** — Challenge expiry and support channel.
- **Actions and checks** — Reverify identity and revoke old sessions. Never bypass privileged MFA.

#### P03 · Accept invitation

- **Route** `/invite` · Invited user
- **Inputs and filters** — Display name, verified contact, preferred language, acceptance of applicable notice.
- **Display** — Inviting organisation, role, scope and expiry.
- **Actions and checks** — Accept or decline. Reject expired, mismatched or previously used invite.

#### P04 · Choose workspace

- **Route** `/workspace` · Signed-in user
- **Inputs and filters** — Active membership, site or district and shift when required.
- **Display** — Role, allowed locations and enabled features.
- **Actions and checks** — Continue or switch. Clear previous cache and filters. Missing permissions lead to access request.

#### P05 · Home

- **Route** `/home` · Each role
- **Inputs and filters** — Period, site?, organisation within permitted scope?, status?.
- **Display** — Role KPIs from section 7, latest changes, priority actions and last refresh.
- **Actions and checks** — Open filtered records, refresh or replay tutorial. Empty home explains the first task.

#### P06 · Profile and preferences

- **Route** `/profile` · Account holder
- **Inputs and filters** — Name, contact changes?, locale, reduced motion, notification channels, density.
- **Display** — Verified contacts, grants and active devices.
- **Actions and checks** — Save, reverify changed contacts, revoke device or sign out. Role is read-only.

#### P07 · Guided tour and help

- **Route** `/help` · All roles
- **Inputs and filters** — Topic, language, tutorial choice, search?.
- **Display** — Progress, step count, role-specific support instructions.
- **Actions and checks** — Start, resume, skip or replay. No live action from the tutorial.

#### P08 · Notifications

- **Route** `/notifications` · Recipient
- **Inputs and filters** — Type?, unread only?, date range?.
- **Display** — Time, title, safe summary, delivery state and record link.
- **Actions and checks** — Open or mark read. Recheck scope before opening the linked record.

#### P09 · Privacy and data export

- **Route** `/privacy` · Account holder
- **Inputs and filters** — Export category, period, format, identity confirmation on export.
- **Display** — Current privacy notice, version, request ID, status and link expiry.
- **Actions and checks** — Review notice and request personal export. Exclude third-party evidence and internal notes.

#### P10 · Sync centre

- **Route** `/sync` · Enrolled mobile user
- **Inputs and filters** — State filter?, retry selection?, conflict resolution choice and reason when required.
- **Display** — Pending count, capture time, last sync, failure reason, server versus device values.
- **Actions and checks** — Retry, refresh or review differences. Never silently overwrite a financial or physical event.

### Administration and master records

#### P11 · Organisation application

- **Route** `/organisations/apply` · Organisation representative
- **Inputs and filters** — Type, legal name, display name, registration identifier if applicable, GSTIN?, PAN?, CIN?, address, district, state, PIN, contact name, phone, email, evidence files.
- **Display** — Application number, submission date, status, correction request.
- **Actions and checks** — Save draft, submit, correct and resubmit. Detect duplicate registrations. Keep financial IDs restricted.

#### P12 · Organisation verification

- **Route** `/admin/organisations` · Verification officer
- **Inputs and filters** — Type?, status?, district?, decision, reason for rejection or suspension, review note?.
- **Display** — Verified contact, evidence, duplicate flags, active work and change history.
- **Actions and checks** — Approve, request corrections, reject, suspend or restore. Escalate open trips before disabling access.

#### P13 · Users and invitations

- **Route** `/admin/users` · Organisation admin
- **Inputs and filters** — Name, phone or email, organisation, role, permitted sites or districts, start, end?, invite language.
- **Display** — Invite state, active grants and last sign-in.
- **Actions and checks** — Invite, resend, suspend or revoke. Cannot delegate privileges outside own scope.

#### P14 · Role permissions

- **Route** `/admin/roles` · Platform admin
- **Inputs and filters** — Role name, permission checklist, scope type, change reason, reviewer.
- **Display** — Affected users and before/after permission diff.
- **Actions and checks** — Preview, submit and independently approve. Protect last active administrator.

#### P15 · Districts and offices

- **Route** `/admin/offices` · Platform admin
- **Inputs and filters** — State, district code, district name, department type, office code, office name, active flag, officer memberships.
- **Display** — Coverage, reporting officer and unmapped cases.
- **Actions and checks** — Create, edit or deactivate. Require replacement coverage or triage.

#### P16 · Mine and dispatch site

- **Route** `/admin/sites` · Supplier admin
- **Inputs and filters** — Supplier, site code, name, address, district, time zone, working hours, latitude?, longitude?, active flag.
- **Display** — Gate count, service days and scheduled tonnes.
- **Actions and checks** — Create, edit and archive. Unique site code per supplier. Configure three initial sites without hard-coding the count.

#### P17 · Gates and shifts

- **Route** `/admin/gates` · Site supervisor
- **Inputs and filters** — Site, gate code, direction, officer, shift start and end, active flag.
- **Display** — Current duty roster, pending admissions and active visits.
- **Actions and checks** — Assign, rotate or end shift. Validate interval and prevent conflicting assignments.

#### P18 · Reporting points

- **Route** `/admin/reporting-points` · Association admin
- **Inputs and filters** — Association, point code, address, district, supported pickup sites, reporting hours, verifier, queue pool, status.
- **Display** — Active vehicles, last check-in and closure flag.
- **Actions and checks** — Create or close point. Keep queue history and redirect new arrivals if closed.

#### P19 · Delivery destinations

- **Route** `/destinations` · Buyer manager
- **Inputs and filters** — Destination code, plant name, street address, district, PIN, receiver membership, hours, site contact, coordinates?.
- **Display** — Authorised receivers, status and open trips.
- **Actions and checks** — Save or deactivate. Do not strand active deliveries.

#### P20 · Coal grades

- **Route** `/admin/grades` · Supplier
- **Inputs and filters** — Supplier, grade code, label, specification?, active flag.
- **Display** — Listings using this grade.
- **Actions and checks** — Create and retire. Block duplicate codes per supplier.

#### P21 · Service calendar

- **Route** `/admin/calendar` · Supplier supervisor
- **Inputs and filters** — Site, service date or range, open/closed, reason, replacement date if approved.
- **Display** — Affected listings, service days and active reservations.
- **Actions and checks** — Preview and publish. Lock historical schedules against retroactive change.

#### P22 · Quota and pass settings

- **Route** `/admin/policies` · Supplier supervisor
- **Inputs and filters** — Site, rolling or fixed, window days default 3, service calendar, QR mode trip/vehicle/both, effective date, reason, approver.
- **Display** — Day-by-day preview, final short block, previous version.
- **Actions and checks** — Compare, approve and publish new version. Never silently reprice or recalculate an active allocation.

#### P23 · Organisation limits

- **Route** `/admin/limits` · Platform admin
- **Inputs and filters** — Organisation, max active vehicles?, max active drivers?, max trips per service day?, alert threshold, time zone, GPS and finance toggles, effective date, reason.
- **Display** — Current usage, remaining capacity and affected users.
- **Actions and checks** — Validate positive caps or explicitly uncapped. Preserve existing work when lowering limits.

#### P24 · Audit history

- **Route** `/admin/audit` · Scoped auditor
- **Inputs and filters** — Period, actor?, action?, record ID?, organisation?, correlation ID?.
- **Display** — Time, actor, change, reason, redacted values and request reference.
- **Actions and checks** — Open history and export permitted metadata. Read-only, no case narratives or QR tokens.

### Coal availability, approval and balances

#### P25 · Monthly schedule

- **Route** `/supply/schedules` · Supplier head office
- **Inputs and filters** — Month, site, grade, scheduled tonnes, additional e-auction tonnes, auction reference and proof if used, collection dates.
- **Display** — Net eligible supply, published amount, remaining balance and overlaps.
- **Actions and checks** — Validate, approve and freeze. Prevent counting the same auction award twice.

#### P26 · Publish coal offer

- **Route** `/supply/listings` · Supplier officer
- **Inputs and filters** — Schedule, site, grade, quantity, eligible buyers, application opening and closing instants, collection dates, policy version.
- **Display** — Unpublished supply, planned releases, status and listing ID.
- **Actions and checks** — Draft, preview, publish or close. Block excess or overlapping allocation of the same supply.

#### P27 · Available coal

- **Route** `/offers` · Buyer
- **Inputs and filters** — Site?, grade?, collection period?, open only?.
- **Display** — Supplier, available tonnes, deadline, eligibility, three-day mode and daily schedule.
- **Actions and checks** — View listing or start request. Closed listings are read-only.

#### P28 · Coal request

- **Route** `/requests/new` · Buyer
- **Inputs and filters** — Listing, requested tonnes, reference?, note?, supporting document?.
- **Display** — Available quantity, dates, request number, server receipt time and queue sequence after submit.
- **Actions and checks** — Review and submit once. Show pending receipt separately from granted coal. Offline draft gets no position.

#### P29 · My requests

- **Route** `/requests` · Buyer
- **Inputs and filters** — Period?, site?, status?, receipt number?.
- **Display** — Requested and approved kg, receipt, sequence, reviewer decision, reason, allocation link.
- **Actions and checks** — View status or download receipt. Hide competitors.

#### P30 · Supplier approval queue

- **Route** `/supply/queue` · Supplier officer
- **Inputs and filters** — Listing, status filter?, selected receipt, approve or reject, mandatory rejection reason.
- **Display** — Oldest pending receipt, buyer, requested amount, remaining stock, estimated daily schedule.
- **Actions and checks** — Approve full amount or reject. Prevent out-of-order decisions and duplicate grants.

#### P31 · Allocation details

- **Route** `/allocations/:id` · Buyer and supplier
- **Inputs and filters** — As-of date, ledger type?, carrier?.
- **Display** — Approved, future, free, reserved, collected, expired, expiring tonight, daily calendar, booking balance, policy and allocation letter.
- **Actions and checks** — View history, download letter or start transport booking. Enforce role restrictions.

#### P32 · Carrier eligibility and limits

- **Route** `/allocations/:id/carriers` · Buyer with Association review
- **Inputs and filters** — Association, eligible carriers, optional limits per carrier, dates, reason for changes.
- **Display** — Combined caps, used, held and outstanding quantities.
- **Actions and checks** — Add several eligible carriers or use open pool. No direct truck selection or reordering. Guard previously committed quantities.

#### P33 · Expiry and exceptions

- **Route** `/operations/exceptions` · Supervisor
- **Inputs and filters** — Type, allocation or trip, reason, evidence, proposed remedy, reviewer decision and comment.
- **Display** — Original event, affected kg, before/after balances, open holds.
- **Actions and checks** — Freeze, investigate, approve correction or reject. Require independent review and compensating entries.

### Association, booking and vehicle queue

#### P34 · Association directory

- **Route** `/associations` · Platform admin
- **Inputs and filters** — Association name, registration, districts, served sites, supported destinations, contact, coordinator, verification evidence, active dates.
- **Display** — Approved members and point coverage.
- **Actions and checks** — Verify and activate. Membership is separate from supplier affiliation.

#### P35 · Carrier membership

- **Route** `/association/members` · Association officer
- **Inputs and filters** — Association, transporter or individual owner, service area, effective dates, status, decision reason.
- **Display** — Verification status, vehicle count, active assignments and unresolved issues.
- **Actions and checks** — Review membership and suspend future work with reason. Supplier verification remains required.

#### P36 · Book transport

- **Route** `/transport/new` · Buyer
- **Inputs and filters** — Approved allocation, pickup site, destination, Association, tonnes required, earliest and latest service dates, preferred payload?, contact, instructions?.
- **Display** — Unbooked balance, daily quota, carrier eligibility, estimated trips and booking number.
- **Actions and checks** — Save, review, submit. Validate route, dates and uncommitted quantity. Round estimated trip count up, cap last load at remainder.

#### P37 · My transport bookings

- **Route** `/transport/bookings` · Buyer
- **Inputs and filters** — Period?, site?, destination?, Association?, state?, booking ID?.
- **Display** — Requested, unassigned, assigned, held, in transit, received and disputed quantities plus trip history.
- **Actions and checks** — Inspect, change unassigned balance or cancel remainder with reason. Never revoke a loaded trip from this screen.

#### P38 · Booking desk

- **Route** `/association/bookings` · Association coordinator
- **Inputs and filters** — Booking, review decision, eligible queue pool, service window, correction reason if returned, comment?.
- **Display** — Supplier allocation, destination, required payload, waiting vehicles, time pending and unmet tonnes.
- **Actions and checks** — Validate and open for matching, return for correction or decline with reason. No manual priority changes.

#### P39 · Individual owner application

- **Route** `/owners/apply` · Independent owner
- **Inputs and filters** — Name, verified phone, district, address, vehicle, driver, ownership proof, Association, reporting point.
- **Display** — Application ID, verification stage, correction details.
- **Actions and checks** — Submit to supplier verification. Activate independent login only after verification and membership approval.

#### P40 · Vehicle master

- **Route** `/fleet/vehicles` · Transporter or owner
- **Inputs and filters** — Registration, owner, carrier, type, make?, model?, payload capacity, registration certificate, permit, insurance, fitness, emissions document where applicable, expiry dates, photo?, GPS device ID?.
- **Display** — Normalised plate, verification, availability, expiring documents and active trip.
- **Actions and checks** — Create, update, upload renewal, flag maintenance. Prevent duplicate active plates.

#### P41 · Driver master

- **Route** `/fleet/drivers` · Transporter or owner
- **Inputs and filters** — Name, account, phone, carrier, licence number, class, expiry, licence evidence, portrait, language, emergency contact?.
- **Display** — Verification status, assigned work, masked identity.
- **Actions and checks** — Invite, verify or suspend. Prevent overlapping active assignments. Employer cannot access private complaints.

#### P42 · Fleet verification

- **Route** `/supplier/fleet-review` · Supplier verifier
- **Inputs and filters** — Vehicle and driver references, document checklist, decision, reason if declined, validity review date.
- **Display** — Original files, duplicate alerts and expiry warnings.
- **Actions and checks** — Verify or request correction. Expired required documents block assignment.

#### P43 · Truck check-in

- **Route** `/queue/check-in` · Carrier or verified owner
- **Inputs and filters** — Reporting point, approved vehicle, verified driver, availability confirmation, ranked destination choices 1, 2 and 3.
- **Display** — Payload, server check-in time, immutable queue number, status.
- **Actions and checks** — Confirm presence and join once. Require three distinct served destinations. If fewer exist show configuration issue, never duplicate choices.

#### P44 · Queue monitor

- **Route** `/association/queue` · Association and restricted owner view
- **Inputs and filters** — Point?, eligible site?, destination?, status?, vehicle search?.
- **Display** — Sequence, waiting time, ranked choices, eligibility, matching result, skip reason, last refresh.
- **Actions and checks** — Monitor, inspect match history, withdraw own waiting vehicle with reason. No drag-and-drop priority edits. Hide other owners’ details.

#### P45 · Assignment history

- **Route** `/association/assignments` · Association officer
- **Inputs and filters** — Booking?, queue entry?, date?, status?, trip reference?.
- **Display** — Matched vehicle, driver, rank, destination, remaining capacity, chosen preference, assigned time, deadline and pass status.
- **Actions and checks** — Inspect automated decision or retry eligible match after correction. Never override FIFO from a dropdown.

#### P46 · Delay exceptions

- **Route** `/association/delays` · Driver or transporter submits, supervisor reviews
- **Inputs and filters** — Assignment, traffic or system failure, start and end, reason, evidence?, review outcome and reviewer note.
- **Display** — Original deadline, verified excluded minutes, revised deadline and event history.
- **Actions and checks** — Submit, approve or deny. Deduplicate overlapping intervals and prevent self-approval.

#### P47 · Cancellation history

- **Route** `/association/cancellations` · Association and supplier supervisor
- **Inputs and filters** — Period, point?, reason?, vehicle?, booking?.
- **Display** — Original sequence, deadline, arrival record, excluded delays, released quantity, new sequence and reassignment.
- **Actions and checks** — Inspect auto-cancellation or raise review. Keep original receipt and link replacement entry.

### Trips, gates and delivery

#### P48 · Trip register

- **Route** `/trips` · Dispatcher, buyer and assigned field users
- **Inputs and filters** — Date, booking?, driver?, vehicle?, status?, destination?.
- **Display** — Trip code, queue assignment, site, driver, truck, planned weight, deadlines, movements and next action.
- **Actions and checks** — Inspect, notify assigned driver or request cancellation before admission. Trip creation comes from the matching service.

#### P49 · Driver home

- **Route** `/driver` · Driver
- **Inputs and filters** — Selected assigned trip, language preference?.
- **Display** — Next trip, plate, mine gate, destination, planned load, countdown, pass state, offline banner and emergency contacts.
- **Actions and checks** — Open pass, directions, report delay, file grievance or review trip history.

#### P50 · Pass management

- **Route** `/passes` · Dispatcher
- **Inputs and filters** — System assignment, mode allowed by policy, validity interval, revoke or replace reason if applicable.
- **Display** — Trip and vehicle bindings, pass validity, issue time, usage and revocation history.
- **Actions and checks** — Issue automatically on assignment or reissue after authorisation. Reissue cannot restart timer.

#### P51 · Digital pass

- **Route** `/driver/pass` · Driver
- **Inputs and filters** — Select assigned trip if several exist.
- **Display** — Protected QR, reference, plate, driver, site, destination, deadline, last online verification and validity.
- **Actions and checks** — Show full-screen, refresh or request assistance. Replace expired or revoked QR with status.

#### P52 · Mine gate arrival

- **Route** `/gate/arrival` · Entry officer
- **Inputs and filters** — Gate, scan token or manual reference, observed plate, confirmed presence.
- **Display** — Server arrival time, trip, reporting deadline and adjusted timeliness.
- **Actions and checks** — Log physical reporting immediately before longer checks. Retry duplicate scan without a second arrival.

#### P53 · Entry verification

- **Route** `/gate/admit` · Entry officer
- **Inputs and filters** — Arrival reference, driver match, plate match, selected trip for ambiguous reusable pass, photo?, denial reason if denied.
- **Display** — Masked identity, documents, booking, gate, policy, capacity, planned and available kg.
- **Actions and checks** — Verify then explicitly admit and reserve, or deny and log. No hold for a failed check.

#### P54 · Manual weighment

- **Route** `/weights` · Weight operator
- **Inputs and filters** — Visit, unique site slip number, empty kg, loaded kg, slip image?, remarks?.
- **Display** — Plate, reserved kg, computed net, unused kg, difference, operator and timestamp.
- **Actions and checks** — Save tare, enter gross, review and post once. Excess creates blocked exception. No hardware integration.

#### P55 · Exit desk

- **Route** `/gate/exit` · Exit officer
- **Inputs and filters** — Exit gate, trip scan or reference, observed plate, slip confirmation, departure evidence?, hold reason if blocked.
- **Display** — Posted net, entry time, clearance status, open exceptions and destination.
- **Actions and checks** — Confirm dispatch only after valid weight and resolved holds. No second quota deduction.

#### P56 · Active trip

- **Route** `/driver/trip/:id` · Driver
- **Inputs and filters** — Arrival action, optional navigation and consented tracking controls.
- **Display** — Source, destination, contacts, load, route if enabled, trip events and sync state.
- **Actions and checks** — Report incident, navigate or record arrival. No tracking permission dependency.

#### P57 · Delivery proof

- **Route** `/deliveries/new` · Driver
- **Inputs and filters** — Trip, arrival time, destination, reported received kg, delivery receipt reference or evidence, shortage note if different.
- **Display** — Dispatched kg, variance and local or server submission state.
- **Actions and checks** — Capture proof, queue offline or submit once. Driver cannot sign off as receiver.

#### P58 · Incoming deliveries

- **Route** `/deliveries` · Receiver
- **Inputs and filters** — Destination, trip, measured kg, receipt number or proof, accept or dispute, reason for difference.
- **Display** — Dispatch slip, driver evidence, difference, current state and confirmed time.
- **Actions and checks** — Accept matching quantity or open dispute. Independent receiver only.

#### P59 · Dispute resolution

- **Route** `/deliveries/disputes` · Receiver and supervisor
- **Inputs and filters** — Dispute, verified amount, evidence, finding, resolution, approver.
- **Display** — Expected, reported, accepted and disputed quantities, notes and previous actions.
- **Actions and checks** — Resolve with audit and separately authorise any replacement shipment. Preserve original mine weight.

### Grievances and district oversight

#### P60 · Raise grievance

- **Route** `/grievances/new` · Driver
- **Inputs and filters** — Trip if relevant, category, district or unknown, incident date and time, description, landmark?, optional location with permission, photo/video/audio?, safe contact preference?.
- **Display** — Likely receiving office or triage, evidence privacy, local pending reference or actual server ticket.
- **Actions and checks** — Save offline, review and send. Permit reports before entry, during transit and after delivery. No evidence requirement.

#### P61 · My grievances

- **Route** `/grievances` · Driver
- **Inputs and filters** — Ticket search?, date?, status?, category?.
- **Display** — Personal ticket number, created time, department, public timeline, acknowledgement and resolution.
- **Actions and checks** — Open detail, add evidence, respond or request reopening with reason. No internal notes.

#### P62 · Grievance routing

- **Route** `/admin/grievance-routes` · District administrator
- **Inputs and filters** — District, category, department, escalation owner, severity, acknowledgement and resolution minutes, effective date, active flag.
- **Display** — Existing coverage, overlaps, unmapped categories and preview destination.
- **Actions and checks** — Test with synthetic case, publish version or retire. No silent drops.

#### P63 · Manual triage

- **Route** `/cases/triage` · Grievance coordinator
- **Inputs and filters** — Ticket, validated district, category, target department, assignee?, urgency, transfer reason.
- **Display** — Age, missing routing data, office availability and assignment history.
- **Actions and checks** — Assign or transfer to authorised team. Remove former access when no longer authorised.

#### P64 · Department inbox

- **Route** `/cases` · Authorised officer
- **Inputs and filters** — District, department, priority?, category?, overdue only?, owner?, status?.
- **Display** — Ticket number, age, acknowledgement deadline, resolution deadline, owner and next action.
- **Actions and checks** — Claim atomically, acknowledge, investigate and open case. Never show all districts by default.

#### P65 · Case workspace

- **Route** `/cases/:id` · Assigned officer
- **Inputs and filters** — Action, internal note?, reporter update?, visibility, attachments?, finding and outcome for resolution, reason for transfer or reopening.
- **Display** — Restricted narrative, evidence, deadlines, activity and reporter-visible preview.
- **Actions and checks** — Investigate, escalate, transfer, resolve or close. Require explicit public update on resolution. Separate private and public forms.

#### P66 · District dashboard

- **Route** `/district` · District monitor
- **Inputs and filters** — Authorised district, site?, period, Association?, complaint category?.
- **Display** — Aggregate dispatch, queue waits, cancellations, late arrivals, unresolved counts and ageing.
- **Actions and checks** — Open scoped aggregates, fairness report and escalation list. Monitoring does not grant private case access.

### Optional modules and reporting

#### P67 · Live fleet map

- **Route** `/tracking` · Authorised fleet monitor
- **Inputs and filters** — Period, vehicle?, status?, route?, freshness threshold?.
- **Display** — Last known location and time, accuracy, active trips, stale flags and stops.
- **Actions and checks** — Open permitted trip history. Show unavailable or stale location honestly. Map must have a table alternative.

#### P68 · Tracking preferences

- **Route** `/tracking/settings` · Fleet admin and driver
- **Inputs and filters** — Organisation enablement, trip permission, capture interval, retention, optional geofence and radius, consent state.
- **Display** — Device permission, active session and last sample.
- **Actions and checks** — Start or stop tracking only for active authorised trips. Disable on arrival or revocation.

#### P69 · Invoice register and editor

- **Route** `/finance/invoices` · Finance operator
- **Inputs and filters** — Issuer, buyer, accepted deliveries, rate per tonne, currency, tax rules, issue and due dates, invoice reference and notes?.
- **Display** — Line kg, converted tonnes, subtotal, taxes, total, credits, paid and due.
- **Actions and checks** — Draft, preview, issue and download. Prevent duplicate billing. Lock issued amounts.

#### P70 · Payment and receipt

- **Route** `/finance/payments` · Authorised payer and finance operator
- **Inputs and filters** — Invoice, amount, currency, payment method, external reference for approved manual records, evidence if manual.
- **Display** — Outstanding amount, order reference, verified status, receipt and reconciliation date.
- **Actions and checks** — Start hosted checkout, verify callback, reconcile or download receipt. Do not accept raw card details.

#### P71 · Credits and refunds

- **Route** `/finance/refunds` · Finance reviewer
- **Inputs and filters** — Original invoice or payment, type, amount, reason, evidence?, independent authorisation.
- **Display** — Settled total, prior credits and refundable amount.
- **Actions and checks** — Submit, approve, settle or reject with reason. Deduplicate provider events.

#### P72 · Report centre

- **Route** `/reports` · All roles within scope
- **Inputs and filters** — Report type, from and to, supplier?, site?, buyer?, carrier?, destination?, grade?, status?, grouping, output format.
- **Display** — Applied filters, units, timezone, totals, comparison period, detail rows and last update.
- **Actions and checks** — Run, drill down, reset filters and export CSV, XLSX or PDF. Enforce role-specific fields.

#### P73 · Export history

- **Route** `/reports/exports` · Requesting user
- **Inputs and filters** — Requested period?, report type?, state?.
- **Display** — Job, snapshot time, row count, format, expiry and failure details.
- **Actions and checks** — Refresh, retry failed jobs or download a short-lived private file. Check auth again.


## 15. Final handoff checklist

- [ ] Every P-number maps to an implemented page, role policy, data source, translated labels and automated or documented test.
- [ ] Each editable form saves and reloads with valid data. Invalid data, duplicate clicks, concurrent edits and insufficient permissions have explicit outcomes.
- [ ] Show monthly offers, receipts, allocation letters, quota and expiry statements, carrier splits, booking progress, queue fairness, skipped matches, delay decisions, cancellation history, gate movements, loading slips, delivery disputes, ticket ageing and optional payment reconciliation.
- [ ] Demonstrate one full booking, an approved delay, a no-show, an excess load, a disputed delivery and a private grievance using synthetic data.
- [ ] Provide migrations, seed data, role walkthroughs, sample exports, API documentation, environment template, rollback instructions, testing evidence and known limitations.
- [ ] Name untested builds, disabled integrations and remaining decisions. Keep mock providers disabled in production.

### Prompt for continuing work

```text
Read ANTIGRAVITY.md, STATUS.md and docs/coverage.md. Verify current code against the first incomplete page and journey. Continue implementation with migrations, real API calls, all required fields, permission checks, accessible interactions and tests. Update the coverage matrix and report actual outcomes. Preserve existing working data and components.
```
