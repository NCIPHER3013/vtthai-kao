# Vermont Thai / Hampton Park Thai Halal — POS + Website

POS, kitchen display, back office and public website for the restaurant, in one React app.
Backend: **Supabase** (Postgres + Storage) behind a small API that runs on **Node** (dev) or a **Cloudflare Worker** (production).

> ภาษาไทยสั้นๆ: โปรเจกต์นี้คือระบบ POS + หลังบ้าน + เว็บไซต์ร้าน ใช้ Supabase เป็นฐานข้อมูลและที่เก็บรูป
> รันในเครื่องด้วย `npm run dev` และ deploy ขึ้น Cloudflare Worker ด้วย `npm run cf:deploy` รายละเอียดอยู่ด้านล่าง

## Contents

1. [Stack](#stack)
2. [Quick start](#quick-start)
3. [Environment variables](#environment-variables)
4. [How it works](#how-it-works)
5. [Repository layout](#repository-layout)
6. [Database setup and migration](#database-setup-and-migration)
7. [Deploy to Cloudflare](#deploy-to-cloudflare)
8. [Testing](#testing)
9. [Common tasks](#common-tasks)
10. [Gotchas](#gotchas)
11. [Troubleshooting](#troubleshooting)

## Stack

- React 19, TypeScript, Vite, Tailwind CSS v4, react-router v7
- Supabase Postgres + Supabase Storage (public bucket `media`)
- API: `server/` (same code runs on Node and on Cloudflare Workers)
- Hosting: Cloudflare Worker with static assets (`worker.js`, `wrangler.jsonc`)

## Quick start

Requirements: Node.js 22+ (24 recommended), a Supabase project.

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # web on http://localhost:3000, API on :8787
```

Useful commands:

| Command | What it does |
|---|---|
| `npm run dev` | API (`tsx watch server/index.ts`) + Vite together. Vite proxies `/rpc`, `/upload`, `/storage` to the API |
| `npm run server` | API only (production-style Node process, see `Dockerfile.api`) |
| `npm run build` | Production build of the web app into `dist/` |
| `npm run lint` | Type-check everything (`tsc --noEmit`). There is no separate linter/formatter |
| `npm run test:server` | Backend self-test on in-memory Postgres (PGlite). No network or Supabase needed |
| `npm run cf:dev` | Run the Worker locally with `wrangler dev` (needs `.dev.vars`, see below) |
| `npm run cf:deploy` | Build and deploy to Cloudflare |

Logging in: open `/login`. Staff sign in with a PIN (staff and PINs are managed in **Admin > People > Staff**).
There is also an admin-password tab (stored in `site_info`, key `admin_pin`).

## Environment variables

Put them in `.env.local` (git-ignored). Never commit real keys.

| Variable | Used by | Notes |
|---|---|---|
| `DATABASE_URL` | Node API, scripts | Supabase connection string. Use the **Session pooler** (port 5432), not the Transaction pooler. URL-encode special characters in the password |
| `SUPABASE_URL` | API (Node + Worker) | `https://<ref>.supabase.co` (a trailing `/rest/v1` is tolerated) |
| `SUPABASE_SERVICE_ROLE_KEY` | API (Node + Worker) | Secret key. **Server only**, never prefix with `VITE_` |
| `GEMINI_API_KEY` | web (Vite `define`) and food-image actions | Optional |
| `API_PUBLIC_URL`, `VITE_API_URL` | optional | Only if the API is served from a different origin than the site |
| `API_PORT` | Node API | Default `8787` |
| `DB_DRIVER` | Node API | Set `rest` to force the HTTPS driver locally (the Worker always uses it) |

If `SUPABASE_URL` is empty in dev, uploads are stored on disk in `./.storage` and served from `/storage/*`.

For `wrangler dev` copy the same values into `.dev.vars` (git-ignored). In production set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Cloudflare (Workers > your worker > Settings > Variables and Secrets), the key as a **Secret**. `DATABASE_URL` is not needed on the Worker.

## How it works

```
Browser (React SPA)
   │  POST /rpc {name, args}      POST /upload      GET /storage/*
   ▼
Cloudflare Worker (worker.js)  or  Node (server/index.ts)
   │  server/http.ts → server/runtime.ts → business logic in convex/*.ts
   ▼
ctx.db driver ── pg   (Node: real SERIALIZABLE transactions, server/db.ts)
              └─ rest (Worker: Supabase REST over HTTPS, server/restdb.ts)
   ▼
Supabase Postgres + Storage
```

- The browser never talks to Supabase directly and holds no Supabase keys.
- **`convex/*.ts` is not Convex any more.** It is the server business logic (queries and mutations) inherited from the old Convex backend. `server/` provides a compatible `ctx.db` / `ctx.storage` on top of Postgres, so the logic was kept unchanged. Field names are camelCase in code and snake_case in SQL (`orders` → table `web_orders`, `*StorageId` → `*_storage_path`).
- Client code calls the backend through the data layer in `src/lib/api/*` using `q()` (query) and `m()` (mutation) from `src/lib/convex.ts` (file name kept so imports did not change). Do not call `fetch('/rpc')` inline in components.
- Auth: PIN login creates a row in `auth_sessions`; the token is sent with every call and checked by `requireRole` in `convex/posLib.ts`. Tables have RLS enabled with no policies for the anon key, so only the API (service key) can read or write business data.
- Realtime is a 3-second poll (`subscribeTables` → `posTouch:digest`).

### The two database drivers

| | `pg` (Node) | `rest` (Worker) |
|---|---|---|
| Transport | direct Postgres | HTTPS to Supabase REST (PostgREST) |
| Writes | real SERIALIZABLE transaction, retried on conflict | buffered and committed in one transaction by the SQL function `apply_ops`, with optimistic concurrency (a mutation re-runs if a value it read changed) |
| Why | simplest and strongest | Workers cannot verify Supabase's Postgres TLS certificate, so a direct connection fails |

Both are covered by the same business logic. After changing a table, update `supabase/schema.sql`, apply it to Supabase, and regenerate `server/columns.ts` (column kinds used by the REST driver).

## Repository layout

```
src/            React app (pages/, components/, site/ = public website, storefront/, lib/api = data layer)
convex/         Server business logic (+ schema.ts / posSchema.ts used for index metadata)
server/         API runtime: http.ts, runtime.ts, db.ts (pg), restdb.ts (REST), storage.ts, registry.ts, selftest.ts
supabase/       schema.sql, apply_ops.sql, README.md (migration notes)
scripts/        convex_to_supabase.ts (data + image import) and older one-off scripts
worker.js       Cloudflare Worker entry (API routes + static assets)
wrangler.jsonc  Worker config (nodejs_compat, run_worker_first routes)
AGENTS.md       Notes for AI coding agents (architecture and conventions)
backups/        Data exports (local copies; the latest folder is git-ignored)
```

`SYSTEM_STRUCTURE.md` and parts of `AGENTS.md` still describe the old (pre-Convex) table layout; trust `supabase/schema.sql` and `convex/` instead.

## Database setup and migration

New empty Supabase project:

1. SQL Editor: run `supabase/schema.sql` (creates 37 tables, RLS, bucket `media`). Then run `supabase/apply_ops.sql` (the atomic write function, executable by `service_role` only).
2. Put the three Supabase variables in `.env.local`.
3. `npm run dev` and open `/login`.

Importing data from a Convex snapshot export (`npx convex export --include-file-storage --path file.zip`, then unzip):

```bash
# dry run: validates mapping and references, no network
npx tsx scripts/convex_to_supabase.ts --src=path/to/extracted

# load rows and upload images to the media bucket (safe to re-run)
npx tsx --env-file=.env.local scripts/convex_to_supabase.ts --apply --src=path/to/extracted
```

IDs are deterministic (UUID v5 of the old Convex id) and rows upsert on `legacy_convex_id`, so re-running does not duplicate. Details and mapping rules: `supabase/README.md`.

## Deploy to Cloudflare

```bash
npm run build
npx wrangler login          # once
npx wrangler deploy         # or: npm run cf:deploy
```

- `wrangler.jsonc` sets `nodejs_compat`, `keep_vars` (dashboard variables are not wiped by a deploy) and `run_worker_first` for `/rpc`, `/upload`, `/storage/*`, `/health`, `/__env.js`. Everything else is served as a single-page app from `dist/`.
- Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` on the Worker before the first deploy (see Environment variables).
- Check after deploy: `curl https://<your-domain>/health` returns `{"ok":true}`, and the home page and `/order` show the menu with images.

A Node deployment is also possible: `Dockerfile` serves the static site with nginx, `Dockerfile.api` runs the API (`npm run server`); proxy `/rpc`, `/upload`, `/storage` to it.

## Testing

- `npm run lint` must pass after every change.
- `npm run test:server` checks that every field has a column, `ctx.db` semantics, login, order + stock deduction, and the HTTP layer, all on in-memory Postgres.
- The REST driver has no local Postgres equivalent. To test it against a real Supabase project run `DB_DRIVER=rest API_PORT=8790 npx tsx server/index.ts` and call it with the same requests as the Node API. Use throwaway data and clean up afterwards: orders change stock, shift totals and customer points.

## Common tasks

- **Add or change a query/mutation:** edit the module in `convex/`, export it with `query(...)` / `mutation(...)` from `./_generated/server`, then add the module to `server/registry.ts` if it is new. Call it from `src/lib/api/*` with `q()` / `m()`.
- **Add a column or table:** edit `supabase/schema.sql` and `convex/schema.ts` (or `posSchema.ts`), run the SQL on Supabase, regenerate `server/columns.ts` (query `information_schema.columns`; kinds are `json`, `ts`, `gen`, `plain`), run `npm run test:server`.
- **Rotate Supabase keys:** create a new secret key and reset the database password in Supabase, update `.env.local` and the Worker secrets, redeploy.

## Gotchas

- Cancelling or refunding an order returns stock but does **not** reduce the shift's `total_sales` (inherited behaviour).
- Staff PIN hashes are SHA-256 of `vtthai-pos:<pin>` (`convex/posLib.ts`). The admin password in `site_info` is stored in plain text; improve this before widening access.
- `public/sitemap.xml` and `public/robots.txt` still point at `vermontthai.com.au`, not `vtthai.com.au`, and list pages that no longer exist. Fix them before submitting a sitemap in Search Console.
- Google Analytics (`G-LDSJEM3DPJ`) is hard-coded in `index.html`, and a Google Tag Manager container is injected from the `tracking_codes` table. Make sure the GTM container does not also contain the same GA4 tag.
- The blog has 12 imported posts, all unpublished.
- `/__env.js` returns 404 in dev; it only exists on the Worker and is harmless.

## Troubleshooting

| Symptom | Cause / fix |
|---|---|
| Site shows no menu, `/rpc` returns 405 | The API is not deployed. On Cloudflare make sure the latest `worker.js` + `wrangler.jsonc` are deployed |
| `/rpc` returns `Connection terminated unexpectedly` or `UnknownIssuer` | A Worker is using the `pg` driver. The Worker must use the `rest` driver (`setDriver('rest')` in `worker.js`) |
| `password authentication failed` locally | `DATABASE_URL` still has the `[ ]` placeholder brackets, wrong password, or an un-encoded special character |
| Upload fails with 404 `PGRST125` | `SUPABASE_URL` points at a sub-path; the code strips it, but check it is the project URL |
| `npm run dev` says port 8787 is in use | An old API process is still running; stop it, or set `API_PORT` |
| Images missing after a data import | Re-run the import with `--apply`; check the bucket `media` is public |
| Two concurrent orders are slow | The REST driver retries on conflicts; this is expected and results stay correct |
