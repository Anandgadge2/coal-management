# CoalFlow v3 · Entity-Relationship Diagram

Matches migrations `001_init.sql`, `002_rbac.sql`, and `003_v3_foundation.sql`.

```mermaid
erDiagram
  ORGANISATIONS ||--o{ SITES : owns
  ORGANISATIONS ||--o| ORG_SETTINGS : configures
  ORGANISATIONS ||--o{ USAGE_COUNTERS : tracks
  ORGANISATIONS ||--o{ MEMBERSHIPS : scopes
  ORGANISATIONS ||--o{ DESTINATIONS : receives_at
  USERS ||--o{ MEMBERSHIPS : holds
  USERS ||--o{ PREFERENCES : customizes
  MEMBERSHIPS ||--o{ ONBOARDING_PROGRESS : completes
  ROLES ||--o{ ROLE_PERMISSIONS : grants
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : defines
  SITES ||--o{ POLICY_VERSIONS : versions
  SITES ||--o{ LISTINGS : publishes
  LISTINGS ||--o{ REQUESTS : receives
  REQUESTS ||--o| ALLOCATIONS : grants
  ALLOCATIONS ||--|{ BUCKETS : schedules
  ALLOCATIONS ||--o{ NOMINATIONS : splits
  NOMINATIONS ||--o{ TRIPS : plans
  VEHICLES ||--o{ TRIPS : serves
  DRIVERS ||--o{ TRIPS : drives
  TRIPS ||--o{ PASSES : authorizes
  PASSES ||--o{ SCAN_EVENTS : records
  TRIPS ||--o| VISITS : admits
  VISITS ||--o{ VISIT_HOLDS : holds
  BUCKETS ||--o{ VISIT_HOLDS : funds
  BUCKETS ||--o{ LEDGER : logs
  TRIPS ||--o| DELIVERIES : confirms
  DELIVERIES ||--o{ DELIVERY_EVENTS : audits
  TRIPS ||--o{ CASES : concerns
  CASES ||--o{ CASE_EVENTS : timelines
```
