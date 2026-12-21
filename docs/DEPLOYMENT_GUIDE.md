# CampusFix Web Service v2.0 — Deployment Guide (CPMK 5)

End-to-end architecture:
`Client / Postman / Swagger UI → Vercel Edge Middleware Gateway → Tailscale Mesh → VPS (Nginx + PM2 + Express) → Supabase (PostgreSQL + Private Storage) + Gemini LLM API`

---

## 1. Supabase Setup (PostgreSQL + Private Storage)

1. Create a Supabase project and copy:
   - Pooled connection string → `DATABASE_URL`
   - Direct connection string → `DIRECT_URL`
   - Project URL → `SUPABASE_URL`
   - Service role key → `SUPABASE_SERVICE_ROLE_KEY` (keep strictly server-side!)
2. Create a **private** Storage bucket named `campusfix-private`.
3. Apply Prisma schema migrations & seeders:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   node prisma/seed-admin.js --name="CampusFix Admin" --email="admin@campusfix.local" --password="YourStrongPassword"
   ```

---

## 2. Tailscale Private Network (VPS ↔ Dev / Gateway)

1. Install Tailscale on the VPS:
   ```bash
   curl -fsSL https://tailscale.com/install.sh | sh
   sudo tailscale up
   tailscale ip -4   # Note private IP (e.g. 100.x.y.z)
   ```
2. Verify private reachability from another Tailscale node:
   ```bash
   tailscale status
   curl http://<TAILSCALE_IP>/api/v1/health
   ```
3. *(Optional)* Restrict UFW firewall so HTTP backend port is reachable only via `tailscale0`:
   ```bash
   sudo ufw allow in on tailscale0 to any port 80
   ```

---

## 3. VPS Setup (PM2 + Nginx)

1. Clone the repository and install production dependencies:
   ```bash
   git clone https://github.com/sazconf/0253_CampusFix_PWS.git
   cd 0253_CampusFix_PWS
   npm ci --omit=dev
   npx prisma generate
   ```
2. Create `.env` from `.env.example` with production secrets (`NODE_ENV=production`, strong `JWT_SECRET`, `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_*`, `AI_API_KEY`).
3. Start the API under **PM2**:
   ```bash
   mkdir -p logs
   npm install -g pm2
   pm2 start deploy/ecosystem.config.cjs
   pm2 save
   pm2 startup
   pm2 status
   ```
4. Configure **Nginx** reverse proxy:
   ```bash
   sudo cp deploy/nginx.conf /etc/nginx/sites-available/campusfix-api
   sudo ln -s /etc/nginx/sites-available/campusfix-api /etc/nginx/sites-enabled/
   sudo nginx -t
   sudo systemctl reload nginx
   ```

---

## 4. Vercel Gateway Deployment

1. Import `sazconf/0253_CampusFix_PWS` into Vercel.
2. Add all required environment variables in Vercel Project Settings (never commit `.env`).
   - Set `BACKEND_INTERNAL_URL` to your VPS upstream URL (over Tailscale funnel / private proxy) so `middleware.js` proxies traffic to the VPS.
   - If left blank, requests fall through cleanly to the Vercel serverless Express entrypoint (`api/index.js`) with all Edge Middleware checks (`401`/`429` + `X-Gateway-Proxy` headers) still active.
3. Verify live endpoints:
   - `GET https://<your-project>.vercel.app/api/v1/health`
   - `GET https://<your-project>.vercel.app/api-docs` (Swagger UI with Bearer Token auth)

---

## 5. End-to-End Verification Checklist

- [ ] `GET /api/v1/health` returns `200` with `X-Gateway-Proxy` & `X-Request-Id` headers.
- [ ] Protected route without Bearer token returns `401` at the Gateway.
- [ ] Rapid Auth or AI requests trigger `429 Too Many Requests`.
- [ ] `POST /api/v1/auth/login` returns `15m` JWT + `7d` refresh token.
- [ ] `GET /api/v1/complaints` returns PostgreSQL records scoped by role.
- [ ] `POST /api/v1/chat/messages` returns AI reply + `matched_items` within caller's role.
- [ ] `pm2 status` and `sudo nginx -t` pass cleanly on VPS; `tailscale status` shows connected peer.
