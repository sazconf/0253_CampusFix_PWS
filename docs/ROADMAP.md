# CampusFix Web Service v2.0 — Development Roadmap & Commit Log

## Development Strategy

- **Repository Scope:** Backend-only Web Service repository (target name: `0253_CampusFix_PWS`; Web Frontend maintained in a separate repository).
- **Stack:** Node.js + Express.js + Supabase PostgreSQL + Prisma ORM + Multer / Supabase Private Storage + `bcrypt` + JWT / Refresh Tokens + Rate Limiting + Vercel Edge Middleware Gateway + Tailscale / VPS (Nginx + PM2) + External LLM API (Gemini) + Swagger/OpenAPI + Postman + Jest/Supertest.
- **Commit Discipline:** Target **25+ genuine, incremental commits** (recommended 35–45 across the 13 milestones) using Conventional Commits (`chore:`, `docs:`, `feat:`, `fix:`, `refactor:`, `test:`). **Never push everything at once.**
- **Weekly Progress Tracking:** Update the Weekly Progress section in `README.md` as milestones are completed.

---

## Milestone Checklist

### Milestone 1: Documentation Alignment, Legacy Cleanup & Git Initialization
- [x] Delete obsolete Android-only diagrams (`docs/wireframes/`, `docs/sequence/6_CampusFix_Local_Draft_Sequence.puml`)
- [x] Update ERD (`10` PostgreSQL tables + native `CHECK` XOR), Architecture, Class, Use Case, and Sequence diagrams (`1_`–`13_`)
- [x] Update `docs/CAMPUSFIX_SRS_BASELINE.md` to Web Service Backend-Only v2.0
- [x] Reset `docs/ROADMAP.md` for Node.js/Express/Prisma + UCP 2 & Final Project requirements
- [ ] Remove legacy PHP/Composer/Apache/MySQL/XAMPP files and update `.gitignore`, `.env.example`, and `README.md`
- [ ] Initialize Git repository (`git init`) and make first clean incremental commits

### Milestone 2: Node.js + Express Layered Foundation & Configuration
- [ ] Initialize `package.json`, dependencies (`express`, `dotenv`, `helmet`, `cors`, `express-rate-limit`, `zod`, `bcryptjs`, `jsonwebtoken`, `multer`), and dev dependencies (`jest`, `supertest`, `nodemon`)
- [ ] Create layered directory structure (`src/config/`, `routes/`, `middleware/`, `controllers/`, `services/`, `repositories/`, `validators/`, `utils/`)
- [ ] Implement env/config loader (`src/config/env.js`), standardized JSON response helper, custom `AppError`, global error handler, and structured logger
- [ ] Implement `src/app.js` (exported for Supertest), `src/server.js`, and `GET /api/v1/health`

### Milestone 3: Supabase PostgreSQL + Prisma Schema, Migrations & Seeders
- [ ] Initialize Prisma (`prisma/schema.prisma`) configured for Supabase PostgreSQL
- [ ] Define all 10 interrelated tables (`users`, `auth_tokens`, `complaint_categories`, `complaints`, `assignments`, `completion_reports`, `notifications`, `complaint_status_history`, `chat_sessions`, `chat_messages`) with `ON DELETE` rules and indexes
- [ ] Add native PostgreSQL `CHECK` constraints (including `chk_complaints_creator_xor`) in Prisma SQL migration
- [ ] Run migrations against Supabase PostgreSQL and implement Prisma client singleton (`src/config/database.js`)
- [ ] Add idempotent category seeder (`prisma/seed.js` — 6 fixed categories) and out-of-band CLI Admin seeder (`prisma/seed-admin.js`)

### Milestone 4: Authentication (`bcrypt`), JWT Lifecycle, RBAC & Rate Limiting
- [ ] Implement `password.js` (`bcrypt` hash/compare) and `jwt.js` (15m access token sign/verify + SHA-256 refresh token helper)
- [ ] Implement `auth.repository.js`, `auth.service.js`, `auth.controller.js`, `auth.validator.js`, and `auth.routes.js` (`/register`, `/login`, `/refresh`, `/logout`)
- [ ] Implement `auth.middleware.js` (Bearer JWT + DB `is_active` & `deleted_at` check) and `rbac.middleware.js`
- [ ] Implement `rateLimit.middleware.js` (`express-rate-limit` for general, auth, and AI routes) + `helmet` & strict CORS

### Milestone 5: Admin User Management (CRUDS)
- [ ] Implement `user.repository.js`, `user.service.js`, `user.controller.js`, `user.validator.js`, and `user.routes.js` (`/api/v1/users`)
- [ ] Support paginated search, role filtering (`REPORTER` | `TECHNICIAN`), creation, edit + role switch, disable/reactivate (with bulk token revocation), and soft delete (preserving unique email)
- [ ] Block any API creation, promotion, editing, or deletion of `ADMIN` accounts

### Milestone 6: Categories, Multer + Supabase Storage & Complaint CRUDS
- [ ] Implement `GET /api/v1/categories` (authenticated, all roles)
- [ ] Configure Supabase Private Storage (`src/config/storage.js`) and Multer upload middleware (`memoryStorage`, JPEG/PNG/WebP, max 5 MB, magic-byte validation)
- [ ] Implement `complaint.repository.js`, `complaint.service.js`, `complaint.controller.js`, `complaint.validator.js`, and `complaint.routes.js`
- [ ] Support Reporter submission/tracking (combined `AND` filters) and Admin full CRUDS (including Admin-created complaints without Reporter and cascading hard delete with Storage cleanup)

### Milestone 7: Technician Assignments & Active Tasks
- [ ] Implement `assignment.repository.js`, `assignment.service.js`, and `assignment.controller.js`
- [ ] Implement `POST /api/v1/complaints/{id}/assign` (transactional in-place upsert on `UNIQUE complaint_id`, transition `UNDER_REVIEW` → `ASSIGNED_IN_PROGRESS`, notify new & previous Technicians)
- [ ] Implement `GET /api/v1/technician/tasks` (strictly isolated active tasks with optional keyword search)

### Milestone 8: Completion Reports, Rework, Status History & Private Image Streaming
- [ ] Implement `completion.repository.js`, `completion.service.js`, and `completion.controller.js`
- [ ] Implement `POST /api/v1/complaints/{id}/completion-report` (mandatory photo + remark, cleanup on DB failure, preserve history)
- [ ] Implement `GET /api/v1/complaints/{id}/completion-reports`, `POST /api/v1/complaints/{id}/rework`, `PATCH /api/v1/complaints/{id}/status` (`COMPLETED`/`CLOSED` terminal guard), and `GET /api/v1/complaints/{id}/history`
- [ ] Implement authenticated streaming for `GET /api/v1/complaints/{id}/photo` and `GET /api/v1/completion-reports/{id}/photo` (`X-Content-Type-Options: nosniff`)

### Milestone 9: Notifications & Role-Specific Dashboards
- [ ] Implement `notification.repository.js`, `notification.service.js`, `notification.controller.js`, and `notification.routes.js` (`/notifications`, `/notifications/{id}/read`)
- [ ] Hook all domain event notification triggers (without duplicates; skip Reporter when `reporter_id` is `NULL`)
- [ ] Implement `dashboard.repository.js`, `dashboard.service.js`, `dashboard.controller.js`, and `GET /api/v1/dashboard` for all 3 roles

### Milestone 10: Role-Aware AI Chatbot (`/api/v1/chat/*`)
- [ ] Implement mockable external LLM wrapper (`src/config/ai.js`) for Gemini structured-intent extraction & grounded reply synthesis
- [ ] Implement `chat.repository.js`, `chat.service.js`, `chat.controller.js`, `chat.validator.js`, and `chat.routes.js`
- [ ] Enforce strict role-scoped retrieval (no raw SQL generation), session ownership (`user_id`), AI-specific rate limiting (`429`), and graceful `502`/`503` AI-error handling

### Milestone 11: Swagger / OpenAPI 3.0 & Postman Collection
- [ ] Configure `src/config/swagger.js` and mount interactive Swagger UI at `/api-docs` with Bearer Token auth and full request/response/error schemas
- [ ] Export `docs/CampusFix_PWS.postman_collection.json` (covering all endpoints including AI chatbot, with auto-token scripts and error examples)

### Milestone 12: Automated Testing (Jest + Supertest + Coverage)
- [ ] Write Jest unit tests (`tests/unit/`) for password/JWT helpers, Zod validators, status transitions, and `ChatService` safety/fault handling
- [ ] Write Supertest integration tests (`tests/integration/`) for health, auth/refresh/logout, RBAC, users, categories, complaints CRUDS, assignments, completion/rework, notifications, dashboard, AI chat (mocked LLM), and rate limiting (`429`)
- [ ] Generate and verify Jest coverage report (`npm run test:coverage`) and document results in `README.md`

### Milestone 13: API Gateway, Tailscale, VPS (Nginx + PM2) & Final Verification
- [ ] Add Vercel Edge Middleware API Gateway (`middleware.js`, `vercel.json`) validating `Authorization`, applying edge rate limits, and proxying to VPS
- [ ] Add VPS configs (`deploy/ecosystem.config.cjs` for PM2, `deploy/nginx.conf` for Nginx reverse proxy)
- [ ] Configure and verify **Tailscale** private network + VPS service + Supabase end-to-end flow
- [ ] Update diagrams/ERD/Use Case links for Google Docs submission (Slide 17) and add `docs/DEPLOYMENT_GUIDE.md` & `docs/DEFENSE_GUIDE.md`
- [ ] Run final full test + Swagger + Postman + E2E deployment check with zero secrets committed

---

## Weekly Progress Log (Slide 17)

| Week | Dates | Milestones Covered | Summary |
|---|---|---|---|
| Week 1 | 2026-12-18 – ... | M1 | Docs, diagrams, SRS baseline v2.0 & roadmap converted to Web Service backend-only |

---

## Commit Log

| # | Milestone | Hash | Commit Message | Notes |
|---|---|---|---|---|
| 1 | M1 | *(pending `git init`)* | `docs: align diagrams, SRS baseline v2.0, and roadmap for Web Service backend` | Post-audit baseline before PHP cleanup |
