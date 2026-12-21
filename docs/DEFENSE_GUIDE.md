# CampusFix Web Service v2.0 — Technical Defense & Interview Guide

Use this cheat sheet to explain *why* each architecture, security, testing, and deployment decision fits the system during the UCP 2 demonstration and technical interview.

---

## 1. Why Layered Architecture? (CPMK 3 — 10%)
- **Flow:** `Routes → Middleware → Controllers → Services → Repositories (Prisma) → PostgreSQL`
- **Controllers** only parse HTTP inputs and format JSON envelopes (`sendSuccess`/`sendCreated`).
- **Services** own business rules (state machine transitions, creator XOR logic, RBAC scoping, AI orchestration, notification triggers).
- **Repositories** isolate all Prisma queries so switching databases or mocking persistence in Jest unit tests requires zero changes to HTTP/business layers.

## 2. Why PostgreSQL + Prisma ORM? (CPMK 3 — 10%)
- Strong relational integrity for **10 interconnected tables** with explicit `ON DELETE RESTRICT / SET NULL / CASCADE` policies.
- Replaced legacy MySQL/MariaDB triggers with a **native PostgreSQL `CHECK` constraint**:
  `CHECK ((reporter_id IS NOT NULL) <> (created_by_admin_id IS NOT NULL))` — simpler, faster, and guarantees every complaint belongs to *either* a Reporter *or* an Admin, never both or neither.
- Parameterized queries via Prisma prevent SQL injection automatically.
- `JSONB` on `chat_messages.metadata` cleanly stores applied AI search filters & matched record IDs.

## 3. Security Design Choices (CPMK 4 — 30%)
- **`bcrypt`:** Industry-standard adaptive slow hash protecting stored passwords even if the DB leaks.
- **Short-lived JWT (15m) + Hashed Refresh Token (7d):** Minimizes damage if an access token leaks; refresh tokens are opaque random bytes stored strictly as **SHA-256 hashes**, rotated atomically on `/auth/refresh`, revocable individually on logout, and bulk-revoked on user disable/soft-delete.
- **DB-backed Auth Middleware:** Every protected call checks `is_active === true && deleted_at === null` so deactivated accounts are blocked immediately even before JWT expiry.
- **Defense-in-Depth Rate Limiting:** Applied at both the Vercel Edge Middleware Gateway (`middleware.js`) and Express (`general`, stricter `auth`, stricter `ai` buckets) to block brute-force logins and protect external LLM quota.
- **Private Media Security:** Multer `memoryStorage` (≤ 5 MB) + MIME + **actual magic-byte checks** prevent spoofed executable uploads. Files live in a **private** Supabase bucket and stream only via authenticated API endpoints with `X-Content-Type-Options: nosniff`.

## 4. How the Role-Aware AI Chatbot Stays Safe
- **No Raw SQL Generation:** The LLM never sees DB credentials and never emits SQL. It extracts strictly validated JSON filter intent (`keyword`, `status`, `category_id`, `intent`) verified against allowlists.
- **Zero Cross-Role Leakage:** `ChatService` injects `req.user.id` and `req.user.role` from the verified JWT session and delegates queries to existing RBAC-scoped services (`complaintService`, `assignmentService`, `dashboardService`, `userService`).
- **Fault Tolerance:** Mockable AI wrapper (`src/config/ai.js`) with `AbortController` timeout returns clean `502`/`503` errors without crashing the server.

## 5. Testing Strategy (CPMK 5 — 10%)
- **Jest Unit Tests (`tests/unit/`):** Verify crypto (`bcrypt`, JWT, SHA-256), magic-byte image validation, and `ChatService` role scoping + AI failure handling in isolation.
- **Supertest Integration Tests (`tests/integration/`):** Exercise the real Express middleware chain (`helmet`, CORS, rate limiter, auth JWT, RBAC, Zod validation, Multer, global error handler) across every workflow, confirming status codes (`200`, `201`, `401`, `403`, `404`, `409`, `422`, `429`, `502`/`503`).

## 6. Deployment Rationale (CPMK 5 — 16%)
- **Vercel Edge Middleware (`middleware.js`)** acts as the public API Gateway (auth header check, edge rate limit, request IDs, proxy forwarding).
- **Tailscale** provides an encrypted private WireGuard mesh so the VPS backend never needs to expose raw Express port `3000` to the public internet.
- **Nginx + PM2** on the VPS handle reverse proxying, upload limits (`6M`), security headers, process supervision, and auto-restart.
- **Supabase** provides managed PostgreSQL and persistent private file storage (since serverless filesystems are ephemeral).
