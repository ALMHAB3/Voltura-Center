---
name: Storefront visual and stock-display boundaries
description: User-stated visual scope and customer stock-quantity privacy for the Voltura storefront.
---

- Exclude account registration, wishlist, currency switching and gift-related features from the storefront.
- Keep the customer-facing storefront Arabic-only; retain English product model names when they are catalog data.
- Keep the hamburger menu (mobile) with store and order-tracking links; do not show a fixed bottom navigation bar.
- Do not show a link or button to the admin dashboard in the public storefront; keep direct admin access available.
- The storefront follows the reference-store layout (Nov 2026 redesign): header with search and dark-mode toggle, admin-managed hero slider beside category tiles, announcement ticker, offers, trending, brand strip with admin-uploaded logos, staff picks, trust grid, footer. Spec: docs/superpowers/specs/2026-11-20-storefront-redesign-design.md.
- Colors come only from the CSS variables in artifacts/voltura-center/src/index.css (lime #C1FA05, ink #111427, orange #F65C2C, cream backgrounds). Only lighter/darker shades of these may be added (e.g. --accent-ink, --primary-ink). Text on orange or lime uses the ink color.
- Never show shoppers the exact stock quantity: show "كمية محدودة" for 1–3 items and "نفد المخزون" at 0; keep counts for staff and purchase validation.
- No customer reviews or star ratings until real review data exists (owner decision); never show invented reviews.
- Discounted prices round up to the next multiple of 5 LYD; if that would erase the discount, round down instead (shared SQL in artifacts/api-server/src/lib/pricing.ts). Badges show the effective discount after rounding.

**Why:** The user asked to adopt the reference store's design system while keeping Voltura's colors, product details, filters, Arabic-only UI and no public admin button; exact stock counts must remain hidden from shoppers.

**How to apply:** Build new storefront UI from the shared tokens, SectionHeader and ProductCard; keep the hamburger menu and store/tracking links; omit bottom navigation, public admin shortcuts, registration, reviews and gift features.
