# Voltura Center

An Arabic/English electronics storefront with a catalog, cart, checkout, order tracking, and protected administration.

## Run & Operate

- Frontend workflow: `artifacts/voltura-center: web`
- Backend workflow: `artifacts/api-server: API Server`
- Run services through their managed workflows; they supply ports and preview routing.
- `pnpm --filter @workspace/voltura-center test` — existing frontend tests
- `pnpm run typecheck` — workspace type checks
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and validation schemas

## Stack and source

- React, Vite, Tailwind, wouter, React Query: `artifacts/voltura-center`
- Express API: `artifacts/api-server`
- API contract: `lib/api-spec/openapi.yaml`
- External database adapter: `artifacts/api-server/src/lib/store-*.ts`
- Drizzle image upload/cleanup declarations: `lib/db/src/schema`
- Supabase supplies authentication and image storage. PostgreSQL supplies application records.
- Original imported source is retained in `.migration-backup`, excluded from publishing.

## Connections

Required secrets: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

Both Supabase URL settings must be full HTTPS project URLs. The database connection must point to the existing application database. Preserve the external database and Supabase providers; do not migrate, recreate, seed, or change existing records just to make the preview work.

The existing database uses numeric product/variant IDs and USD-based variant pricing with database-controlled LYD conversion. The adapter exposes IDs as strings to preserve the frontend contract. Storefront tags, product flags, access grants, and checkout fingerprints use namespaced `voltura.web.*` entries in the existing settings table. No new tables or columns are needed.

Do not run `drizzle-kit push`, `push-force`, or the imported schema-reset instructions against this database: declarations retained from the import are not a complete model of the existing external schema.

Guest checkout creates an internal, non-login customer record to satisfy the database's required order ownership. It does not require customers to register. Order snapshots, stock movements, reservations, and status guards remain intact. Failed deliveries stay with the courier until the admin confirms the package returned to the store; that path uses the approved `shipped → refunded` transition and idempotent restocking. Received orders are completed.

Existing admin ownership configuration uses `ADMIN_EMAILS`, which must contain exactly one owner email; delegated administration is governed by the existing access checks. Never bypass these checks for testing.

Optional site settings: `SITE_URL`, `APP_ORIGIN`, and `VITE_SITE_URL`. Configure these only for the actual published domain. Sitemap generation explicitly requires a published site setting.

## Routing

The web artifact owns `/`; the backend owns `/api`. Use the shared proxy for backend calls, without a Vite localhost proxy. Customer routes and `/admin` routes are preserved from the import.

## Migration verification

- `pnpm --filter @workspace/api-server test:store` exercises the existing external database in a transaction that always rolls back, including temporary test pricing.
- `pnpm --filter @workspace/voltura-center test:e2e` checks public pages in desktop and mobile Chromium. Screenshots go under ignored `generated-artifacts/`.
- Do not hide unavailable services with mock data or authentication bypasses. Signed-in admin UI requires a real owner session.
