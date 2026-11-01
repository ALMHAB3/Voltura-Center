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
- Database schema: `lib/db/src/schema`
- Supabase supplies authentication and image storage. PostgreSQL supplies application records.
- Original imported source is retained in `.migration-backup`, excluded from publishing.

## Connections

Required secrets: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.

Both Supabase URL settings must be full HTTPS project URLs. The database connection must point to the existing application database. Preserve the external database and Supabase providers; do not migrate, recreate, seed, or change existing records just to make the preview work.

Existing admin ownership configuration uses `ADMIN_EMAILS`, which must contain exactly one owner email; delegated administration is governed by the existing access checks. Never bypass these checks for testing.

Optional site settings: `SITE_URL`, `APP_ORIGIN`, and `VITE_SITE_URL`. Configure these only for the actual published domain. Sitemap generation explicitly requires a published site setting.

## Routing

The web artifact owns `/`; the backend owns `/api`. Use the shared proxy for backend calls, without a Vite localhost proxy. Customer routes and `/admin` routes are preserved from the import.

## Migration verification

The restored frontend tests and frontend/backend type checks pass. API health responds successfully. Live catalog and browser verification must also pass before declaring the port complete; test failures caused by unavailable external services must not be hidden with mock data or authentication bypasses.
