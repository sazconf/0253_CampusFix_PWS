# CampusFix Entity Relationship Diagram (Web Service v2.0)

```mermaid
erDiagram
    USERS {
        int id PK
        varchar_150 name "NOT NULL"
        varchar_191 email UK "NOT NULL"
        varchar_255 password_hash "NOT NULL (bcrypt)"
        varchar_20 role "NOT NULL"
        boolean is_active "NOT NULL DEFAULT true"
        timestamp deleted_at "NULL"
        timestamp created_at "NOT NULL"
        timestamp updated_at "NOT NULL"
    }

    AUTH_TOKENS {
        int id PK
        int user_id FK "NOT NULL"
        varchar_255 token_hash UK "NOT NULL (SHA-256)"
        timestamp expires_at "NOT NULL"
        timestamp revoked_at "NULL"
        timestamp created_at "NOT NULL"
    }

    COMPLAINT_CATEGORIES {
        int id PK
        varchar_100 name UK "NOT NULL"
        varchar_255 description "NOT NULL"
        timestamp created_at "NOT NULL"
    }

    COMPLAINTS {
        int id PK
        int reporter_id FK "NULL"
        int created_by_admin_id FK "NULL"
        int category_id FK "NOT NULL"
        varchar_200 title "NOT NULL"
        text description "NOT NULL"
        varchar_200 location "NOT NULL"
        varchar_255 photo_path "NULL (Supabase Storage key)"
        varchar_30 status "NOT NULL"
        text admin_closure_remark "NULL"
        timestamp created_at "NOT NULL"
        timestamp updated_at "NOT NULL"
    }

    ASSIGNMENTS {
        int id PK
        int complaint_id FK, UK "NOT NULL"
        int technician_id FK "NOT NULL"
        int assigned_by_admin_id FK "NOT NULL"
        timestamp assigned_at "NOT NULL"
    }

    COMPLETION_REPORTS {
        int id PK
        int complaint_id FK "NOT NULL"
        int technician_id FK "NOT NULL"
        varchar_255 photo_path "NOT NULL (Supabase Storage key)"
        text remark "NOT NULL"
        timestamp submitted_at "NOT NULL"
        varchar_20 review_status "NOT NULL DEFAULT 'PENDING'"
        text review_remark "NULL"
        int reviewed_by_admin_id FK "NULL"
        timestamp reviewed_at "NULL"
    }

    NOTIFICATIONS {
        int id PK
        int user_id FK "NOT NULL"
        int complaint_id FK "NULL"
        varchar_150 title "NOT NULL"
        text message "NOT NULL"
        boolean is_read "NOT NULL DEFAULT false"
        timestamp read_at "NULL"
        timestamp created_at "NOT NULL"
    }

    COMPLAINT_STATUS_HISTORY {
        int id PK
        int complaint_id FK "NOT NULL"
        int changed_by_user_id FK "NOT NULL"
        varchar_30 old_status "NULL"
        varchar_30 new_status "NOT NULL"
        text remark "NULL"
        timestamp created_at "NOT NULL"
    }

    CHAT_SESSIONS {
        int id PK
        int user_id FK "NOT NULL"
        varchar_200 title "NOT NULL"
        timestamp created_at "NOT NULL"
        timestamp updated_at "NOT NULL"
    }

    CHAT_MESSAGES {
        int id PK
        int session_id FK "NOT NULL"
        varchar_20 sender "NOT NULL"
        text content "NOT NULL"
        jsonb metadata "NULL"
        timestamp created_at "NOT NULL"
    }

    USERS ||--o{ AUTH_TOKENS : holds_tokens
    USERS |o--o{ COMPLAINTS : reports_complaint
    USERS |o--o{ COMPLAINTS : creates_complaint_as_admin
    COMPLAINT_CATEGORIES ||--o{ COMPLAINTS : categorizes
    USERS ||--o{ ASSIGNMENTS : assigned_as_technician
    USERS ||--o{ ASSIGNMENTS : assigns_technician
    COMPLAINTS ||--o| ASSIGNMENTS : has_assignment
    USERS ||--o{ COMPLETION_REPORTS : submits_report
    USERS |o--o{ COMPLETION_REPORTS : reviews_report
    COMPLAINTS ||--o{ COMPLETION_REPORTS : has_completion_reports
    USERS ||--o{ NOTIFICATIONS : receives_notifications
    COMPLAINTS |o--o{ NOTIFICATIONS : generates_notifications
    USERS ||--o{ COMPLAINT_STATUS_HISTORY : changes_status
    COMPLAINTS ||--o{ COMPLAINT_STATUS_HISTORY : records_status_history
    USERS ||--o{ CHAT_SESSIONS : owns_chat_sessions
    CHAT_SESSIONS ||--o{ CHAT_MESSAGES : contains_messages
```

## Modeling Scope

- Covers all **10 server-side PostgreSQL entities** managed through **Prisma ORM** on **Supabase PostgreSQL** for CampusFix Web Service v2.0 (`USERS`, `AUTH_TOKENS`, `COMPLAINT_CATEGORIES`, `COMPLAINTS`, `ASSIGNMENTS`, `COMPLETION_REPORTS`, `NOTIFICATIONS`, `COMPLAINT_STATUS_HISTORY`, `CHAT_SESSIONS`, `CHAT_MESSAGES`).
- Legacy mobile-only local draft storage is excluded from this backend repository. Drafts, if implemented by the separate web frontend repository, remain strictly client-side.
- `CHAT_SESSIONS` and `CHAT_MESSAGES` persist role-aware AI assistant conversations (structured search/filter metadata stored in PostgreSQL `JSONB`) strictly isolated per `user_id`.

## Predefined Complaint Categories (Seeded in v2.0)

`COMPLAINT_CATEGORIES` is populated via idempotent Prisma seed script (`prisma/seed.js`) with six fixed categories (no category-management API in v2.0):

1. **Electrical Problems** — Lights, switches, power outlets and electrical installations.
2. **Plumbing & Water** — Leaking pipes, faucets, toilets, drainage and water supply.
3. **Furniture & Fixtures** — Desks, chairs, doors, windows, cabinets and other fixtures.
4. **Building & Structural** — Walls, ceilings, floors, roofs and structural damage.
5. **Cleaning & Sanitation** — Dirty facilities, waste disposal and restroom cleanliness.
6. **IT & Network** — Campus Wi-Fi, network connections, projectors and shared IT equipment.

## Canonical Values

- **`USERS.role`:** `REPORTER`, `ADMIN`, `TECHNICIAN`
- **`COMPLAINTS.status`:** `UNDER_REVIEW`, `ASSIGNED_IN_PROGRESS`, `COMPLETED`, `CLOSED`
- **`COMPLETION_REPORTS.review_status`:** `PENDING` (default), `APPROVED`, `REWORK_REQUESTED`
- **`CHAT_MESSAGES.sender`:** `USER`, `ASSISTANT`

## Key, Uniqueness, CHECK, and Foreign Key Deletion Constraints

- **Uniqueness & Reservation Rules:**
  - `USERS.email` is `UNIQUE` and remains permanently reserved after soft deletion (`deleted_at` set; no email reuse).
  - `AUTH_TOKENS.token_hash` is `UNIQUE`.
  - `COMPLAINT_CATEGORIES.name` is `UNIQUE`.
  - `ASSIGNMENTS.complaint_id` is `UNIQUE`, enforcing at most one current assignment record per complaint (`COMPLAINTS 1 → 0..1 ASSIGNMENTS`).
- **Complaint Creator Mutual Exclusivity Constraint (`COMPLAINTS` — PostgreSQL Native `CHECK`):**
  - `reporter_id` and `created_by_admin_id` remain individually nullable at the column level (`NULL`), but must be mutually exclusive.
  - Exactly one of these two fields must contain a value for every complaint (never both `NULL`, never both populated simultaneously).
  - Enforced directly in **PostgreSQL** via a native `CHECK` constraint inside the Prisma SQL migration:
    ```sql
    CONSTRAINT chk_complaints_creator_xor
    CHECK ((reporter_id IS NOT NULL) <> (created_by_admin_id IS NOT NULL));
    ```
  - This replaces the legacy relational triggers and works cleanly alongside `reporter_id ON DELETE SET NULL` in PostgreSQL.
- **Additional PostgreSQL `CHECK` Constraints:**
  - `USERS.role IN ('REPORTER', 'ADMIN', 'TECHNICIAN')`
  - `COMPLAINTS.status IN ('UNDER_REVIEW', 'ASSIGNED_IN_PROGRESS', 'COMPLETED', 'CLOSED')`
  - `COMPLETION_REPORTS.review_status IN ('PENDING', 'APPROVED', 'REWORK_REQUESTED')`
  - `CHAT_MESSAGES.sender IN ('USER', 'ASSISTANT')`
- **Foreign Key `ON DELETE` Rules:**
  - `COMPLAINT_CATEGORIES.id` → `COMPLAINTS.category_id` (`NOT NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `COMPLAINTS.reporter_id` (`NULL`): `ON DELETE SET NULL`
  - `USERS.id` → `COMPLAINTS.created_by_admin_id` (`NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `ASSIGNMENTS.technician_id` (`NOT NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `ASSIGNMENTS.assigned_by_admin_id` (`NOT NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `COMPLETION_REPORTS.technician_id` (`NOT NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `COMPLETION_REPORTS.reviewed_by_admin_id` (`NULL`): `ON DELETE RESTRICT`
  - `USERS.id` → `COMPLAINT_STATUS_HISTORY.changed_by_user_id` (`NOT NULL`): `ON DELETE RESTRICT`
  - `COMPLAINTS.id` → `ASSIGNMENTS.complaint_id` (`NOT NULL`, `UNIQUE`): `ON DELETE CASCADE`
  - `COMPLAINTS.id` → `COMPLETION_REPORTS.complaint_id` (`NOT NULL`): `ON DELETE CASCADE`
  - `COMPLAINTS.id` → `COMPLAINT_STATUS_HISTORY.complaint_id` (`NOT NULL`): `ON DELETE CASCADE`
  - `COMPLAINTS.id` → `NOTIFICATIONS.complaint_id` (`NULL`): `ON DELETE CASCADE`
  - `USERS.id` → `NOTIFICATIONS.user_id` (`NOT NULL`): `ON DELETE CASCADE`
  - `USERS.id` → `AUTH_TOKENS.user_id` (`NOT NULL`): `ON DELETE CASCADE`
  - `USERS.id` → `CHAT_SESSIONS.user_id` (`NOT NULL`): `ON DELETE CASCADE`
  - `CHAT_SESSIONS.id` → `CHAT_MESSAGES.session_id` (`NOT NULL`): `ON DELETE CASCADE`
- **Recommended Indexes:**
  - All foreign key columns (`user_id`, `reporter_id`, `created_by_admin_id`, `category_id`, `complaint_id`, `technician_id`, `assigned_by_admin_id`, `reviewed_by_admin_id`, `changed_by_user_id`, `session_id`)
  - Filtering & lookup columns: `USERS(role, is_active, deleted_at)`, `AUTH_TOKENS(expires_at, revoked_at)`, `COMPLAINTS(status, category_id, reporter_id, created_at)`, `COMPLETION_REPORTS(review_status)`, `NOTIFICATIONS(user_id, is_read, created_at)`, `CHAT_SESSIONS(user_id, updated_at)`, `CHAT_MESSAGES(session_id, created_at)`
- **Lifecycle Summary:**
  - Users are soft-deleted (`deleted_at`); audit and creator references remain protected by `ON DELETE RESTRICT` (except `COMPLAINTS.reporter_id`, which uses `ON DELETE SET NULL`).
  - Complaints are hard-deleted by Admin after confirmation, cascading dependent records in `ASSIGNMENTS`, `COMPLETION_REPORTS`, `COMPLAINT_STATUS_HISTORY`, and `NOTIFICATIONS`, and deleting linked private files in Supabase Storage.
  - Chat sessions are deleted by their owning user, cascading all child `CHAT_MESSAGES`.
