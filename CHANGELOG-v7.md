# Ministry Checkout — v6 → v7 (Product curriculum rebrand & system migration)

Status: **built, type-checked, production-built, tested. NOT packaged** (per project rules: say "release" to get the ZIP).

Lifegroup, Pre-Encounter, Encounter, Post-Encounter, SOL 1-2-3 (and the All-in-One Bundle) are discontinued.
They are replaced by three original curricula. **16 Fundamentals of Truth is unchanged.**

| Product | Stage | Price | Route | Replaces | Thank You page (unchanged) |
|---|---|---:|---|---|---|
| New Believers Curriculum | 1 | ₱597 | `/products/new-believers-curriculum` | Lifegroup | `509465cd` |
| Maturing Believers Curriculum | 2 | ₱797 | `/products/maturing-believers-curriculum` | Encounter | `fe6336c4` |
| Multiplying Believers Curriculum | 3 | ₱997 | `/products/multiplying-believers-curriculum` | SOL 1, 2 & 3 | `7d4bc249` |
| 16 Fundamentals of Truth | — | ₱597 | `/checkout` | — (independent) | `069be7f8` |

## Requirement → implementation map
| Spec § | Where |
|---|---|
| 4 / 13 Catalog + single registry | `src/lib/products.ts` — `PRODUCTS` (active), `LEGACY_PRODUCTS` (history), `getActiveProductBySlug()` for every purchase path. No second registry. |
| 5 Descriptions | Registry `description` + `tagline` (new wording, concise). Pages read them from the registry. |
| 7 Routes | Folders moved: `lifegroup→new-believers-curriculum`, `encounter→maturing-believers-curriculum`, `sol→multiplying-believers-curriculum`. `next.config.js` redirects (single hop, query string kept). |
| 3 Rule 3 Backward compatibility | Legacy slugs still resolve for purchase cookies, account history, download pages, dashboard rows; `sunyl` alias kept; historical bundle still unlocks what it held — never a v7 curriculum. |
| 8 Checkout / verification | `verify-receipt` now uses `getActiveProductBySlug` (server decides product + price). Discontinued slug → `410 PRODUCT_DISCONTINUED` before OCR. Verification logic itself is unchanged. |
| 9 Thank You pages | Resolved from existing `DOWNLOAD_PAGE_URL_LIFEGROUP/_ENCOUNTER/_SOL` via fallback chain; optional new `…_NEW/MATURING/MULTIPLYING_BELIEVERS` names take priority if you set them. No path generated or renamed; `.env.local` untouched. |
| 10 OCR | `eng.traineddata` byte-identical (SHA-256 checked). Parser/verifier untouched; 597/797/997 windows covered by tests. |
| 11 Pixels / Google Ads | No change to Meta / TikTok / Google integrations. New slugs flow in as content id / item id; Purchase fires only after server verification, with the catalog price. `GoogleTag` buyer-suppression list now derived from the registry. |
| 12 Supabase | No schema change needed (`product_slug` is free text). `supabase/schema-v7.sql`: idempotent, non-destructive, fills only NULL slugs. |
| 6 Fundamentals | Not touched (slug, route, price, Thank You page asserted by tests). |

## Files
**Created:** `src/app/products/{new,maturing,multiplying}-believers-curriculum/page.tsx`, `supabase/schema-v7.sql`, `tests/v7.test.ts`, `CHANGELOG-v7.md`
**Modified:** `src/lib/{products,buyerState,receiptErrors,priceThreshold}.ts`, `src/components/{ProductPageTemplate,GoogleTag,AffiliateSidebar}.tsx`, `src/app/api/{verify-receipt,account/purchases}/route.ts`, `next.config.js`, `package.json` (7.0.0, `test:v7`), `.env.local.example`, `.env.production.example`, `tests/{verify.test.ts,v6.test.ts,e2e.mjs}`
**Removed (justified):** `src/app/products/{lifegroup,encounter,sol,pre-encounter,post-encounter,bundle}` (moved or retired — would duplicate/contradict product identities; redirects cover the URLs) and `public/banner/banner_{lifegroup,encounter,sol,pre-encounter,post-encounter}.png` (artwork carried the discontinued product names). Recoverable from the V6 zip.

## Environment variables
No change required. Optional v7 names are documented at the bottom of both `.env*.example` files. Stale old price variables are ignored by the new products.

## Tests
`npm run test:v7` (unit/integration, no OCR) · `npm run test:v6` · `npm run test:receipts` (real-receipt OCR) · `node tests/e2e.mjs` (HTTP; slow OCR sections can be split with `SKIP=attr,bad` / `SKIP=up,dl`, and needs `RATE_LIMIT_SCALE=10` because it makes >15 uploads from one IP).

## Manual deployment notes
1. Optionally run `supabase/schema-v7.sql` in the Supabase SQL editor (safe to skip; safe to re-run).
2. Add new banner artwork when ready: `public/banner/banner_<slug>.png` and a `coverImage` line in the page.
3. Confirm the Systeme.io funnel pages behind your `*_LIFEGROUP/_ENCOUNTER/_SOL` affiliate links are now the new curricula, or set `NEXT_PUBLIC_AFFILIATE_LINK_*_BELIEVERS`.
