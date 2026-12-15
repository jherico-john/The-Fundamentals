-- ══════════════════════════════════════════════════════════════════════════════
-- MINISTRY CHECKOUT v7 — Supabase migration (v6 → v7)  ·  product curriculum rebrand
-- Run in: Supabase Dashboard → SQL Editor → New Query → Paste → Run
--
-- SAFE BY DESIGN
--   • NO tables, columns, constraints or indexes are dropped, renamed or recreated.
--   • NO historical row is overwritten. Old purchases keep product_slug / product_name
--     exactly as they were ('lifegroup', 'encounter', 'sol', 'pre-encounter',
--     'post-encounter', 'bundle'). The app resolves those through its LEGACY registry.
--   • Fully IDEMPOTENT — running it twice changes nothing the second time.
--
-- WHY IS THERE SO LITTLE HERE?
--   product_slug / product_name are free text (no CHECK, no FK) on verified_purchases,
--   used_receipts and ad_touches, so the three new product slugs need no DDL:
--       new-believers-curriculum          ₱597   (replaces Lifegroup)
--       maturing-believers-curriculum     ₱797   (replaces Encounter)
--       multiplying-believers-curriculum  ₱997   (replaces SOL 1, 2 & 3)
--       fundamentals                      unchanged
-- ══════════════════════════════════════════════════════════════════════════════

-- ── 1. Back-fill product_slug ONLY where it is NULL and the name is a v7 product ──
-- (App-created rows always carry a slug; this only covers manual / imported rows.)
-- Rows that already have a slug — including every historical one — are never touched.
update verified_purchases set product_slug = case
    when product_name ilike '%new believers%'       then 'new-believers-curriculum'
    when product_name ilike '%maturing believers%'  then 'maturing-believers-curriculum'
    when product_name ilike '%multiplying believers%' then 'multiplying-believers-curriculum'
    else product_slug end
  where product_slug is null;

-- ── 2. Documentation of the valid slug values ─────────────────────────────────────
comment on column verified_purchases.product_slug is
  'ACTIVE: fundamentals, new-believers-curriculum, maturing-believers-curriculum, multiplying-believers-curriculum. '
  'LEGACY (discontinued v7, history only — never delete): lifegroup, encounter, sol, pre-encounter, post-encounter, bundle.';

-- ══════════════════════════════════════════════════════════════════════════════
-- READ-ONLY INTEGRITY CHECKS (optional — run after the migration, they change nothing)
-- ══════════════════════════════════════════════════════════════════════════════
-- A) Historical purchases are intact — counts per slug (legacy slugs must still be here):
--    select product_slug, count(*) as sales, coalesce(sum(amount),0) as revenue
--      from verified_purchases group by product_slug order by sales desc;
--
-- B) No purchase is orphaned from its customer:
--    select count(*) as orphans from verified_purchases p
--      where p.customer_id is not null
--        and not exists (select 1 from customers c where c.id = p.customer_id);
--
-- C) Rows with an unrecognised slug (expect 0 rows):
--    select id, product_slug, product_name from verified_purchases
--      where product_slug is not null and product_slug not in (
--        'fundamentals','new-believers-curriculum','maturing-believers-curriculum','multiplying-believers-curriculum',
--        'lifegroup','encounter','sol','pre-encounter','post-encounter','bundle');
