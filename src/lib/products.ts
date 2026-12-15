// src/lib/products.ts — v7
// ─────────────────────────────────────────────────────────────────────────────
// Central product registry — single source of truth for every product.
// Every page, component and API route reads from here.
//
// v5 changes:
//   • SUNYL is retired as a separate product. It is the SAME product as
//     Lifegroup Essentials, so `sunyl` is now a legacy ALIAS of `lifegroup`
//     (old links, cookies and env vars keep working).
//   • Added: Post-encounter (697), SOL (1997), All-in-one Bundle (sample 2997).
//   • Env reads use LITERAL `process.env.NEXT_PUBLIC_…` so Next can inline them
//     in client bundles (dynamic process.env[key] is NOT inlined client-side).
//
// v6 changes:
//   • Post-Encounter 497, SOL 1, 2 & 3 (Lesson 1–11 · 2–11 · 3–11) 1597.
//   • ONE redirect after payment: the funnel Thank You page. The MediaFire file
//     links are discontinued (kept commented out in the .env templates) — the
//     download links now live on the Thank You page itself.
//   • Thank You page URL can be set server-side only (DOWNLOAD_PAGE_URL_<SLUG>)
//     so it is not shipped in the browser bundle; NEXT_PUBLIC_DOWNLOAD_PAGE_URL_*
//     still works as a fallback.
//
// v7 changes (product curriculum rebranding — see v7_update.md):
//   • Lifegroup, Pre-Encounter, Encounter, Post-Encounter, SOL 1-2-3 and the
//     All-in-One Bundle are DISCONTINUED (copyright conflict with international
//     G12 materials). They are no longer sold. Their entries are kept below as
//     `status: 'legacy'` so historical purchases, purchase cookies, download
//     links and dashboard rows keep resolving — nothing is deleted.
//   • New active catalog (own original curricula):
//       Stage 1  New Believers Curriculum        ₱597  (replaces Lifegroup)
//       Stage 2  Maturing Believers Curriculum   ₱797  (replaces Encounter)
//       Stage 3  Multiplying Believers Curriculum ₱997 (replaces SOL 1, 2 & 3)
//     16 Fundamentals of Truth is an independent product and is UNCHANGED.
//   • The new products read ONLY their own env names (…_NEW_BELIEVERS_…, etc.)
//     for price, so stale old-product prices in an existing .env can never leak
//     into them. Thank-You-page URLs fall back to the existing *_LIFEGROUP /
//     *_ENCOUNTER / *_SOL variables, so the already-configured Systeme.io pages
//     (509465cd / fe6336c4 / 7d4bc249) keep working with no .env change.
//   • PRODUCTS = active storefront catalog. LEGACY_PRODUCTS = discontinued.
//     getProductBySlug() looks in both (history); getActiveProductBySlug() is
//     what any PURCHASE path must use.
//
// To add a product: add its env vars, add one entry below, create a page that
// uses ProductPageTemplate, and add its file env key in FILE_ENV below.
// ─────────────────────────────────────────────────────────────────────────────

export type ActiveSlug =
  | 'fundamentals'
  | 'new-believers-curriculum'
  | 'maturing-believers-curriculum'
  | 'multiplying-believers-curriculum';

/** Discontinued in v7. Kept ONLY so historical records and cookies still resolve. */
export type LegacySlug =
  | 'pre-encounter' | 'lifegroup' | 'encounter' | 'post-encounter' | 'sol' | 'bundle';

export type ProductSlug = ActiveSlug | LegacySlug;

export interface ProductMeta {
  slug: ProductSlug;
  /** 'active' = sold on the storefront. 'legacy' = discontinued, history only. */
  status: 'active' | 'legacy';
  name: string;
  shortName: string;
  path: string;
  affiliateLink: string;
  /** Catalog price shown in the UI and sent to ad pixels (never the threshold) */
  price: number;
  /** "Was" price used for the strike-through (equal to price ⇒ no strike-through) */
  originalPrice: number;
  lessons: number;
  tagline: string;
  /** v7: curriculum stage (1–3) for the three new curricula */
  stage?: 1 | 2 | 3;
  /** v7: concise checkout-page description (single source for product pages) */
  description?: string;
  /** Legacy products: the active product that replaced them (used for redirects/docs) */
  successor?: ActiveSlug;
  /** Slugs unlocked by buying this product (legacy bundle → every product it contained) */
  includes?: ProductSlug[];
}

function num(v: string | undefined, fallback: number): number {
  const n = parseInt(v || '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// Legacy SUNYL env vars still work as a fallback for the (discontinued) Lifegroup record.
const LIFEGROUP_PRICE = num(
  process.env.NEXT_PUBLIC_PRODUCT_LIFEGROUP_PRICE || process.env.NEXT_PUBLIC_PRODUCT_SUNYL_PRICE, 397);

// Legacy prices — historical display only (the legacy products cannot be bought).
const L = {
  'pre-encounter':  num(process.env.NEXT_PUBLIC_PRODUCT_PRE_ENCOUNTER_PRICE, 297),
  lifegroup:        LIFEGROUP_PRICE,
  encounter:        num(process.env.NEXT_PUBLIC_PRODUCT_ENCOUNTER_PRICE, 997),
  'post-encounter': num(process.env.NEXT_PUBLIC_PRODUCT_POST_ENCOUNTER_PRICE, 497),
  sol:              num(process.env.NEXT_PUBLIC_PRODUCT_SOL_PRICE, 1597),
};

// Active prices. The v7 curricula read ONLY their own env names — never the old
// LIFEGROUP / ENCOUNTER / SOL price variables that may still sit in an existing .env.
const P = {
  fundamentals:                    num(process.env.NEXT_PUBLIC_PRODUCT_FUNDAMENTALS_PRICE, 597),
  'new-believers-curriculum':      num(process.env.NEXT_PUBLIC_PRODUCT_NEW_BELIEVERS_PRICE, 597),
  'maturing-believers-curriculum': num(process.env.NEXT_PUBLIC_PRODUCT_MATURING_BELIEVERS_PRICE, 797),
  'multiplying-believers-curriculum': num(process.env.NEXT_PUBLIC_PRODUCT_MULTIPLYING_BELIEVERS_PRICE, 997),
};

// Used as the affiliate-link fallback when no Systeme.io preview link is configured.
const SITE = process.env.NEXT_PUBLIC_SITE_URL || 'https://jherico-john-ministry.onrender.com';

// Legacy bundle record (discontinued): price/“was” price kept for history.
const LEGACY_INDIVIDUAL_TOTAL = P.fundamentals + Object.values(L).reduce((a, b) => a + b, 0);
const LEGACY_BUNDLE_PRICE = num(process.env.NEXT_PUBLIC_PRODUCT_BUNDLE_PRICE, 2997);

/** ACTIVE storefront catalog — the only products that can be viewed and bought. */
export const PRODUCTS: ProductMeta[] = [
  {
    slug: 'fundamentals', status: 'active', name: 'The Fundamentals', shortName: 'Fundamentals',
    path: '/checkout',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_FUNDAMENTALS || 'https://jhericojohnbalasa.systeme.io/069be7f8',
    price: P.fundamentals, originalPrice: 997, lessons: 16,
    tagline: '16 Core Christian Truths — ready-to-teach PPT sessions',
  },
  {
    slug: 'new-believers-curriculum', status: 'active', stage: 1,
    name: 'New Believers Curriculum', shortName: 'New Believers',
    path: '/products/new-believers-curriculum',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_NEW_BELIEVERS
      || process.env.NEXT_PUBLIC_AFFILIATE_LINK_LIFEGROUP
      || `${SITE}/products/new-believers-curriculum`,
    price: P['new-believers-curriculum'], originalPrice: P['new-believers-curriculum'], lessons: 0,
    tagline: 'Stage 1 — Establishing the Foundations of Faith',
    description:
      'A complete discipleship curriculum that walks seekers, guests and new believers through the heart of the Christian faith. '
      + 'Each lesson lays a biblical foundation, explains the core doctrines in clear language, and guides learners into a growing, personal relationship with God.',
  },
  {
    slug: 'maturing-believers-curriculum', status: 'active', stage: 2,
    name: 'Maturing Believers Curriculum', shortName: 'Maturing Believers',
    path: '/products/maturing-believers-curriculum',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_MATURING_BELIEVERS
      || process.env.NEXT_PUBLIC_AFFILIATE_LINK_ENCOUNTER
      || `${SITE}/products/maturing-believers-curriculum`,
    price: P['maturing-believers-curriculum'], originalPrice: P['maturing-believers-curriculum'], lessons: 0,
    tagline: 'Stage 2 — Developing Christlike Character and Spiritual Maturity',
    description:
      'Built for believers who have laid their foundation and are ready to go further. This curriculum shapes Christlike character, '
      + 'draws learners into deeper intimacy with God, and leads them through genuine repentance, restoration and healing toward lasting spiritual maturity.',
  },
  {
    slug: 'multiplying-believers-curriculum', status: 'active', stage: 3,
    name: 'Multiplying Believers Curriculum', shortName: 'Multiplying Believers',
    path: '/products/multiplying-believers-curriculum',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_MULTIPLYING_BELIEVERS
      || process.env.NEXT_PUBLIC_AFFILIATE_LINK_SOL
      || `${SITE}/products/multiplying-believers-curriculum`,
    price: P['multiplying-believers-curriculum'], originalPrice: P['multiplying-believers-curriculum'], lessons: 0,
    tagline: 'Stage 3 — Equipping, Shepherding, and Multiplying Believers',
    description:
      'For believers ready to move from personal growth to leading others. Lessons equip learners to share the Gospel, shepherd people with care, '
      + 'build leadership skills, and raise and train disciples who will in turn multiply more leaders.',
  },
];

/**
 * DISCONTINUED products (v7). Never shown on the storefront and never purchasable.
 * They stay resolvable so old purchase rows, cookies and account history keep working.
 */
export const LEGACY_PRODUCTS: ProductMeta[] = [
  {
    slug: 'pre-encounter', status: 'legacy', name: 'Pre-Encounter', shortName: 'Pre-Encounter',
    path: '/products/pre-encounter',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_PRE_ENCOUNTER || 'https://jhericojohnbalasa.systeme.io/19020584',
    price: L['pre-encounter'], originalPrice: 597, lessons: 6,
    tagline: 'Discontinued',
  },
  {
    slug: 'lifegroup', status: 'legacy', successor: 'new-believers-curriculum',
    name: 'Lifegroup Essentials', shortName: 'Lifegroup',
    path: '/products/lifegroup',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_LIFEGROUP || 'https://jhericojohnbalasa.systeme.io/509465cd',
    price: L.lifegroup, originalPrice: 797, lessons: 12,
    tagline: 'Discontinued — replaced by the New Believers Curriculum',
  },
  {
    slug: 'encounter', status: 'legacy', successor: 'maturing-believers-curriculum',
    name: 'Encounter', shortName: 'Encounter',
    path: '/products/encounter',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_ENCOUNTER || 'https://jhericojohnbalasa.systeme.io/fe6336c4',
    price: L.encounter, originalPrice: 1997, lessons: 8,
    tagline: 'Discontinued — replaced by the Maturing Believers Curriculum',
  },
  {
    slug: 'post-encounter', status: 'legacy', name: 'Post-Encounter', shortName: 'Post-Encounter',
    path: '/products/post-encounter',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_POST_ENCOUNTER || 'https://jhericojohnbalasa.systeme.io/cd76680e',
    price: L['post-encounter'], originalPrice: 1397, lessons: 6,
    tagline: 'Discontinued',
  },
  {
    slug: 'sol', status: 'legacy', successor: 'multiplying-believers-curriculum',
    name: 'SOL 1, 2 & 3', shortName: 'SOL',
    path: '/products/sol',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_SOL || 'https://jhericojohnbalasa.systeme.io/7d4bc249',
    price: L.sol, originalPrice: 3997, lessons: 0,
    tagline: 'Discontinued — replaced by the Multiplying Believers Curriculum',
  },
  {
    slug: 'bundle', status: 'legacy', name: 'Complete Ministry Bundle', shortName: 'All-in-One Bundle',
    path: '/products/bundle',
    affiliateLink: process.env.NEXT_PUBLIC_AFFILIATE_LINK_BUNDLE || 'https://jhericojohnbalasa.systeme.io/bundle-truth',
    price: LEGACY_BUNDLE_PRICE, originalPrice: LEGACY_INDIVIDUAL_TOTAL, lessons: 0,
    tagline: 'Discontinued',
    // What a historical bundle purchase unlocked (the bundle is no longer sold).
    includes: ['fundamentals', 'pre-encounter', 'lifegroup', 'encounter', 'post-encounter', 'sol'],
  },
];

/** Every product ever sold — for HISTORICAL lookups only (purchase history, cookies, tokens). */
export const ALL_PRODUCTS: ProductMeta[] = [...PRODUCTS, ...LEGACY_PRODUCTS];

/** Legacy slugs that now resolve to a current/legacy product. */
export const SLUG_ALIASES: Record<string, ProductSlug> = { sunyl: 'lifegroup' };

/** Resolve any known slug (active OR legacy) — use for history, cookies, download pages. */
export function resolveSlug(slug: string): ProductSlug | null {
  const s = SLUG_ALIASES[slug] || slug;
  return ALL_PRODUCTS.some(p => p.slug === s) ? (s as ProductSlug) : null;
}

/** Look up any known product, including discontinued ones (history only). */
export function getProductBySlug(slug: string): ProductMeta | undefined {
  const s = resolveSlug(slug);
  return s ? ALL_PRODUCTS.find(p => p.slug === s) : undefined;
}

/** Look up a product that is currently SOLD. Every purchase path must use this. */
export function getActiveProductBySlug(slug: string): ProductMeta | undefined {
  const p = getProductBySlug(slug);
  return p && p.status === 'active' ? p : undefined;
}

export function isActiveSlug(slug: string): slug is ActiveSlug {
  return !!getActiveProductBySlug(slug);
}

/** Every ACTIVE product EXCEPT `excludeSlug` (for affiliate cards / cross-links). */
export function getOtherProducts(excludeSlug: string): ProductMeta[] {
  const ex = resolveSlug(excludeSlug) || excludeSlug;
  return PRODUCTS.filter(p => p.slug !== ex);
}

/** Every ACTIVE product (Fundamentals + the three curricula). */
export function getIndividualProducts(): ProductMeta[] {
  return PRODUCTS;
}

// ── Server-side env keys (thank-you page + legacy file links) ────────────────
// Server routes read these dynamically, which is fine (not client-inlined).
// `file` = DISCONTINUED MediaFire direct-download links. They are no longer used
// by any route (v6: single redirect to the Thank You page). Kept only so the
// links can be re-enabled later without touching the registry.
//
// v7: the three curricula check their own *_NEW_BELIEVERS / *_MATURING_BELIEVERS /
// *_MULTIPLYING_BELIEVERS variables first, then fall back to the pre-existing
// *_LIFEGROUP / *_ENCOUNTER / *_SOL variables — which already hold the Systeme.io
// Thank You pages that must not change (509465cd / fe6336c4 / 7d4bc249).
export const FILE_ENV: Record<ProductSlug, { file: string[]; page: string[] }> = {
  'fundamentals':   { file: ['PRODUCT_FILE_URL_FUNDAMENTALS'],   page: ['DOWNLOAD_PAGE_URL_FUNDAMENTALS', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_FUNDAMENTALS'] },
  'new-believers-curriculum': {
    file: ['PRODUCT_FILE_URL_NEW_BELIEVERS'],
    page: ['DOWNLOAD_PAGE_URL_NEW_BELIEVERS', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_NEW_BELIEVERS',
           'DOWNLOAD_PAGE_URL_LIFEGROUP', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_LIFEGROUP'] },
  'maturing-believers-curriculum': {
    file: ['PRODUCT_FILE_URL_MATURING_BELIEVERS'],
    page: ['DOWNLOAD_PAGE_URL_MATURING_BELIEVERS', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_MATURING_BELIEVERS',
           'DOWNLOAD_PAGE_URL_ENCOUNTER', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_ENCOUNTER'] },
  'multiplying-believers-curriculum': {
    file: ['PRODUCT_FILE_URL_MULTIPLYING_BELIEVERS'],
    page: ['DOWNLOAD_PAGE_URL_MULTIPLYING_BELIEVERS', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_MULTIPLYING_BELIEVERS',
           'DOWNLOAD_PAGE_URL_SOL', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_SOL'] },
  // ── legacy (discontinued) — kept so historical purchases still resolve ──
  'pre-encounter':  { file: ['PRODUCT_FILE_URL_PRE_ENCOUNTER'],  page: ['DOWNLOAD_PAGE_URL_PRE_ENCOUNTER', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_PRE_ENCOUNTER'] },
  // SUNYL env vars remain as fallbacks so the existing Mediafire link keeps working
  'lifegroup':      { file: ['PRODUCT_FILE_URL_LIFEGROUP', 'PRODUCT_FILE_URL_SUNYL'],
                      page: ['DOWNLOAD_PAGE_URL_LIFEGROUP', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_LIFEGROUP', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_SUNYL'] },
  'encounter':      { file: ['PRODUCT_FILE_URL_ENCOUNTER'],      page: ['DOWNLOAD_PAGE_URL_ENCOUNTER', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_ENCOUNTER'] },
  'post-encounter': { file: ['PRODUCT_FILE_URL_POST_ENCOUNTER'], page: ['DOWNLOAD_PAGE_URL_POST_ENCOUNTER', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_POST_ENCOUNTER'] },
  'sol':            { file: ['PRODUCT_FILE_URL_SOL'],            page: ['DOWNLOAD_PAGE_URL_SOL', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_SOL'] },
  'bundle':         { file: ['PRODUCT_FILE_URL_BUNDLE'],         page: ['DOWNLOAD_PAGE_URL_BUNDLE', 'NEXT_PUBLIC_DOWNLOAD_PAGE_URL_BUNDLE'] },
};

function firstEnv(keys: string[]): string {
  for (const k of keys) {
    const v = process.env[k];
    if (v && !v.startsWith('PASTE_')) return v;
  }
  return '';
}

/** @deprecated v6 — direct MediaFire redirect is discontinued; not called by any route. */
export function getFileUrl(slug: ProductSlug): string { return firstEnv(FILE_ENV[slug].file); }
export function getDownloadPageUrl(slug: ProductSlug): string {
  return firstEnv(FILE_ENV[slug].page) || firstEnv(FILE_ENV.fundamentals.page);
}

/**
 * Server-side price lookup (catalog price of a product that is currently SOLD).
 * Used by receipt verification so the browser can never dictate the price.
 * Returns null for unknown AND for discontinued products.
 */
export function getCatalogPrice(slug: string): number | null {
  const p = getActiveProductBySlug(slug);
  return p ? p.price : null;
}

/** Every product slug a purchase of `slug` unlocks (legacy bundle → all it held; else itself). */
export function getUnlockedSlugs(slug: string): ProductSlug[] {
  const p = getProductBySlug(slug);
  if (!p) return [];
  return p.includes ? [...p.includes, p.slug] : [p.slug];
}
