# CoalFlow / MCL — Consolidated System Specification & Rules (Confirmed)

Last updated: 2026-12-31  
Status: **Approved Baseline (Extends `ANTIGRAVITY.md` Release 4)**

This document captures the consolidated CoalFlow / MCL specification along with the **four confirmed governance decisions** resolving conflicts with Release 4.

---

## Confirmed Governance Decisions (2026-12-31)

1. **Two-Tier Priority Timer + Cross-Area `claim_lock_token` (Extends Existing FIFO):**
   - Extends (does not delete) the existing 3-destination ranked FIFO queue (`queue_preferences` in `frontend/db/migrations/005_r4_association_fifo.sql`).
   - Bookings open with a configurable **Phase A — Association Priority Window** (default 3–4 hours), then transition at `fallback_opens_at` to **Phase B — Open Fallback Window** for Private / Independent / Individual Transporters.
   - Waitlisted trucks can express cross-area interest (`INTERESTED_ELSEWHERE`); atomic `claim_lock_token` prevents double assignment and immediately releases any losing slot to the next eligible FIFO truck.
2. **Dynamic Permission Module (No Self-Approval):**
   - District Administration owns policy defaults and can delegate request/control privileges.
   - Transporters and Association Heads may **request** a 30-min gate timer pause or extension (with mandatory reason, evidence, and configurable cap), but **independent approval** (District Admin / Site Supervisor / MCL Gate) is required. Self-approval is prohibited.
3. **Software/Manual-First Gate & Weighbridge (Hardware Flag-Gated):**
   - Phase 2 remains software/manual-first (QR verification, manual slip empty/loaded weights).
   - Boom barrier relay integration (`boom_barrier_enabled`) and automated weighbridge integration (`weighbridge_hardware_enabled`) are isolated behind feature flags with audited manual override fallbacks.
4. **No Association Lockout — Strict FCFS After Fallback:**
   - Transport Associations may continue adding trucks even after `fallback_opens_at` opens.
   - Late Association trucks do **not** jump ahead of already-waiting private/independent trucks; they enter strictly by **portal check-in timestamp (FCFS)**.

---

## 1. Roles, Registration & Verification

Dedicated self-service registration and verification portals are required for all external participants before accessing allocations or dispatch queues:

- **District Administration:** Oversight, policy defaults, audit logs, and dispute/delay governance (provisioned by system admin).
- **MCL (Mahanadi Coalfields Limited):** HQ (monthly schedules, approvals, DOs), Site/Mine staff, and Gate/Weighbridge operators.
- **Consumers (e.g., Vedanta, JSW):** Dedicated registration and verification to request monthly coal tonnage, execute DOs, float truck requirements, confirm deliveries, and manage disputes.
- **Transport Associations:** Dedicated registration for associations managing multiple member transporters, fleets, and drivers.
- **Private / Independent Transporters:** Dedicated registration for fleet owners who directly manage their own trucks and drivers.
- **Individual Transporters / Local Vehicle Owners:** Dedicated registration with unique vehicle and driver verification approved by MCL before obtaining login credentials.
- **Drivers:** Linked to verified vehicles/transporters for QR pass receipt, gate check-in, proof of delivery (PoD), and private grievance reporting.

---

## 2. End-to-End Operational Lifecycle

1. **Monthly Supply Publication:** MCL Head Office publishes available coal supply for the month (e.g., 10,000 t) across pickup sites (Sites 1–3+), covering monthly allocations and applicable e-auction quantities.
2. **Tonnage Request & Approval:** Consumers submit tonnage requests against available supply. MCL reviews and approves allocated tonnage.
3. **Delivery Order (DO) Execution & Accountability:** DO is executed/signed between MCL and the consumer and tracked as an **append-only accountability ledger** using integer **`kg`** internally (converted to tonnes at the UI with up to 3 decimal places).
4. **Truck Requirement Float:** Based on DO tonnage, the consumer calculates required trips (e.g., `1,000 t / 25 t = 40 trips`) and floats the requirement in the portal.
5. **Two-Tier Transport Fulfillment (Dynamic Priority Timer):**
   - **Phase A — Association Priority Window (configurable, typically 3–4 hrs):** Only the Transport Association can commit and assign trucks from its member transporters and drivers.
   - **Phase B — Open Fallback Window (after `fallback_opens_at`):** Remaining unfilled slots open to Private / Independent / Individual Transporters.
   - **No Association Lockout:** Associations can continue adding trucks after Phase B opens, ordered strictly by portal check-in timestamp (FCFS).
6. **Portal FCFS & Multi-Area Waitlist:**
   - All fallback ordering is handled through the portal — ordered strictly by server check-in timestamp (Option A).
   - Over-subscribed applicants are auto-waitlisted in FIFO order (never hard-rejected), keeping 3 ranked destination preferences where applicable.
   - Waitlisted trucks can mark `INTERESTED_ELSEWHERE` for open requirements in other areas/sites.
   - **Atomic Double-Assignment Guard:** A `claim_lock_token` ensures that the moment a truck receives a valid assignment/QR pass in one area, all other pending cross-area interests auto-withdraw/pause, and any losing concurrent area immediately releases its slot to the next eligible FIFO truck.
7. **QR Pass & 30-Minute Gate Rule:**
   - Upon assignment, the truck/driver receives a QR pass and a configurable **30-minute countdown** plus an optional **2–5 min grace buffer**.
   - **Primary Gate Verification:** QR scan at the MCL gate terminates the arrival timer and triggers the boom barrier (when `boom_barrier_enabled = true`) or manual barrier release with audit log.
   - **GPS Geofence:** Optional, unconfirmed feature flag (`gps_enabled`, default `false`).
   - **Expiry & Re-queueing:** If the truck fails to scan in before `adjusted_deadline` (excluding merged/deduplicated approved traffic or system delays):
     - The trip is cancelled and the slot is immediately released to the next eligible/waitlisted truck.
     - The expired truck moves to the tail of the portal FIFO queue.
8. **Weighbridge, Dispatch & Delivery Reconciliation:**
   - **Gate Checks:** Verify QR pass, vehicle plate, driver identity, and available quota. Failed checks are denied and logged.
   - **Weighbridge Control:** Quota is reserved; empty and loaded weights are recorded on one slip (`net_kg = gross_kg - tare_kg`). Manual entry is default; hardware integration is flag-gated.
   - **Load Limit Exception:** Loads outside the reserved limit trigger a **Supervisor Hold** before exit.
   - **Dispatch:** MCL confirms dispatch, posts actual lifted kg, releases unused quota back to the DO balance, and clears exit.
   - **Delivery & Dispute:** Driver submits Proof of Delivery (PoD). Consumer/receiver verifies destination weight:
     - **Match / Accepted:** Confirm receipt and close trip (close DO when full tonnage is delivered).
     - **Mismatch / Rejected:** Open a dispute while keeping the original mine weighbridge weight **immutable**.

---

## 3. Dynamic Permission Module

| Control | Default Owner | Delegated / Configurable Access | Safeguard |
|---|---|---|---|
| Fallback Priority Timer (3–4 hrs) | District Administration | MCL, Consumers (e.g., Vedanta) | Audited change log & effective timestamp |
| 30-Min Gate Countdown & Pause/Extend | District Administration | Transporters / Association Heads may **request**; Site Supervisor / MCL Gate / District Admin **approves** | Reason + evidence + max cap; **no self-approval** |
| Traffic / System Delay Exemptions | District Administration / MCL | Configurable per site/DO | Overlapping intervals merged/deduplicated |

---

## 4. Additional Policy Rules

### Three-Day Pickup Limit (Supplier-Selectable)
Example: `10 t/day` quota, no pickups on Days 1–3:
- **Rolling Window:** Unused quota rolls over (`30 t` available on Day 4; on Day 5, unused Day 1 `10 t` expires into `lapsed_kg`, keeping `30 t` available).
- **Fixed Blocks:** Unused quota does not stack across blocks (`10 t` available on Day 4; `30 t` expires).

### Driver Grievance Module
- In-app reporting channel allowing drivers to submit complaints, attach evidence (photos/documents/audio), and track resolution status.
- **Categories:** Unexplained stoppage or harassment • Permit or revenue issues • Threats or assault.
- **Privacy & Routing:** Private from employer/transporter by default. Configurable routing to responsible departments (Revenue, RTO, Police/SP, Mine Ops) with escalation SLAs and manual triage fallback.

---

## 5. Core Data Model Reference (Integer `kg` Internally)

### DO Accountability Ledger
Stored as non-negative integer `kg` internally with an exclusive conservation invariant:
- `approved_kg` (total entitlement)
- `do_kg` (executed Delivery Order amount)
- `unassigned_kg` (available to assign)
- `reserved_kg` (held before dispatch)
- `dispatched_kg` (posted mine weighbridge net; includes in-transit/accepted/disputed)
- `received_kg` (confirmed at destination)
- `disputed_kg` (subset of `dispatched_kg` pending resolution — **never double-counted**)
- `lapsed_kg` (expired unused entitlement)

### Slot Reservation & Timer
- `requirement_id`
- `total_slots`
- `association_committed_slots`
- `private_claimed_slots`
- `fallback_opens_at`
- `timer_paused_bool`
- `grace_buffer_minutes` (optional, default 0–5)
- `policy_owner_scope`

### Waitlist & Cross-Area Interest States
- `WAITING`
- `INTERESTED_ELSEWHERE` (paired with atomic `claim_lock_token`)
- `ASSIGNED`
- `ADMITTED` (gate entry completed)
- `EXPIRED` (no-show timeout → tail requeue)
- `WITHDRAWN` (voluntary exit)
- `CANCELLED` (DO/slot closed)

---

## 6. Phased Development Roadmap

1. **Phase 0 — Scope & Governance (Week 1):** Lock system-of-record boundaries, RBAC/tenant isolation, registration verification checklists, and dispute/delay authority rules.
2. **Phase 1 — Core Ledger & Registration (Weeks 2–4):** Self-service portals (Consumers, Associations, Private/Individual Transporters), master data, DO accountability ledger, and daily quota / 3-day pickup engine.
3. **Phase 2 — Booking, FIFO Queue & Gate Ops (Weeks 5–8):** Association priority timer, fallback window, portal check-in FCFS, cross-area waitlist with `claim_lock_token`, QR pass generation, 30-min gate timer (+ grace buffer), manual-first gate/weighbridge with feature-flagged hardware adapters.
4. **Phase 3 — PoD, Disputes & Grievances (Weeks 9–11):** Destination weight verification, immutable mine-weight dispute console, and private driver grievance routing & tracking.
5. **Phase 4 — Analytics & Hardening (Weeks 12–14+):** District Admin & MCL control-tower dashboards, exports/ERP sync, offline-tolerant gate operations, and load/security testing.
