# Voltura Center - Production Guide (Vercel + Supabase + volturacenter.ly)

Customers can **register an account** (full name, phone, email, password, city) to see "My Orders" and get auto-filled checkout, or **order as guests** with no account. Orders are tracked on `/track` (order code like VC-1024 or phone number) and a WhatsApp message with the order details opens right after checkout. The first lines below keep the original description:
order tracking ID, and follow the order on `/track`. Only store staff sign in (at `/admin/login`).

```
Browser (React/Vite)  ──►  /api/*  (Express, Vercel Functions)  ──►  Supabase Postgres + Storage
   /cart → /checkout → "Confirm Purchase" → POST /api/orders → tracking ID
   /track  → GET /api/orders/track?q=<tracking ID | phone>        (auto-refresh every 15 s)
   /admin  → GET/PATCH /api/admin/orders (staff only, Supabase login + ADMIN_EMAILS)
```

## 1. Supabase
1. Create the project; note the Project URL, publishable key, secret key and the two connection
   strings (Transaction pooler :6543, Session pooler :5432).
2. SQL Editor: run `supabase/01-storage.sql` (private `product-images` bucket).
3. Create / update the tables from your computer, with `DATABASE_URL` = **session pooler (:5432)** in `.env`:
   `corepack pnpm install` then `corepack pnpm --filter @workspace/db run push-force`
   (`push-force` adds the new `profiles` table and the cost/profit/address/user columns).
4. SQL Editor: run `supabase/03-migrate-order-statuses.sql` ONCE (renames old statuses approved/shipped/completed to processing/delivering/delivered and re-runs the table lock-down), then `supabase/02-lock-down-public-tables.sql` after any future `push`.
5. Authentication > Sign In / Providers > keep **"Allow new users to sign up" ON** (customers register). Optionally turn email confirmation off for instant sign-in. Admin access is still granted ONLY to `ADMIN_EMAILS` / the admin list, never by registering.
6. Authentication > Users > **Add user**: create the admin account (tick "Auto Confirm User").
   Its email must equal `ADMIN_EMAILS` in Vercel. Set a strong password.
7. Authentication > URL Configuration: Site URL `https://www.volturacenter.ly`.

## 2. Vercel
Import the GitHub repo (Framework: Other, Root Directory: repo root; build settings are in `vercel.json`).
Environment variables (Production): `DATABASE_URL` (transaction pooler :6543, Sensitive), `SUPABASE_URL`,
`VITE_SUPABASE_URL` (base address only, no `/rest/v1`), `SUPABASE_SECRET_KEY` (Sensitive),
`VITE_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_STORAGE_BUCKET=product-images`,
`VITE_SUPABASE_STORAGE_BUCKET=product-images`, `ADMIN_EMAILS`, `APP_ORIGIN`, `SITE_URL`,
`VITE_SITE_URL` (all `https://www.volturacenter.ly`), `BASE_PATH=/`.

## 3. Domain
Add `www.volturacenter.ly` and `volturacenter.ly` in Vercel > Settings > Domains. At the `.ly` registrar:
A `@` -> `76.76.21.21`, CNAME `www` -> `cname.vercel-dns.com` (use Vercel's exact values if they differ).

## 4. Day-to-day
1. Open `/admin/login`, sign in, add real products (Admin > Products).
2. New orders appear in Admin > Orders within 15 seconds with: customer name, region, phone,
   payment method, notes, items and total.
3. Move each order forward with the buttons: **Approve Order** -> **Handed to Delivery Company** ->
   **Delivered** or **Returned** (Returned puts the items back in stock).
4. Customers see every change on `/track` (tracking ID or phone number).

## 5. Go-live checklist
- [ ] `/api/healthz` responds OK
- [ ] Add one real product, place a real test order, check it in Admin > Orders and on `/track`, then
      move it through the statuses (delete test orders in Supabase > Table Editor > orders afterwards)
- [ ] Admin access works only for your admin email; a test customer account must get "Access denied" on /admin
- [ ] Supabase keys / DB password were rotated if they were ever shared

## Notes
- Bank transfer: the customer is told you will contact them on WhatsApp (on the phone number they entered)
  with the transfer details. In Admin > Orders, bank-transfer orders show a WhatsApp link next to the phone.
  No bank details are hard-coded.
- The generated API client in `lib/api-client-react` / `lib/api-zod` still contains unused definitions
  for the removed account/rewards endpoints. They are not called anywhere; remove them from
  `lib/api-spec/openapi.yaml` and run the codegen script when convenient.
