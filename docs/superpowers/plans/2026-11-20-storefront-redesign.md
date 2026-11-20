# Storefront Reference Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Restyle the Voltura storefront on the reference store's structure using only Voltura's colors, add admin-managed hero slides and brand logos, and round discounted prices up to the next multiple of 5.

**Architecture:** Tokens live in `artifacts/voltura-center/src/index.css`; the home page, header/footer and product card are rewritten, and other pages inherit the look through those tokens. Hero slides and brand logos are JSON settings (`setting()/saveSetting()`), the same way announcements are stored, and are exposed through new OpenAPI paths and fields. Price rounding is a single shared SQL expression used by both the catalog and order creation.

**Tech Stack:** React 19, Vite, Tailwind 4, shadcn/Radix, wouter, React Query + orval client, embla-carousel-react, lucide-react; Express + pg on Supabase Postgres; vitest (web), node:test via tsx (server).

**Spec:** `docs/superpowers/specs/2026-11-20-storefront-redesign-design.md`

## Global Constraints

- All colors come from CSS variables in `src/index.css`. The only new tokens allowed are shades of existing hues: `--accent-ink: 14 92% 40%` (dark mode: same as `--accent`) and `--primary-ink: 74 96% 22%`. The single exception is `#25D366` on the WhatsApp float.
- Arabic-only, `dir="rtl"`; use logical properties (`ms/me/ps/pe/start/end`); arrows flip with `rtl:-scale-x-100`.
- Font: Cairo 400/700/900 (Google Fonts). Remove IBM Plex Sans Arabic and Readex Pro from the import. Keep JetBrains Mono.
- Never render a shopper-facing stock number. Show "كمية محدودة" when `1 ≤ stock ≤ 3`, and "نفد المخزون" when `stock ≤ 0`.
- No reviews, stars, wishlist, accounts, currency switch, public admin link, or fixed bottom nav.
- Keep these test ids: `section-trending`, `section-staff-picks`, `button-load-more`, `input-search`, `link-logo`, `button-menu`, `button-menu-close`, `card-product-*`, `link-product-*`, `text-price-*`, `button-add-*`, `link-whatsapp-float`.
- Icons are lucide SVGs; no emoji in UI.
- Images use `loading="lazy"`, except the first hero slide, which uses `fetchPriority="high"`.
- Text contrast is ≥ 4.5:1 (WCAG AA).
- Do not change the schema of any database table.

## Review Focus

1. **A hero `linkUrl` of `javascript:alert(1)` or `//evil.com`.** Expected: rejected by the server with 400. Tests are in Task 3.
2. **Tiny prices where rounding would erase or invert the discount.** Example: base 3 at 50% gives raw 1.5, ceiling 5 (≥ base), floor 0. Expected: price is never ≤ 0 and never ≥ base, so fall back to raw rounded to 2 decimals. Tests are in Task 1.
3. **Displayed price differs from the order price.** Expected: the catalog and `placeStoreOrder` use the same expression, so a product shown at 315 checks out at 315. A DB test is in Task 1.
4. **No discounted products, no brands, or no active slides.** Expected: the section hides, or the hero falls back to the static banner, with no empty grid or skeleton stuck on screen. Tests are in Task 7.
5. **A theme saved as `dark` while `localStorage` throws (private mode).** Expected: no crash; the system preference is used. Tests are in Task 4.

---

### Task 1: Discounted price rounding (server)

**Files:**
- Create: `artifacts/api-server/src/lib/pricing.ts`
- Create: `artifacts/api-server/src/lib/pricing.test.ts`
- Modify: `artifacts/api-server/src/lib/store-catalog.ts:10-17` (replace `discountedPriceExpression`)
- Modify: `artifacts/api-server/src/lib/store-orders.ts:126-138` (use shared expression, derive `price_usd_cents`)
- Modify: `artifacts/api-server/package.json` (add `pricing.test.ts` to `test:store`, plus a new `test:pricing` script)

**Interfaces:**
- Produces: `roundDiscountedPrice(base: number, pct: number): number` (a TypeScript mirror used for tests and docs).
- Produces: `discountedLydSql(baseSql: string, pctSql: string): string`, which returns a SQL `numeric` expression.

- [ ] **Step 1: Write failing tests** in `pricing.test.ts` (node:test):
  `roundDiscountedPrice` → (350,11)=315, (350,12)=310, (100,12)=90, (100,3)=95, (315,0)=315, (320,10)=290 (raw 288), (3,50)=1.5, (0,20)=0, (99.5,10)=90 (raw 89.55 → ceil 90 < 99.5).
  Add a SQL test that runs only when `PRICING_DATABASE_URL` is set. It connects with `pg` and, for every case above, asserts `SELECT (${discountedLydSql('$1::numeric','$2::int')})::float AS p` equals the TypeScript result.
- [ ] **Step 2: Run and see it fail.** Command: `cd artifacts/api-server && npx tsx --test src/lib/pricing.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement both functions.** Rule from the spec:
  ```
  pct = 0 → base
  raw = base*(100-pct)/100
  up  = ceil(raw/5)*5
  if up < base → up
  down = floor(raw/5)*5
  if down > 0 → down
  else round(raw, 2)
  ```
  The SQL version uses `CASE`, with the inputs bound once via a `LATERAL`-free form (repeat the input expressions; they are pure).
- [ ] **Step 4: Run tests.** Run the command from Step 2 again. Then start a throwaway local Postgres and run with `PRICING_DATABASE_URL`:
  ```bash
  pg_ctlcluster 16 main start
  ```
  Expected: PASS for both suites.
- [ ] **Step 5: Wire in.**
  - `store-catalog.ts`: `discountedPriceExpression = discountedLydSql(priceExpression, discountExpression)`.
  - `store-orders.ts`: `price = discountedLydSql(basePrice, '$5::int')`, and `price_usd_cents = CASE WHEN $5=0 THEN $2 ELSE round(price/$3*100)::bigint END`.
  - Add a test to the `store-compat.test.ts` "existing database adapter" block: a product at price 350 with `discountPercent: 11` has `storeProduct().price === 315`, and `placeStoreOrder` with `expectedTotalPrice: 315` succeeds.
- [ ] **Step 6: Typecheck.** Command: `pnpm --filter @workspace/api-server typecheck`. Expected: exit 0.
- [ ] **Step 7: Commit.** Message: `feat(pricing): round discounted prices up to the next 5 LYD`.

### Task 2: API contract (hero slides and brand logos)

**Files:**
- Modify: `lib/api-spec/openapi.yaml` (add paths near `/announcements` and `/admin/announcements`; edit schemas at about lines 1167-1185)
- Regenerate: `lib/api-zod/src/generated/**`, `lib/api-client-react/src/generated/**`

**Interfaces:**
- Produces: schema `HeroSlide { id: string; imageUrl: string; titleArabic: string; subtitleArabic: string|null; ctaLabelArabic: string|null; linkUrl: string|null; active: boolean; sortOrder: integer≥0 }`.
- Produces: `HeroSlideInput`, which is `HeroSlide` minus `id`, with `imageUrl` and `titleArabic` required.
- Produces: `HeroSlideUpdate`, where all fields are optional.
- Produces paths:
  - `GET /hero-slides` → `HeroSlide[]` (`listHeroSlides`)
  - `GET|POST /admin/hero-slides` (`listAdminHeroSlides`, `createHeroSlide`)
  - `PATCH|DELETE /admin/hero-slides/{id}` (`updateHeroSlide`, `deleteHeroSlide`)
- Produces: `Brand.logoUrl: string|null` (required, nullable), and `BrandInput.logoUrl` / `BrandUpdate.logoUrl` (optional, nullable).

- [ ] **Step 1: Edit the spec.** Copy the shape of the announcements paths, including the same security and error responses.
- [ ] **Step 2: Regenerate.** Command: `pnpm --filter @workspace/api-spec codegen`. Expected: exit 0, and the generated files contain `useListHeroSlides` and `logoUrl`.
- [ ] **Step 3: Commit.** Message: `feat(api): hero slides and brand logo contract`.

### Task 3: Server for hero slides and brand logos

**Files:**
- Create: `artifacts/api-server/src/lib/store-hero.ts`
- Create: `artifacts/api-server/src/lib/store-hero.test.ts`
- Create: `artifacts/api-server/src/routes/hero.ts`
- Modify: `artifacts/api-server/src/routes/index.ts` (mount `hero` router)
- Modify: `artifacts/api-server/src/routes/taxonomy.ts` (brands: read and merge the `brandLogos` setting; write it on create and update; delete its entry on delete)

**Interfaces:**
- Consumes: the Task 2 zod schemas (`CreateHeroSlideBody`, etc.), `setting`, `saveSetting`, `metadataLock`, `transaction`, and `StoreError`.
- Produces: `normalizeHeroSlides(v: unknown): HeroSlide[]`, `isSafeLink(url: string): boolean`, `mutateHeroSlide(kind: 'create'|'update'|'delete', id: string|null, data?)`, and `listHeroSlides({ activeOnly: boolean })`.

- [ ] **Step 1: Write failing tests** in `store-hero.test.ts`:
  - `isSafeLink` is true for `/store?category=3` and `https://x.ly/a`.
  - `isSafeLink` is false for `javascript:alert(1)`, `//evil.com`, `http://x.ly`, `data:text/html,x`, and `''`.
  - `normalizeHeroSlides` drops items with an empty `titleArabic` or `imageUrl`, and sorts by `sortOrder`.
- [ ] **Step 2: Run the tests.** Command: `npx tsx --test src/lib/store-hero.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement `store-hero.ts`** by mirroring `store-announcements.ts`. Use the setting key `heroSlides`. On create, `sortOrder` defaults to the current max + 1. When `linkUrl` is non-null and `!isSafeLink`, throw `StoreError('invalid','Use a /path or https:// link.')`.
- [ ] **Step 4: Run the tests.** Expected: PASS.
- [ ] **Step 5: Add the routes** in `hero.ts`, in the same style as `routes/announcements.ts`, with `requireAdmin` on the admin routes.
- [ ] **Step 6: Add brand logos** in `taxonomy.ts`, using the setting key `brandLogos`, which maps `Record<string,string>`. Every brand response includes `logoUrl: logos[id] ?? null`.
- [ ] **Step 7: Typecheck.** Command: `pnpm --filter @workspace/api-server typecheck`. Expected: exit 0.
- [ ] **Step 8: Commit.** Message: `feat(server): admin hero slides and brand logos`.

### Task 4: Design tokens, typography and theme toggle

**Files:**
- Modify: `artifacts/voltura-center/src/index.css`
- Modify: `artifacts/voltura-center/src/lib/util.ts` (`btnPrimary`, `btnDark`, `btnGhost`, and `inputCls` change `rounded-full`/`rounded-xl` to `rounded-lg`; height stays 44px)
- Modify: `artifacts/voltura-center/index.html` (inline pre-paint script)
- Modify: `artifacts/voltura-center/src/App.tsx` (wrap the app in `ThemeProvider`)
- Modify: `artifacts/voltura-center/src/components/filter-drawer.tsx:102` (`#e4e1dc` becomes `hsl(var(--border))`)
- Create: `artifacts/voltura-center/src/lib/theme.tsx`
- Create: `artifacts/voltura-center/tests/theme.test.tsx`

**Interfaces:**
- Produces: `ThemeProvider`, `useTheme(): { theme: 'light'|'dark'; toggle(): void }`, and `readStoredTheme(): 'light'|'dark'|null`, which never throws.
- The storage key is `voltura-theme`.

- [ ] **Step 1: Write failing tests.**
  - When `localStorage.getItem` throws, `readStoredTheme()` returns null.
  - `toggle()` adds and removes `dark` on `document.documentElement` and stores the value.
  - With no stored value and `matchMedia('(prefers-color-scheme: dark)').matches === true`, the initial theme is `dark`.
- [ ] **Step 2: Run the tests.** Command: `pnpm --filter @workspace/voltura-center test -- theme`. Expected: FAIL.
- [ ] **Step 3: Implement `theme.tsx`.** The pre-paint script in `index.html` does the same read inside try/catch.
- [ ] **Step 4: Update the tokens in `index.css`.**
  - Fonts as listed in Global Constraints.
  - Add `--accent-ink` and `--primary-ink`, map them in `@theme inline` as `--color-accent-ink` and `--color-primary-ink`, and in `.dark` set `--accent-ink` to the value of `--accent`.
  - Replace the transparent `--shadow-*` values with shadows built from `hsl(var(--foreground) / .05–.10)`.
  - Add `--shadow-card: 0 1px 2px hsl(var(--foreground)/.05)` and `--shadow-card-hover: 0 10px 15px -3px hsl(var(--foreground)/.10)`.
  - Remove `body::before` (noise), `.store-card` and `.product-gallery`.
  - Add the `.announcement-ticker*` styles: track animation 30s, paused under `prefers-reduced-motion`.
- [ ] **Step 5: Verify.** Run the tests and `pnpm --filter @workspace/voltura-center typecheck`. Expected: PASS and exit 0.
- [ ] **Step 6: Check for stray colors.** Command: `grep -rnoE "#[0-9a-fA-F]{3,6}\b|(bg|text|border)-(white|black|emerald|red|gray)" src --include=*.tsx | grep -v "pages/admin\|components/ui"`. Expected: only `#25D366`. Replace `text-emerald-*` and `bg-white` with tokens.
- [ ] **Step 7: Commit.** Message: `feat(theme): Cairo, ink shades, card shadows, dark mode toggle`.

### Task 5: Product card and section header

**Files:**
- Create: `artifacts/voltura-center/src/components/section-header.tsx`
- Create: `artifacts/voltura-center/src/lib/product-badges.ts`
- Modify: `artifacts/voltura-center/src/components/product-card.tsx`
- Create: `artifacts/voltura-center/tests/product-card.test.tsx`

**Interfaces:**
- Produces: `SectionHeader({ eyebrow: string; title: string; href?: string; linkLabel?: string; id?: string })`. It renders an `h2` at 30/900 (24 on mobile), an eyebrow at 12/700 in `text-accent-ink`, a 48×4 `bg-accent-ink` underline (`bg-primary` in dark mode), and the link "عرض الكل" with an arrow.
- Produces: `productBadges(p: Pick<Product,'price'|'basePrice'|'trending'|'stock'>): { discount: number|null; trending: boolean; limited: boolean; soldOut: boolean }`. Here `discount = basePrice > price ? Math.round((basePrice-price)/basePrice*100) : null`, `limited = stock>=1 && stock<=3`, and `soldOut = stock<=0`.
- `ProductCard` and `ProductGrid` keep their props and test ids.

- [ ] **Step 1: Write failing tests.**
  - `productBadges`:
    - `{price:315,basePrice:350}` → `discount === 10`.
    - stock 3 → `limited` is true; stock 4 → false; stock 0 → `soldOut` is true and `limited` is false.
  - Render `ProductCard` with stock 2, wrapping it in the existing providers the same way `tests/catalog-regressions.test.tsx` does:
    - The text contains "كمية محدودة".
    - `/\b2\b/` does not appear outside the price elements.
  - With stock 0, the "نفد المخزون" button is disabled.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Implement the card layout** from the spec section "بطاقة المنتج":
  - Square image on `bg-muted`, `object-contain p-4`.
  - Badges stacked at the bottom start of the image.
  - Brand in 12px muted, name 14/700 clamped to 2 lines, price 18/900 with the old price struck through in `text-muted-foreground`.
  - Row: "أضف للسلة" (`btnPrimary`, flex-1) plus a 44px outlined "عرض المنتج" link with the `Eye` icon.
  - Card: `rounded-xl border bg-card shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]`.
- [ ] **Step 4: Run the tests and typecheck.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(card): reference-style product card with limited/sold-out badges`.

### Task 6: Header and footer

**Files:**
- Modify: `artifacts/voltura-center/src/components/shell.tsx`

**Interfaces:**
- Consumes: `useTheme` (Task 4).
- `Brand`, `WhatsAppFloat`, `Shell` and `PageTitle` keep their exports. `PageTitle` restyles to the `SectionHeader` typography.

- [ ] **Step 1: Desktop header (`md:` and up).**
  - Thin top link row with: الرئيسية, المتجر, تتبع الطلب.
  - Main row with: Brand; a search form (`role="search"`) whose input `name="q"` submits to `/store?q=` via `navigate`; a theme button (`Moon`/`Sun`, `aria-label` "تبديل الوضع الداكن"); the track link; the cart with its count; and a primary "المتجر" button.
- [ ] **Step 2: Mobile header.**
  - Row: Brand, cart, and the existing hamburger with its existing drawer logic, restyled to tokens.
  - A full-width search below the row.
  - The theme button goes inside the drawer.
- [ ] **Step 3: Footer.** Use `bg-secondary text-secondary-foreground` and three columns as in the spec. Links: `/store`, `/track`, `/cart`. Keep the existing contact test ids.
- [ ] **Step 4: Run the existing tests and typecheck.** Command: `pnpm --filter @workspace/voltura-center test && pnpm --filter @workspace/voltura-center typecheck`. Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(shell): reference-style header with search and theme toggle, new footer`.

### Task 7: Home page and store brand param

**Files:**
- Create: `artifacts/voltura-center/src/components/home/hero-slider.tsx`
- Create: `artifacts/voltura-center/src/components/home/category-tiles.tsx`
- Create: `artifacts/voltura-center/src/components/home/brand-strip.tsx`
- Create: `artifacts/voltura-center/src/components/home/trust-grid.tsx`
- Modify: `artifacts/voltura-center/src/pages/home.tsx`
- Modify: `artifacts/voltura-center/src/pages/store.tsx:21-25` (read `brand` into `brandIds`)
- Create: `artifacts/voltura-center/tests/home.test.tsx`

**Interfaces:**
- Consumes: `useListHeroSlides`, `useListBrands` (with `logoUrl`), `useListCategories`, `useListProducts`, `useListAnnouncements`, `SectionHeader`, `ProductGrid`, and `AnnouncementTicker`.
- Produces: `pickOffers(items: Product[], n = 8): Product[]`, exported from `home.tsx`. It returns items with `basePrice > price`, keeping the original order.

- [ ] **Step 1: Write failing tests.**
  - `pickOffers` keeps only the discounted items and caps the result at 8.
  - Render `Home` with a mocked API: zero slides shows the fallback heading "طوّر"; zero discounted products means no "العروض" heading; zero brands means no "الماركات لدينا"; `data-testid="section-trending"` and `section-staff-picks` exist.
  - `StorePage` with `?brand=7` calls `listProducts` with `brandIds: ['7']`.
- [ ] **Step 2: Run the tests.** Expected: FAIL.
- [ ] **Step 3: Build the sections.**
  - Section order and copy follow the spec section "الصفحة الرئيسية".
  - `HeroSlider`: embla with `{ direction: 'rtl', loop: true }`, 6s autoplay via `setInterval` that stops on hover, focus, and reduced motion; arrows and dots; aspect `4/3 md:2/1`.
  - `CategoryTiles`: on desktop, a vertical column of the first 4 categories plus "كل الأقسام"; on mobile, a horizontal scrolling row of all categories.
  - `BrandStrip`: horizontal scroll-snap with arrow buttons on `md:`; logo `h-12 object-contain` with the name below.
  - `TrustGrid`: 4 items with the current Voltura copy.
- [ ] **Step 4: Run the tests and typecheck.** Expected: PASS.
- [ ] **Step 5: Commit.** Message: `feat(home): reference layout with slider, offers, brands, trust grid`.

### Task 8: Admin hero page and brand logo field

**Files:**
- Modify: `artifacts/voltura-center/src/pages/admin.tsx` (new `AdminHeroPage`; logo field in `AdminBrandsPage`)
- Modify: `artifacts/voltura-center/src/components/admin/admin-gate.tsx:~19` (nav item `{ href: '/admin/hero', icon: Images, ar: 'البانر', id: 'hero' }`)
- Modify: `artifacts/voltura-center/src/App.tsx` (route `/admin/hero`)

**Interfaces:**
- Consumes: the Task 2 hooks (`useListAdminHeroSlides`, `useCreateHeroSlide`, `useUpdateHeroSlide`, `useDeleteHeroSlide`), `ImageUploadField({ value, onChange, onBusy })`, and `invalidateAll`. Extend `invalidateAll` with `getListHeroSlidesQueryKey()` and `getListAdminHeroSlidesQueryKey()`.

- [ ] **Step 1: Build `AdminHeroPage`.**
  - Same structure as `AdminAnnouncementsPage`, with fields for image, Arabic title, subtitle, button label, link, active, and order.
  - Show the server's error message on save.
- [ ] **Step 2: Add the brand logo.** `SimpleCrud` gets an optional `extra?: (row, set) => ReactNode` slot, used to render `ImageUploadField` for `logoUrl`.
- [ ] **Step 3: Typecheck and test.** Command: `pnpm --filter @workspace/voltura-center typecheck && pnpm --filter @workspace/voltura-center test`. Expected: PASS.
- [ ] **Step 4: Commit.** Message: `feat(admin): manage hero slides and brand logos`.

### Task 9: Verification and handover

**Files:**
- Modify: `.agents/memory/storefront-redesign-boundaries.md` (replace "restore previous look" with the reference-redesign boundaries and the "كمية محدودة" rule)

- [ ] **Step 1: Full checks.** Command: `pnpm run typecheck` (root), `pnpm --filter @workspace/voltura-center test`, plus the pricing and hero tests. Expected: all green. Record any suite that needs the live DB and was not run.
- [ ] **Step 2: Visual check.**
  - Run `vite build && vite preview` with a stub API (Playwright `page.route('**/api/**')` returning fixtures).
  - Take screenshots at 390px and 1440px, light and dark, of `/`, `/store`, `/product/1` and `/cart`.
  - Expected: no horizontal scroll (`scrollWidth <= innerWidth`), and RTL alignment is correct.
- [ ] **Step 3: Contrast check.** A script computes the ratios for the token pairs in the spec table. Expected: every pair is ≥ 4.5.
- [ ] **Step 4: Commit and push.** Message: `docs(memory): reference redesign boundaries`.
