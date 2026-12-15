'use client';
// Client-side "has this device already bought?" helper (reads the tf_buyer cookie
// that /api/verify-receipt sets). Used by all three ad engines so past buyers
// are not counted as fresh prospects and are excluded from remarketing → saves
// ad spend. The cookie is only a hint for ad logic; downloads are still
// protected server-side by signed tokens.
import { getIndividualProducts, getProductBySlug, resolveSlug } from './products';

export function getBuyerSlugs(): string[] {
  if (typeof document === 'undefined') return [];
  const m = document.cookie.match(/(?:^|;\s*)tf_buyer=([^;]+)/);
  if (!m) return [];
  try {
    const b64 = decodeURIComponent(m[1]).split('.')[0].replace(/-/g, '+').replace(/_/g, '/');
    const json = JSON.parse(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)));
    return Array.isArray(json.s) ? json.s : [];
  } catch { return []; }
}

/**
 * The buyer cookie lists the slugs this device bought. Expand it with whatever a
 * purchase unlocked: a HISTORICAL bundle purchase covers the products the bundle
 * contained (Fundamentals + the discontinued packs) — NOT the v7 curricula, which
 * are different products and still need to be advertised to that buyer.
 */
function ownedSet(): Set<string> {
  const out = new Set<string>();
  for (const raw of getBuyerSlugs()) {
    const slug = resolveSlug(raw) || raw;      // legacy alias 'sunyl' → 'lifegroup'
    out.add(slug);
    getProductBySlug(slug)?.includes?.forEach(i => out.add(i));
  }
  return out;
}

export function hasBought(slug: string): boolean {
  return ownedSet().has(resolveSlug(slug) || slug);
}

/** Bought every ACTIVE product → nothing left to advertise. */
export function boughtEverything(): boolean {
  const s = ownedSet();
  return getIndividualProducts().every(p => s.has(p.slug));
}
