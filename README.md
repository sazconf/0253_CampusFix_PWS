# CampusFix Web Service v2.0 (`0253_CampusFix_PWS`)

**CampusFix** is a Campus Facility Complaint and Maintenance Management REST API built for **Universitas Muhammadiyah Yogyakarta (UMY)**. This repository contains the **backend-only Web Service** (the Web Frontend lives in a separate repository).

---

## Technology Stack

- **Runtime & Framework:** Node.js (`>=18`), Express.js (modular layered architecture)
- **Database & ORM:** Supabase PostgreSQL + Prisma ORM (10 interrelated tables, native `CHECK` XOR constraint)
- **File Uploads & Storage:** Multer (`memoryStorage`, magic-byte validation, ≤ 5 MB) + Supabase Private Storage
- **Security & Gateway:** `bcryptjs`, `jsonwebtoken` (15m JWT + 7d SHA-256 hashed refresh token rotation), RBAC, `helmet`, strict CORS, `express-rate-limit` (general / auth / AI), **Vercel Edge Middleware API Gateway** (`middleware.js`)
- **AI Assistant:** External LLM API (Gemini) for role-aware natural-language search, filtering, and insights (structured intent extraction only — **no raw SQL generation**)
- **Documentation:** Interactive **Swagger / OpenAPI 3.0 UI** at `/api-docs` + exported **Postman Collection** (`docs/CampusFix_PWS.postman_collection.json`)
- **Testing:** Jest unit tests + Supertest integration tests with coverage
- **Deployment:** Vercel Gateway → **Tailscale** Private Mesh → VPS (**Nginx** reverse proxy + **PM2** process manager) → Supabase

---

## Layered Architecture

```text
0253_CampusFix_PWS/
├── api/index.js                  # Vercel serverless Express entrypoint
├── deploy/
│   ├── ecosystem.config.cjs      # PM2 process manager config (VPS)
│   └── nginx.conf                # Nginx reverse proxy config (VPS)
├── docs/
│   ├── CAMPUSFIX_SRS_BASELINE.md # SRS v2.0 specification
│   ├── ROADMAP.md                # 13-milestone roadmap & commit log
│   ├── erd.md                    # 10-table PostgreSQL ERD
│   ├── usecase.puml              # Use Case diagram (incl. AI Assistant)
│   ├── CampusFix_Architecture.puml
│   ├── CampusFix_Class_Diagram.puml
│   ├── CampusFix_Complaint_Lifecycle.puml
│   ├── sequence/                 # Sequence diagrams (1_–13_)
│   ├── CampusFix_PWS.postman_collection.json
│   ├── DEPLOYMENT_GUIDE.md
│   └── DEFENSE_GUIDE.md
├── prisma/
│   ├── schema.prisma             # 10-table Prisma schema
│   ├── migrations/               # PostgreSQL SQL migration + CHECK XOR
│   ├── seed.js                   # Idempotent 6-category seeder
│   └── seed-admin.js             # Out-of-band CLI Admin seeder
├── src/
│   ├── config/                   # env, database (Prisma), storage, ai (Gemini), swagger
│   ├── routes/                   # Express routers mounted under /api/v1
│   ├── middleware/               # security, rateLimit, auth, rbac, validate, upload, error
│   ├── controllers/              # Thin HTTP handlers
│   ├── services/                 # Business logic, transactions & AI orchestration
│   ├── repositories/             # Prisma data access layer
│   ├── validators/               # Zod request validation schemas
│   ├── utils/                    # appError, response, jwt, password, imageValidator, logger
│   ├── app.js                    # Express app (exported for Supertest)
│   └── server.js                 # HTTP server entrypoint
├── tests/
│   ├── unit/                     # Jest unit tests
│   └── integration/              # Supertest API integration tests
├── middleware.js                 # Vercel Edge Middleware API Gateway
├── vercel.json
├── jest.config.js
└── .env.example
```

---

## Quick Start (Local Development)

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables:**
   Copy `.env.example` to `.env` and fill in `DATABASE_URL`, `DIRECT_URL`, `JWT_SECRET` (≥ 32 chars), `SUPABASE_*`, and `AI_API_KEY`.
3. **Generate Prisma client, run migrations & seeders:**
   ```bash
   npx prisma generate
   npm run prisma:migrate
   npm run db:seed
   node prisma/seed-admin.js --name="CampusFix Admin" --email="admin@campusfix.local" --password="YourStrongPassword"
   ```
4. **Run the server:**
   ```bash
   npm run dev
   ```
   - Health check: `GET http://localhost:3000/api/v1/health`
   - Swagger UI: `http://localhost:3000/api-docs`
5. **Run tests & coverage:**
   ```bash
   npm test
   npm run test:coverage
   ```

---

## API Overview (`/api/v1`)

| Group | Endpoints | Access |
|---|---|---|
| **System** | `GET /health` | Public |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout` | Public / Bearer |
| **Categories** | `GET /categories` | Authenticated |
| **Users (CRUDS)** | `GET /users`, `POST /users`, `GET /users/:id`, `PATCH /users/:id`, `PATCH /users/:id/status`, `DELETE /users/:id` | `ADMIN` only |
| **Complaints (CRUDS)** | `GET /complaints`, `POST /complaints`, `GET /complaints/:id`, `PATCH /complaints/:id`, `DELETE /complaints/:id` | Role-scoped |
| **Assignments** | `POST /complaints/:id/assign`, `GET /technician/tasks` | `ADMIN` / `TECHNICIAN` |
| **Completion & Lifecycle** | `POST /complaints/:id/completion-report`, `GET /complaints/:id/completion-reports`, `POST /complaints/:id/rework`, `PATCH /complaints/:id/status`, `GET /complaints/:id/history` | Role-scoped |
| **Private Media** | `GET /complaints/:id/photo`, `GET /completion-reports/:id/photo` | Role-scoped |
| **Notifications & Dashboard** | `GET /notifications`, `PATCH /notifications/:id/read`, `GET /dashboard` | Authenticated |
| **AI Chatbot** | `POST /chat/messages`, `GET /chat/sessions`, `GET /chat/sessions/:id`, `DELETE /chat/sessions/:id` | Authenticated (AI rate-limited) |

Full interactive schemas live at **`/api-docs`**, and ready-to-run requests live in [CampusFix_PWS.postman_collection.json](docs/CampusFix_PWS.postman_collection.json).

---

## Weekly Progress (Slide 17)

| Week | Date | Summary |
|---|---|---|
| Week 1 | 2026-12-18 | Converted CampusFix from legacy PHP/MySQL/XAMPP to Node.js + Express + Supabase PostgreSQL (Prisma, 10 tables) with `bcrypt`, JWT/refresh rotation, RBAC, rate limiting, Vercel Edge Middleware Gateway, Role-Aware AI Chatbot, Swagger `/api-docs`, Postman Collection, Jest/Supertest suite, and VPS (PM2 + Nginx) + Tailscale deployment configs. Updated all diagrams & SRS v2.0. |

---

## Documentation Links

- [SRS Baseline v2.0](docs/CAMPUSFIX_SRS_BASELINE.md)
- [Development Roadmap](docs/ROADMAP.md)
- [Entity Relationship Diagram (10 PostgreSQL Tables)](docs/erd.md)
- [Use Case Diagram](docs/usecase.puml)
- [Architecture Diagram](docs/CampusFix_Architecture.puml)
- [Deployment Guide (Supabase + Tailscale + VPS + Vercel)](docs/DEPLOYMENT_GUIDE.md)
- [Technical Defense & Interview Guide](docs/DEFENSE_GUIDE.md)
