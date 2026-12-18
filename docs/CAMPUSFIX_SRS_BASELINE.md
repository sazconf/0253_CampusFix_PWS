# CampusFix Web Service v2.0 — Software Requirements Specification (SRS) Baseline

> **Document Status:** Authoritative Web Service v2.0 Baseline (Backend-Only Repository)
>
> **Target Institution:** Universitas Muhammadiyah Yogyakarta (UMY)
>
> **Course Alignment:** Web Service Development (UCP 2 — CPMK 3, CPMK 4, CPMK 5 & Final Project Guidelines)
>
> **Version:** 2.0-baseline
>
> **Date:** 2026-12-18

---

## Document Conventions & Classification Tags

- **`[Approved]`** — Approved requirement for CampusFix Web Service v2.0.
- **`[Implementation Decision]`** — Architecture or tooling decision aligned with UCP 2 & Final Project requirements.
- **`[Proposed Test Target]`** — Quantitative nonfunctional target for v2.0 verification.
- **`[Assumption]`** — Operational assumption documented for transparency.

---

## 1. Project Overview

**CampusFix** is a Campus Facility Complaint and Maintenance Management System for **Universitas Muhammadiyah Yogyakarta (UMY)** `[Approved]`. Originally prototyped as a mobile backend, **v2.0** converts it into a modern, cloud-ready **Web Service REST API (backend-only repository)** serving a **separate Web Frontend repository**, **Postman**, and **Swagger UI (`/api-docs`)**.

Version 2.0 stack `[Implementation Decision]`:
- **Runtime & Framework:** **Node.js + Express.js** using strict layered architecture (`routes → middleware → controllers → services → repositories → config`).
- **Database & ORM:** **Supabase PostgreSQL** accessed via **Prisma ORM** (10 interrelated tables, native PostgreSQL `CHECK` constraints, migrations, and seeders).
- **File Storage:** **Multer** (`memoryStorage`, max 5 MB, MIME + magic-byte validation) uploading to **Supabase Private Storage**, served exclusively through authenticated API endpoints.
- **Security & Gateway:** **`bcrypt`** password hashing, 15-minute **JWT** access tokens + 7-day SHA-256 hashed opaque refresh tokens with atomic rotation, **RBAC**, **`helmet`**, strict CORS, **`express-rate-limit`** (general, auth, and AI buckets), and **Vercel Edge Middleware API Gateway** (`Authorization` validation, edge rate limiting, routing proxy).
- **Role-Aware AI Chatbot:** External **LLM API (Gemini)** providing natural-language search, filtering, and insights strictly scoped by user role (no raw SQL generation).
- **Testing & Deployment:** **Jest** unit tests + **Supertest** integration tests with coverage; **Tailscale** private mesh network connecting the **Vercel** Gateway to a **VPS** running **Nginx** reverse proxy + **PM2** process manager + Express API.

---

## 2. Background and Problem Statement

In a university environment such as UMY, campus facility issues (electrical faults, plumbing leaks, damaged furniture, structural defects, sanitation needs, and shared IT/network failures) occur daily across multiple buildings and rooms `[Assumption]`. Without a centralized web service:

1. Facility issues reported informally lack standardized categorization, location details, and photographic evidence.
2. Administrators lack a unified, auditable queue to track complaint status, assign technicians, verify repairs, and summarize workload.
3. Technicians lack a dedicated task view with rework feedback and structured completion evidence uploads.
4. Reporters, Technicians, and Admins have no natural-language assistant to quickly search, filter, and understand complaint/task statuses within their permission scope.

---

## 3. Objectives

1. Deliver a clean, well-structured **Node.js + Express + PostgreSQL (Prisma)** RESTful API covering all core CampusFix workflows `[Approved]`.
2. Enforce defense-in-depth security: **`bcrypt`**, **JWT + refresh token rotation**, **RBAC**, **rate limiting**, and an **API Gateway / Routing Proxy** `[Approved]`.
3. Provide a **Role-Aware AI Chatbot** (`/api/v1/chat/*`) enabling safe natural-language search, filtering, and status explanations without SQL injection risk or cross-role data leakage `[Approved]`.
4. Document every endpoint interactively with **Swagger / OpenAPI 3.0 (`/api-docs`)** and an exported **Postman Collection** `[Approved]`.
5. Verify correctness, security, and error handling through **Jest** unit tests, **Supertest** integration tests, and coverage reports `[Approved]`.
6. Deploy and verify end-to-end across **Vercel (Gateway)** → **Tailscale (Private Network)** → **VPS (Nginx + PM2 + Express)** → **Supabase (PostgreSQL + Private Storage)** `[Approved]`.

---

## 4. Scope and System Boundaries

### 4.1 In-Scope for v2.0 (Backend-Only Repository)
- Authentication & session lifecycle: Reporter public registration, login (`bcrypt`), 15m JWT access token, 7d SHA-256 hashed refresh token with atomic rotation, single-session logout, bulk revocation on deactivation/soft delete, and multi-session support `[Approved]`.
- Admin user management for `REPORTER` and `TECHNICIAN` accounts (full CRUDS; soft delete with permanently reserved email; no API creation/promotion of `ADMIN`) `[Approved]`.
- Six predefined, seeded complaint categories (`COMPLAINT_CATEGORIES`) via authenticated `GET /api/v1/categories` `[Approved]`.
- Full remote CRUDS on `COMPLAINTS` (Admin creates with optional Reporter, edits, hard-deletes with Storage cleanup, searches/filters with combined `AND` logic; Reporter submits and tracks/filters own complaints) `[Approved]`.
- Technician single-record assignment/reassignment (`ASSIGNMENTS.complaint_id` `UNIQUE`, updated in place) and active task isolation `[Approved]`.
- Completion reports (mandatory photo + remark, multiple preserved reports), Admin review (`APPROVED` → `COMPLETED`, `REWORK_REQUESTED` keeping `ASSIGNED_IN_PROGRESS`, or `CLOSED` with mandatory remark), and immutable `COMPLAINT_STATUS_HISTORY` `[Approved]`.
- Database-backed event-driven notifications (`NOTIFICATIONS`) and role-specific dashboard summaries `[Approved]`.
- **Role-Aware AI Chatbot** (`CHAT_SESSIONS`, `CHAT_MESSAGES`) with structured-intent retrieval, strict session ownership, and dedicated AI rate limiting `[Approved]`.
- **API Gateway** (Vercel Edge Middleware), **Rate Limiting**, **Swagger UI (`/api-docs`)**, **Postman Collection**, **Jest + Supertest**, and **VPS (PM2 + Nginx) + Tailscale** deployment configurations `[Approved]`.

### 4.2 Out-of-Scope for v2.0
See **Section 19 (Explicitly Excluded Features)**. The **Web Frontend UI** resides in a **separate repository** and consumes this backend over HTTPS.

---

## 5. Stakeholders and User Roles

| Role (Canonical Value) | Description | Provisioning Method | Primary Responsibilities |
|---|---|---|---|
| **Reporter** (`REPORTER`) | Students, lecturers, or staff reporting facility issues `[Assumption]` | Public registration (`POST /api/v1/auth/register`) or Admin user management `[Approved]` | Submit complaints, view/filter own complaints, inspect technician/completion reports/history, view dashboard, manage notifications, query AI assistant about own complaints `[Approved]` |
| **Administrator** (`ADMIN`) | Facility management staff overseeing triage, users, assignments, and closure `[Assumption]` | **Provisioned exclusively outside the API** via Prisma CLI seeder (`prisma/seed-admin.js`) `[Approved]` | Full CRUDS on `REPORTER`/`TECHNICIAN` accounts and `COMPLAINTS`, assign/reassign Technicians, review completion reports, request rework, close/complete complaints, view Admin dashboard, manage notifications, query AI assistant across system data `[Approved]` |
| **Technician** (`TECHNICIAN`) | Maintenance staff performing physical repairs `[Assumption]` | Created/managed by Admin via user management `[Approved]` | View/search assigned active tasks, view task details & rework remarks, submit completion reports (mandatory photo + remark), view dashboard, manage notifications, query AI assistant about assigned tasks `[Approved]` |

**Strict Role Isolation Rules `[Approved]`:**
- There is **no** public Admin registration endpoint.
- Normal API user-management operations cannot create another `ADMIN`, promote a `REPORTER`/`TECHNICIAN` to `ADMIN`, or modify/delete an existing `ADMIN` account.

---

## 6. Functional Requirements

### 6.1 Authentication & Session Management

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-001** | Public (`REPORTER` candidate) | **Public Reporter Registration:** `POST /api/v1/auth/register` validates name, unique email, password + confirmation, hashes password with **`bcrypt`**, enforces `role = REPORTER`, rejects duplicate/reserved emails (`409`), and rejects non-`REPORTER` role attempts (`403`). | `[Approved]` |
| **FR-002** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **User Login:** `POST /api/v1/auth/login` verifies credentials via `bcrypt.compare()`, checks `is_active = true` and `deleted_at IS NULL`, hides email existence on `401`, rejects inactive/deleted users (`403`), and issues a 15m JWT + 7d opaque refresh token (SHA-256 hash stored in `AUTH_TOKENS`). | `[Approved]` |
| **FR-003** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Multiple Active Sessions:** Users may hold multiple concurrent active refresh-token sessions. | `[Approved]` |
| **FR-004** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Token Refresh & Atomic Rotation:** `POST /api/v1/auth/refresh` validates the SHA-256 hash inside a Prisma transaction (unrevoked, unexpired, active non-deleted user), revokes the old token, and returns a new JWT + rotated refresh token. | `[Approved]` |
| **FR-005** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Logout:** `POST /api/v1/auth/logout` revokes the current session's refresh token in `AUTH_TOKENS` while leaving other sessions active. Protected endpoints always verify active/non-deleted DB status. | `[Approved]` |
| **FR-006** | `ADMIN` (target `REPORTER`/`TECHNICIAN`) | **Session Revocation on Deactivation/Soft Delete:** Disabling or soft-deleting a user atomically revokes all active refresh tokens in `AUTH_TOKENS`. | `[Approved]` |
| **FR-007** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **JWT & RBAC Protection:** Protected endpoints require a valid Bearer JWT, active non-deleted user status, canonical role match, and resource ownership/assignment scope. | `[Approved]` |

### 6.2 User Management (Admin)

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-008** | `ADMIN` | **List, Search, Filter & View Users:** `GET /api/v1/users` supports keyword search (`name`/`email`), role filter (`REPORTER`\|`TECHNICIAN`), and pagination; `GET /api/v1/users/{id}` returns sanitized DTOs (`403` for `ADMIN` targets, `404` if missing/soft-deleted). | `[Approved]` |
| **FR-009** | `ADMIN` | **Create Reporter/Technician Accounts:** `POST /api/v1/users` creates `REPORTER` or `TECHNICIAN` accounts with `bcrypt` hashing; rejects `ADMIN` (`403`) and duplicate/reserved emails (`409`). | `[Approved]` |
| **FR-010** | `ADMIN` | **Edit User & Switch Role:** `PATCH /api/v1/users/{id}` updates name/email and switches role strictly between `REPORTER` and `TECHNICIAN`; rejects `ADMIN` targets/promotions (`403`). | `[Approved]` |
| **FR-011** | `ADMIN` | **Disable / Reactivate User:** `PATCH /api/v1/users/{id}/status` toggles `is_active`; disabling atomically revokes all user refresh tokens. | `[Approved]` |
| **FR-012** | `ADMIN` | **Soft Delete User:** `DELETE /api/v1/users/{id}` sets `deleted_at` and `is_active = false` and revokes all active refresh tokens inside a transaction; `USERS.email` remains permanently reserved. | `[Approved]` |

### 6.3 Predefined Complaint Categories

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-013** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Retrieve Predefined Categories:** Authenticated `GET /api/v1/categories` returns the 6 seeded categories (`id`, `name`, `description`) ordered by `id ASC`. | `[Approved]` |
| **FR-014** | System / Database | **Fixed Categories & Delete Protection:** No category-management API in v2.0; `COMPLAINTS.category_id` enforces `ON DELETE RESTRICT`. | `[Approved]` |

### 6.4 Role-Aware AI Chatbot

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-015** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Natural-Language Search, Filtering & Explanation:** `POST /api/v1/chat/messages` accepts a validated natural-language prompt (1–1000 chars) and optional `session_id`. The external LLM extracts **structured filter intent only** (`intent`, `keyword`, `status`, `category`) — **never raw SQL**. The backend retrieves matching records strictly through RBAC-scoped domain services (`REPORTER`: own complaints; `TECHNICIAN`: currently assigned active tasks; `ADMIN`: all complaints, pending completion reports, system counts, and eligible users) and passes only authorized rows back to the LLM to synthesize a grounded answer returning `{ session_id, reply, filters_applied, matched_items }`. | `[Approved]` |
| **FR-016** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Persistent Chat Sessions with Ownership Isolation:** `GET /api/v1/chat/sessions`, `GET /api/v1/chat/sessions/{id}`, and `DELETE /api/v1/chat/sessions/{id}` manage conversations persisted in `CHAT_SESSIONS` and `CHAT_MESSAGES`. Every query filters by `user_id = authUser.id`, returning `404` for missing or non-owned sessions. Deleting a session cascades its messages. | `[Approved]` |
| **FR-017** | System / Security | **AI Rate Limiting & Fault Tolerance:** `/api/v1/chat/*` enforces a dedicated stricter rate limiter (returning HTTP `429` when exceeded) to protect external LLM quota. External LLM timeouts or errors return clean HTTP `502`/`503` responses without crashing the API or exposing API keys. | `[Approved]` |

### 6.5 Complaint Submission & Management

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-018** | `REPORTER` | **Submit Complaint:** `POST /api/v1/complaints` accepts mandatory `category_id`, `title`, `description`, `location`, and optional photo (`multipart/form-data`, JPEG/PNG/WebP, ≤ 5 MB). Sets `reporter_id = authUser.id`, `created_by_admin_id = NULL`, status `UNDER_REVIEW`, writes initial `COMPLAINT_STATUS_HISTORY`, and notifies active Admins. | `[Approved]` |
| **FR-019** | `REPORTER` | **View & Filter Own Complaints:** `GET /api/v1/complaints` returns only complaints owned by the Reporter, filterable by keyword, status, and category using combined `AND` logic (paginated). `GET /api/v1/complaints/{id}` enforces ownership. | `[Approved]` |
| **FR-020** | `ADMIN` | **Admin Complaint CRUDS:** Full remote CRUDS on `COMPLAINTS`: **Create** without a Reporter (`reporter_id = NULL`, `created_by_admin_id = adminId`), **Read** all complaints, **Update** permitted fields (including `category_id`; ordinary edits create no status history row), **Delete** (hard delete cascading DB records and deleting linked Supabase Storage objects), and **Search/Filter** (`keyword`, `status`, `category_id` with `AND` logic). | `[Approved]` |

### 6.6 Technician Assignment & Reassignment

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-021** | `ADMIN` | **Assign & Reassign Technician:** `POST /api/v1/complaints/{id}/assign` assigns/reassigns an active, non-deleted `TECHNICIAN` inside a Prisma transaction. `ASSIGNMENTS.complaint_id` is `UNIQUE`: reassignment updates the single row in place, transitions `UNDER_REVIEW` → `ASSIGNED_IN_PROGRESS` (logging status history and notifying Reporter if non-null), notifies the new Technician, and notifies the previous Technician on reassignment. Rejects terminal complaints (`409`). | `[Approved]` |
| **FR-022** | `TECHNICIAN` | **View & Search Assigned Tasks:** `GET /api/v1/technician/tasks` returns paginated active `ASSIGNED_IN_PROGRESS` complaints currently assigned to the Technician, supporting optional keyword search. | `[Approved]` |

### 6.7 Completion Reports, Rework & Status Lifecycle

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-023** | `TECHNICIAN` | **Submit Completion Report:** `POST /api/v1/complaints/{id}/completion-report` (assigned Technician, `ASSIGNED_IN_PROGRESS`) requires mandatory photo (JPEG/PNG/WebP, ≤ 5 MB) + mandatory remark. Stores report as `PENDING`, preserves prior reports, notifies active Admins, cleans up Storage object on DB failure, and leaves complaint status unchanged. | `[Approved]` |
| **FR-024** | `ADMIN`, `REPORTER`, `TECHNICIAN` | **View Reports & Stream Private Photos:** `GET /api/v1/complaints/{id}/completion-reports`, `GET /api/v1/complaints/{id}/photo`, and `GET /api/v1/completion-reports/{id}/photo` enforce role/ownership/assignment checks and stream private files with `X-Content-Type-Options: nosniff`. | `[Approved]` |
| **FR-025** | `ADMIN` | **Mark Completed:** `PATCH /api/v1/complaints/{id}/status` with `COMPLETED` approves the pending report (`APPROVED`, `reviewed_by_admin_id`, `reviewed_at`), transitions to terminal `COMPLETED`, records status history, and notifies Reporter (if non-null). | `[Approved]` |
| **FR-026** | `ADMIN` | **Request Rework:** `POST /api/v1/complaints/{id}/rework` requires non-empty `remark`, marks latest `PENDING` report `REWORK_REQUESTED`, keeps complaint `ASSIGNED_IN_PROGRESS` (no status history row), and notifies the currently assigned Technician. | `[Approved]` |
| **FR-027** | `ADMIN` | **Close Complaint:** `PATCH /api/v1/complaints/{id}/status` with `CLOSED` requires non-empty `remark`, transitions from `UNDER_REVIEW` or `ASSIGNED_IN_PROGRESS` to terminal `CLOSED`, records status history, and notifies Reporter (if non-null). | `[Approved]` |
| **FR-028** | `ADMIN` / Authorized Roles | **Immutable History & Terminal Guard:** Rejects transitions out of `COMPLETED` or `CLOSED` (`409`); `GET /api/v1/complaints/{id}/history` returns chronological immutable history. | `[Approved]` |

### 6.8 Notifications & Dashboards

| ID | Role(s) | Requirement & Expected System Behavior | Status |
|---|---|---|---|
| **FR-029** | System Triggers | **Event-Driven Notifications:** Creates per-recipient rows for: new complaint → active Admins; assignment/reassignment → new Technician (+ previous Technician on reassignment); completion report → active Admins; rework → assigned Technician; status change → Reporter (if `reporter_id` non-null). | `[Approved]` |
| **FR-030** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Retrieve & Mark Read:** `GET /api/v1/notifications` returns paginated owned notifications + `unread_count`; `PATCH /api/v1/notifications/{id}/read` idempotently marks read (`404` for missing/non-owned). | `[Approved]` |
| **FR-031** | `REPORTER`, `ADMIN`, `TECHNICIAN` | **Role-Specific Dashboards:** `GET /api/v1/dashboard` returns DB-aggregated counts and up to 5 recent items scoped strictly to the caller's canonical role. | `[Approved]` |

---

## 7. Complaint Lifecycle

- **Canonical Statuses:** `UNDER_REVIEW`, `ASSIGNED_IN_PROGRESS`, `COMPLETED` *(terminal)*, `CLOSED` *(terminal)*.
- **Allowed Transitions:** `NULL → UNDER_REVIEW`, `UNDER_REVIEW → ASSIGNED_IN_PROGRESS`, `UNDER_REVIEW → CLOSED` *(remark required)*, `ASSIGNED_IN_PROGRESS → COMPLETED`, `ASSIGNED_IN_PROGRESS → CLOSED` *(remark required)*.
- **Rework Loop:** Keeps status `ASSIGNED_IN_PROGRESS` (no status history row). Reopening terminal states is forbidden (`HTTP 409`).

---

## 8. Predefined Complaint Categories

Six fixed categories seeded via `prisma/seed.js` (`ON DELETE RESTRICT` from `COMPLAINTS`):
1. `Electrical Problems` — Lights, switches, power outlets and electrical installations.
2. `Plumbing & Water` — Leaking pipes, faucets, toilets, drainage and water supply.
3. `Furniture & Fixtures` — Desks, chairs, doors, windows, cabinets and other fixtures.
4. `Building & Structural` — Walls, ceilings, floors, roofs and structural damage.
5. `Cleaning & Sanitation` — Dirty facilities, waste disposal and restroom cleanliness.
6. `IT & Network` — Campus Wi-Fi, network connections, projectors and shared IT equipment.

---

## 9. Database Requirements (PostgreSQL + Prisma ORM on Supabase)

All **10 tables** reside in **Supabase PostgreSQL**, managed through **Prisma ORM** schema and migrations (`prisma/schema.prisma`, `prisma/migrations/`). See [docs/erd.md](erd.md) for the complete Mermaid ERD and `ON DELETE` matrix.

1. **`users`** — `id`, `name VARCHAR(150)`, `email VARCHAR(191) UNIQUE`, `password_hash VARCHAR(255)` (`bcrypt`), `role VARCHAR(20)`, `is_active BOOLEAN`, `deleted_at TIMESTAMP NULL`, `created_at`, `updated_at`.
2. **`auth_tokens`** — `id`, `user_id` (`CASCADE`), `token_hash VARCHAR(255) UNIQUE` (`SHA-256`), `expires_at`, `revoked_at NULL`, `created_at`.
3. **`complaint_categories`** — `id`, `name VARCHAR(100) UNIQUE`, `description VARCHAR(255)`, `created_at`.
4. **`complaints`** — `id`, `reporter_id NULL` (`SET NULL`), `created_by_admin_id NULL` (`RESTRICT`), `category_id` (`RESTRICT`), `title VARCHAR(200)`, `description TEXT`, `location VARCHAR(200)`, `photo_path VARCHAR(255) NULL`, `status VARCHAR(30)`, `admin_closure_remark TEXT NULL`, `created_at`, `updated_at`.
   - **Native PostgreSQL Creator XOR Constraint:** `CONSTRAINT chk_complaints_creator_xor CHECK ((reporter_id IS NOT NULL) <> (created_by_admin_id IS NOT NULL))`.
5. **`assignments`** — `id`, `complaint_id UNIQUE` (`CASCADE`), `technician_id` (`RESTRICT`), `assigned_by_admin_id` (`RESTRICT`), `assigned_at`.
6. **`completion_reports`** — `id`, `complaint_id` (`CASCADE`), `technician_id` (`RESTRICT`), `photo_path VARCHAR(255)`, `remark TEXT`, `submitted_at`, `review_status VARCHAR(20) DEFAULT 'PENDING'`, `review_remark TEXT NULL`, `reviewed_by_admin_id NULL` (`RESTRICT`), `reviewed_at NULL`.
7. **`notifications`** — `id`, `user_id` (`CASCADE`), `complaint_id NULL` (`CASCADE`), `title VARCHAR(150)`, `message TEXT`, `is_read BOOLEAN DEFAULT false`, `read_at NULL`, `created_at`.
8. **`complaint_status_history`** — `id`, `complaint_id` (`CASCADE`), `changed_by_user_id` (`RESTRICT`), `old_status VARCHAR(30) NULL`, `new_status VARCHAR(30)`, `remark TEXT NULL`, `created_at`.
9. **`chat_sessions`** — `id`, `user_id` (`CASCADE`), `title VARCHAR(200)`, `created_at`, `updated_at`.
10. **`chat_messages`** — `id`, `session_id` (`CASCADE`), `sender VARCHAR(20)` (`USER` \| `ASSISTANT`), `content TEXT`, `metadata JSONB NULL`, `created_at`.

---

## 10. Authentication, Authorization & Security Controls (CPMK 4)

- **Password Hashing:** `bcrypt` with configurable work factor (`BCRYPT_ROUNDS`, default `10`).
- **Tokens:** 15-minute signed JWT (`jsonwebtoken`) + 7-day cryptographically random opaque refresh token (stored strictly as `SHA-256` hash in `auth_tokens`), rotated atomically on `/auth/refresh`.
- **RBAC Middleware:** Every protected route verifies Bearer JWT, checks `is_active = true AND deleted_at IS NULL` in PostgreSQL, and enforces canonical role + ownership/assignment rules.
- **Hardening Middleware:** `helmet` security headers, strict origin CORS allowlist (env-configured), sanitized global error handler (no stack traces or secrets in production).
- **Rate Limiting (`express-rate-limit`):**
  - General API limiter (`/api/v1/*`)
  - Stricter Auth limiter (`/api/v1/auth/login`, `/api/v1/auth/register`)
  - Stricter AI limiter (`/api/v1/chat/*`) protecting external LLM quota
- **API Gateway / Routing Proxy (Vercel Edge Middleware):**
  - Validates presence/format of `Authorization: Bearer <token>` on protected routes (`HTTP 401`)
  - Enforces edge rate limiting (`HTTP 429`)
  - Proxies requests with forwarding headers (`X-Gateway-Proxy`, `X-Request-Id`, `X-Forwarded-For`) to the VPS over **Tailscale**.

---

## 11. Notification Requirements

Same event-driven model as v1.0 (`FR-029`–`FR-030`): per-recipient rows in `notifications`, nullable `read_at`, fetched on demand via `GET /api/v1/notifications`, idempotent `PATCH /api/v1/notifications/{id}/read`. No push notifications or background polling in v2.0.

---

## 12. Completion Reports and Rework

Same verified workflow (`FR-023`–`FR-028`): mandatory photo (JPEG/PNG/WebP, ≤ 5 MB) + remark, multiple preserved reports, Admin approve (`COMPLETED`), request rework (`REWORK_REQUESTED` with mandatory remark, keeping `ASSIGNED_IN_PROGRESS`), or close (`CLOSED` with mandatory remark).

---

## 13. AI Chatbot Safety, Gateway & Rate Limiting Design

1. **Zero SQL Injection via AI:** The LLM never receives DB credentials and never emits SQL. It only extracts structured JSON intent/filter parameters validated against an allowlist (Zod) before calling existing RBAC-scoped services.
2. **Strict Role Scoping:** `ChatService` injects `authUser.id` and `authUser.role` from the verified DB-backed JWT session — prompts cannot override user ID or role (prompt-injection resistant).
3. **Fault Tolerance:** Mockable AI client interface (`src/config/ai.js`) enabling deterministic Jest/Supertest testing and graceful `502`/`503` responses when the external LLM times out or fails.
4. **Defense-in-Depth Rate Limiting:** Applied at both the Vercel Edge Middleware Gateway and inside Express (`auth`, `chat`, and general buckets).

---

## 14. REST API & Documentation Requirements

- **Base Path:** `/api/v1` with standardized JSON envelope `{ success, message, data, errors, meta: { timestamp, ... } }`.
- **Interactive Documentation (Slide 16):** **Swagger / OpenAPI 3.0 UI** mounted at **`/api-docs`** covering all endpoints, request/response schemas, error examples, and **Bearer Token** authorization.
- **Postman Collection (UCP 2 Evidence):** Exported at `docs/CampusFix_PWS.postman_collection.json` with environment variables and auto-saved token scripts.
- **Endpoint Groups:**
  - `GET /api/v1/health`
  - **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`
  - **Categories:** `GET /categories`
  - **Users (`ADMIN`):** `GET /users`, `POST /users`, `GET /users/{id}`, `PATCH /users/{id}`, `PATCH /users/{id}/status`, `DELETE /users/{id}`
  - **Complaints:** `GET /complaints`, `POST /complaints`, `GET /complaints/{id}`, `PATCH /complaints/{id}`, `DELETE /complaints/{id}`
  - **Assignments & Tasks:** `POST /complaints/{id}/assign`, `GET /technician/tasks`
  - **Completion & Lifecycle:** `POST /complaints/{id}/completion-report`, `GET /complaints/{id}/completion-reports`, `PATCH /complaints/{id}/status`, `POST /complaints/{id}/rework`, `GET /complaints/{id}/history`
  - **Authenticated Private Media:** `GET /complaints/{id}/photo`, `GET /completion-reports/{id}/photo`
  - **Notifications & Dashboard:** `GET /notifications`, `PATCH /notifications/{id}/read`, `GET /dashboard`
  - **AI Chatbot:** `POST /chat/messages`, `GET /chat/sessions`, `GET /chat/sessions/{id}`, `DELETE /chat/sessions/{id}`

---

## 15. File Storage and Security

1. **Multer + Supabase Private Storage:** Uses `multer.memoryStorage()` enforcing 5 MB limit (`5242880` bytes), MIME allowlist (`image/jpeg`, `image/png`, `image/webp`), and magic-byte image verification before uploading with randomized UUID object keys to a **private** Supabase Storage bucket.
2. **Authenticated Streaming & Cleanup:** Served solely via authenticated API endpoints after ownership/role checks (`X-Content-Type-Options: nosniff`). Failed DB inserts and Admin hard-deletes remove corresponding Storage objects.

---

## 16. Nonfunctional Requirements & Testing (CPMK 5)

| ID | Category | Requirement | Status |
|---|---|---|---|
| **NFR-001** | Performance | Normal non-AI endpoints respond within **2 seconds** under academic-project load. | `[Proposed Test Target]` |
| **NFR-002** | Security | Passwords hashed with `bcrypt`; secrets stored exclusively in `.env`/platform secrets (never committed). | `[Approved]` |
| **NFR-003** | Security | Strict layered auth, RBAC, `helmet`, CORS allowlist, rate limiting, and Gateway validation. | `[Approved]` |
| **NFR-004** | Data Integrity | Parameterized Prisma queries, PostgreSQL FKs, native `CHECK` XOR constraint, and DB transactions. | `[Approved]` |
| **NFR-005** | Reliability | Global Express error handler returning sanitized envelopes; graceful `502`/`503` on external AI outages. | `[Approved]` |
| **NFR-006** | Testability | Automated **Jest** unit tests (services, validators, JWT/bcrypt, AI intent guard) and **Supertest** integration tests (all endpoints, auth/RBAC, errors, rate limits, mocked AI), with `jest --coverage`. | `[Approved]` |
| **NFR-007** | Observability | Structured request/error logging with request IDs propagated from the Gateway. | `[Approved]` |
| **NFR-008** | Usability & Localization | All API messages, Swagger descriptions, and docs written in **English**. | `[Approved]` |

---

## 17. Architecture and Deployment (CPMK 5 & Slide 16)

```text
Web Frontend (Separate Repo) / Postman / Swagger UI
                    │  HTTPS
                    ▼
Vercel Edge Middleware (API Gateway: Auth header check, Edge rate limiting, Proxy)
                    │  Tailscale Private Mesh (WireGuard)
                    ▼
VPS (Nginx Reverse Proxy → PM2 Process Manager → Node.js + Express API)
                    │
        ┌───────────┴──────────────┐
        ▼                          ▼
Supabase PostgreSQL        Supabase Private Storage
(10 Tables + CHECK XOR)    (Complaint & Completion Photos)
        │
        ▼ (from Express Service Layer)
External LLM API (Gemini)
```

- **Backend-Only Repository:** Contains Express API, Prisma schema/migrations/seeds, Swagger UI, Postman collection, Jest/Supertest suite, Vercel Edge Middleware Gateway (`middleware.js`, `vercel.json`), and VPS configs (`deploy/ecosystem.config.cjs`, `deploy/nginx.conf`).

---

## 18. Course Rubric Compliance Mapping (UCP 2 & Final Project Slides)

| Criterion | Weight | How CampusFix Web Service v2.0 Satisfies It |
|---|---|---|
| **CPMK 3 — API Functionality** | 15% | Complete REST API (`/api/v1/*`) across auth, users, categories, complaints, assignments, completion/rework, history, notifications, dashboard, media streaming, and AI chatbot. |
| **CPMK 3 — PostgreSQL / Prisma** | 10% | Supabase PostgreSQL + Prisma ORM with 10 interrelated tables, migrations, native `CHECK` XOR constraint, transactions, and seeders. |
| **CPMK 3 — Layered Architecture** | 10% | Clear separation: `routes → middleware → controllers → services → repositories → config` + `validators` + `utils`. |
| **CPMK 3 — Validation, Errors & Docs** | 5% | Zod validation, global error handler, JSON envelope, live **Swagger UI (`/api-docs`)**, **Postman Collection**, and updated `README.md`. |
| **CPMK 4 — Auth & Password Security** | 10% | Register/login, `bcrypt`, 15m JWT signing/verification, expiry, and protected routes. |
| **CPMK 4 — RBAC & Token Lifecycle** | 10% | Canonical RBAC (`REPORTER`, `ADMIN`, `TECHNICIAN`), ownership checks, 7d SHA-256 refresh tokens with rotation, logout & deactivation revocation. |
| **CPMK 4 — Gateway, Rate Limiting & Proxy** | 10% | Vercel Edge Middleware Gateway validating `Authorization`, enforcing rate limits (plus `express-rate-limit` for general/auth/AI), and proxying to VPS. |
| **CPMK 5 — Unit & Integration Tests** | 10% | Jest unit tests + Supertest integration tests (happy paths, auth/RBAC, errors, rate limits, mocked AI) with coverage report. |
| **CPMK 5 — Private Network & Server Config** | 8% | Tailscale mesh, VPS environment variables, PM2 process manager (`ecosystem.config.cjs`), and Nginx reverse proxy (`nginx.conf`). |
| **CPMK 5 — End-to-End Deployment** | 8% | Verified flow: `Client → Vercel Gateway → Tailscale → VPS (Nginx/PM2/Express) → Supabase`. |
| **CPMK 5 — Demo & Troubleshooting** | 4% | Defense guide, reproducible tests, clean Git history (**25+ incremental commits**), and weekly README progress log. |
| **Teacher-Clarified CRUDS Scope** | Slide 14 | Minimum 1 full CRUDS entity satisfied (CampusFix provides full CRUDS on **both** `COMPLAINTS` and `USERS`). |
| **Separate Repo Scope** | Project Rule | Backend-only repository (`Last4StudentID_ProjectName_PWS`); Web Frontend maintained separately. |

---

## 19. Explicitly Excluded Features

- Web Frontend UI source code (maintained in a separate repository).
- Android client, Jetpack Compose, SQLite offline drafts, Room, or Android Keystore storage.
- Legacy PHP, Composer, Apache/XAMPP, MySQL/MariaDB PDO code.
- Public Admin registration or API creation/promotion of `ADMIN` accounts.
- Category management (create/edit/delete) endpoints.
- Push notifications (FCM) or background polling.
- Reopening `COMPLETED` or `CLOSED` complaints.
- Raw SQL generation or direct database access by the AI Chatbot.

---

## 20. Document Revision History

| Version | Date | Summary of Changes |
|---|---|---|
| 0.1–1.1-baseline | 2026-12-01 – 2026-12-04 | Legacy CampusFix v1.0 (Android + PHP/MySQL/XAMPP) baseline, diagrams, and `OI-01`–`OI-08` resolutions. |
| **2.0-baseline** | **2026-12-18** | **Converted to Web Service Backend-Only v2.0:** Node.js + Express + Supabase PostgreSQL + Prisma ORM (10 tables incl. `chat_sessions` & `chat_messages`), native PostgreSQL `CHECK` XOR, Multer + Supabase Private Storage, `bcrypt`, `express-rate-limit`, Vercel Edge Middleware Gateway, Tailscale + VPS (Nginx + PM2), Role-Aware AI Chatbot (Gemini, structured intent only), Swagger `/api-docs`, Postman Collection, and Jest + Supertest. Removed Android-only local drafts and wireframes. |
