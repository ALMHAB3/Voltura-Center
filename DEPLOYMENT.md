# Voltura Center - Production Deployment (Vercel + Supabase + volturacenter.ly)

Architecture: static React storefront (Vite) + Express API running as Vercel Functions
under `/api`, Postgres/Auth/Storage on Supabase. One domain, one origin.

## 1. Supabase
1. Create a project. Copy: Project URL, publishable key, secret key, and the two
   connection strings (Transaction pooler :6543, Session pooler :5432).
2. SQL Editor: run `supabase/01-storage.sql` (creates private `product-images` bucket).
3. From your computer, with `DATABASE_URL` set to the **session pooler (:5432)** string:
   `corepack pnpm install` then `corepack pnpm --filter @workspace/db run push`
4. SQL Editor: run `supabase/02-lock-down-public-tables.sql`.
5. Authentication > URL Configuration:
   - Site URL: `https://www.volturacenter.ly`
   - Redirect URLs: `https://www.volturacenter.ly/**` (plus `/account`, `/reset-password`)
6. Authentication > Providers > Email: enable "Confirm email" and keep "Email OTP Length" at 6.
   Add custom SMTP (the built-in sender is for testing only and heavily rate-limited).
6b. Authentication > Emails > "Confirm sign up": subject `رمز التحقق | Voltura Center verification code`,
   and paste the body from `supabase/03-email-template-confirm-signup.html`. It must contain
   `{{ .Token }}` - this is the code customers type on the sign-up screen.
7. Register on the site with the admin email, confirm it, then it will have admin
   access via `ADMIN_EMAILS`.

## 2. GitHub + Vercel
1. Push this folder to a private GitHub repo (`.env` is git-ignored).
2. Vercel > Add New Project > import the repo.
   Framework: **Other** | Root Directory: **repo root** | Node: **22.x**
   (build/install/output are already set in `vercel.json`; the build is the Vite build only - run `corepack pnpm run typecheck` locally if you want type checks).
3. Settings > Environment Variables (Production, and Preview if wanted) - values
   from `.env.example`. Key points:
   - `DATABASE_URL` = **Transaction pooler** (:6543)
   - `BASE_PATH` = `/`
   - `SUPABASE_SECRET_KEY` server-only, never `VITE_`
4. Deploy.

## 3. Domain: volturacenter.ly
Vercel > Project > Settings > Domains: add `www.volturacenter.ly` (primary) and
`volturacenter.ly` (it redirects to www via `vercel.json`).

At your `.ly` registrar's DNS:
| Type  | Name | Value                  |
|-------|------|------------------------|
| A     | @    | 76.76.21.21            |
| CNAME | www  | cname.vercel-dns.com   |

(Vercel shows the exact values for your project - use those if they differ.)
Do not change nameservers unless you want Vercel to manage DNS. SSL is automatic.
`.ly` DNS changes can take a few hours to propagate.

## 4. Go-live checklist
- [ ] `https://www.volturacenter.ly/api/healthz` returns OK
- [ ] Sign up / confirm email / log in / password reset work
- [ ] Admin login works; upload a product image; place a test order
- [ ] Rotate any key that was ever shared outside Vercel/Supabase dashboards
- [ ] Optional: Vercel Cron for image cleanup (functions don't run the hourly timer)

## Local development
Copy `.env.example` to `.env`, fill values (keep `BASE_PATH=/`), then in two terminals:
`corepack pnpm --filter @workspace/api-server run dev`
`corepack pnpm --filter @workspace/voltura-center run dev`

## Product images (how uploads work)
Admin uploads go browser -> Supabase Storage (private `product-images` bucket, via a
signed upload URL created by `/api/storage/uploads/request-url`). The API then
converts the image to optimized WebP (max 1600px), and the site serves it publicly
through `/api/storage/objects/images/<id>`. Run `supabase/01-storage.sql` first or
uploads will fail. Product photos you already had in the old Google/Replit bucket are
NOT migrated - re-upload them from Admin > Products.

## Note on type checking
Vercel runs only `pnpm --filter @workspace/voltura-center run build`. Full type checking
(`pnpm run build` at the repo root) needs the shared libs compiled first and is meant
for local/CI use, not for the production deploy.


## Sign-up flow
`/sign-up` asks for full name, phone (Libyan mobile, 09XXXXXXXX), city, email, password and
password confirmation. Supabase then emails a 6-digit code; the customer types it on the
verification screen (with resend after 60 s). After verification the name, phone and city are saved
to the customer profile automatically, so checkout works right away. Without step 6b the email
contains only a link and no code - the code screen would have nothing to verify.
