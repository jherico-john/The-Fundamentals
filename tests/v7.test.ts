// v7 migration tests — product curriculum rebrand (Lifegroup/Encounter/SOL → three own curricula).
// No OCR / network needed. Run: npm run test:v7
//
// Covers: active catalog + prices, price-env isolation (stale LIFEGROUP/ENCOUNTER/SOL prices must
// never leak into the new products), Thank-You-page mapping (paths must NOT change), legacy
// records still resolving for history, purchase gate (legacy cannot be bought), redirects,
// no duplicate product pages, buyer/ad suppression logic, migration safety, OCR file integrity.
process.env.DEV_MEMORY_DB = 'true';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

let pass = 0, failN = 0;
const ok = (name: string, cond: boolean, extra = '') => { cond ? pass++ : failN++; console.log(`${cond ? '  ✓' : '  ✗ FAIL'} ${name}${extra ? '  — ' + extra : ''}`); };
const root = path.join(__dirname, '..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf-8');

const NEW = ['new-believers-curriculum', 'maturing-believers-curriculum', 'multiplying-believers-curriculum'] as const;
const LEGACY = ['lifegroup', 'encounter', 'sol', 'pre-encounter', 'post-encounter', 'bundle'] as const;

(async () => {
  // ── Simulate an EXISTING production .env that still carries the OLD product config ──────────
  // (this is exactly what .env.local contains today). Must be set BEFORE the registry is imported
  // because prices are read at module load.
  const env = process.env as Record<string, string | undefined>;
  for (const k of Object.keys(env)) if (/^(NEXT_PUBLIC_)?(PRODUCT|DOWNLOAD_PAGE_URL|AFFILIATE_LINK)/.test(k)) delete env[k];
  Object.assign(env, {
    NEXT_PUBLIC_PRODUCT_FUNDAMENTALS_PRICE: '597',
    NEXT_PUBLIC_PRODUCT_LIFEGROUP_PRICE: '397',
    NEXT_PUBLIC_PRODUCT_ENCOUNTER_PRICE: '997',
    NEXT_PUBLIC_PRODUCT_SOL_PRICE: '1597',
    NEXT_PUBLIC_DOWNLOAD_PAGE_URL_FUNDAMENTALS: 'https://jhericojohnbalasa.systeme.io/069be7f8',
    NEXT_PUBLIC_DOWNLOAD_PAGE_URL_LIFEGROUP: 'https://jhericojohnbalasa.systeme.io/509465cd',
    NEXT_PUBLIC_DOWNLOAD_PAGE_URL_ENCOUNTER: 'https://jhericojohnbalasa.systeme.io/fe6336c4',
    NEXT_PUBLIC_DOWNLOAD_PAGE_URL_SOL: 'https://jhericojohnbalasa.systeme.io/7d4bc249',
  });
  const R = await import('../src/lib/products');

  console.log('\n[active catalog]');
  ok('active slugs = Fundamentals + 3 curricula (nothing else)', R.PRODUCTS.map(p => p.slug).sort().join() === ['fundamentals', ...NEW].sort().join(), R.PRODUCTS.map(p => p.slug).join());
  ok('every PRODUCTS entry is status "active"', R.PRODUCTS.every(p => p.status === 'active'));
  const byName: Record<string, [string, number, number]> = {
    'new-believers-curriculum': ['New Believers Curriculum', 597, 1],
    'maturing-believers-curriculum': ['Maturing Believers Curriculum', 797, 2],
    'multiplying-believers-curriculum': ['Multiplying Believers Curriculum', 997, 3],
  };
  for (const [slug, [name, price, stage]] of Object.entries(byName)) {
    const p = R.getActiveProductBySlug(slug)!;
    ok(`${name} = ₱${price} · Stage ${stage} · route /products/${slug}`, !!p && p.name === name && p.price === price && p.stage === stage && p.path === `/products/${slug}`);
    ok(`${name}: own concise description + stage tagline`, !!p.description && p.description.length > 80 && p.description.length < 400 && p.tagline.startsWith(`Stage ${stage}`));
  }
  ok('NO strike-through / invented discount (originalPrice === price)', NEW.every(s => { const p = R.getProductBySlug(s)!; return p.originalPrice === p.price; }));

  console.log('\n[price env isolation — stale old-product prices must NOT leak]');
  ok('New Believers ignores NEXT_PUBLIC_PRODUCT_LIFEGROUP_PRICE=397 → still ₱597', R.getCatalogPrice('new-believers-curriculum') === 597);
  ok('Maturing ignores …ENCOUNTER_PRICE=997 → ₱797', R.getCatalogPrice('maturing-believers-curriculum') === 797);
  ok('Multiplying ignores …SOL_PRICE=1597 → ₱997', R.getCatalogPrice('multiplying-believers-curriculum') === 997);
  ok('legacy records keep their own historical prices (397 / 997 / 1597)', R.getProductBySlug('lifegroup')!.price === 397 && R.getProductBySlug('encounter')!.price === 997 && R.getProductBySlug('sol')!.price === 1597);

  console.log('\n[16 Fundamentals of Truth — UNCHANGED]');
  { const f = R.getActiveProductBySlug('fundamentals')!;
    ok('slug, name, route, price, tagline all as in V6', f.slug === 'fundamentals' && f.name === 'The Fundamentals' && f.path === '/checkout' && f.price === 597 && f.originalPrice === 997 && f.lessons === 16 && f.tagline === '16 Core Christian Truths — ready-to-teach PPT sessions');
    ok('Fundamentals Thank You page unchanged (069be7f8)', R.getDownloadPageUrl('fundamentals').endsWith('/069be7f8'));
    ok('Fundamentals is not linked to any new curriculum (no successor / includes)', !f.successor && !f.includes && NEW.every(s => R.getProductBySlug(s)!.successor !== 'fundamentals')); }

  console.log('\n[Thank You pages — existing paths must NOT change]');
  ok('New Believers → TY-NEW BELIEVERS …/509465cd', R.getDownloadPageUrl('new-believers-curriculum') === 'https://jhericojohnbalasa.systeme.io/509465cd');
  ok('Maturing Believers → TY-MATURING BELIEVERS …/fe6336c4', R.getDownloadPageUrl('maturing-believers-curriculum') === 'https://jhericojohnbalasa.systeme.io/fe6336c4');
  ok('Multiplying Believers → TY-MULTIPLYING BELIEVERS …/7d4bc249', R.getDownloadPageUrl('multiplying-believers-curriculum') === 'https://jhericojohnbalasa.systeme.io/7d4bc249');
  ok('each curriculum redirects to a DIFFERENT page', new Set(NEW.map(s => R.getDownloadPageUrl(s))).size === 3);
  ok('old env vars are still honoured by the legacy records (nothing deleted)', R.getDownloadPageUrl('lifegroup').endsWith('/509465cd') && R.getDownloadPageUrl('encounter').endsWith('/fe6336c4') && R.getDownloadPageUrl('sol').endsWith('/7d4bc249'));
  env.DOWNLOAD_PAGE_URL_NEW_BELIEVERS = 'https://thanks.example/explicit';
  ok('optional explicit DOWNLOAD_PAGE_URL_NEW_BELIEVERS takes priority', R.getDownloadPageUrl('new-believers-curriculum') === 'https://thanks.example/explicit');
  delete env.DOWNLOAD_PAGE_URL_NEW_BELIEVERS;
  ok('no Thank You path is invented anywhere in the registry source', (() => { const src = read('src/lib/products.ts'); return !/systeme\.io\/[0-9a-f]{8}/.test(src.replace(/069be7f8|19020584|509465cd|fe6336c4|cd76680e|7d4bc249/g, '')); })());

  console.log('\n[legacy products — history only, never purchasable]');
  for (const s of LEGACY) {
    ok(`${s}: still resolves (history) but is status "legacy"`, R.resolveSlug(s) === s && R.getProductBySlug(s)!.status === 'legacy');
    ok(`${s}: NOT purchasable (getActiveProductBySlug + getCatalogPrice refuse it)`, R.getActiveProductBySlug(s) === undefined && R.getCatalogPrice(s) === null);
    ok(`${s}: not in the active storefront list`, !R.PRODUCTS.some(p => p.slug === s));
  }
  ok('legacy alias "sunyl" still resolves to lifegroup (old links/cookies)', R.resolveSlug('sunyl') === 'lifegroup' && R.getActiveProductBySlug('sunyl') === undefined);
  ok('unknown slug → null', R.resolveSlug('not-a-product') === null && R.getCatalogPrice('not-a-product') === null);
  ok('ALL_PRODUCTS = active + legacy (history lookups see everything)', R.ALL_PRODUCTS.length === R.PRODUCTS.length + R.LEGACY_PRODUCTS.length && R.ALL_PRODUCTS.length === 10);
  ok('successors: lifegroup→New, encounter→Maturing, sol→Multiplying', R.getProductBySlug('lifegroup')!.successor === 'new-believers-curriculum' && R.getProductBySlug('encounter')!.successor === 'maturing-believers-curriculum' && R.getProductBySlug('sol')!.successor === 'multiplying-believers-curriculum');
  ok('affiliate/cross-link helpers never return legacy products', R.getOtherProducts('fundamentals').every(p => p.status === 'active') && R.getIndividualProducts().length === 4);

  console.log('\n[unlock logic]');
  ok('buying a curriculum unlocks only itself', NEW.every(s => R.getUnlockedSlugs(s).length === 1 && R.getUnlockedSlugs(s)[0] === s));
  { const u = R.getUnlockedSlugs('bundle');
    ok('historical bundle still unlocks what it contained (incl. Fundamentals)…', u.includes('fundamentals') && u.includes('lifegroup') && u.includes('sol') && u.includes('bundle'));
    ok('…and NEVER unlocks a v7 curriculum', NEW.every(s => !u.includes(s))); }

  console.log('\n[purchase gate — error codes]');
  const { buildError } = await import('../src/lib/receiptErrors');
  { const e = buildError('PRODUCT_DISCONTINUED', { supportEmail: 'a@b.c' });
    ok('PRODUCT_DISCONTINUED has a clear, non-retryable customer message', e.code === 'PRODUCT_DISCONTINUED' && e.retryable === false && /no longer available/i.test(e.title) && e.fixes.length >= 1); }
  { const src = read('src/app/api/verify-receipt/route.ts');
    ok('verify-receipt uses getActiveProductBySlug (server decides product + price)', src.includes('getActiveProductBySlug(slug)') && src.includes("errorResponse('PRODUCT_DISCONTINUED'"));
    ok('discontinued check happens BEFORE OCR/verifyReceipt', src.indexOf('PRODUCT_DISCONTINUED') < src.indexOf('await verifyReceipt(')); }

  console.log('\n[price windows for the v7 catalog]');
  const { getPriceWindow, judgeAmount, findPriceCollisions } = await import('../src/lib/priceThreshold');
  ok('597 → [592-625] · 797 → [792-825] · 997 → [992-1025]', [597, 797, 997].every((p, i) => { const w = getPriceWindow(p, 5); return w.min === [592, 792, 992][i] && w.max === [625, 825, 1025][i]; }));
  ok('distinct v7 price points never overlap', findPriceCollisions([597, 797, 997].map(p => ({ slug: String(p), price: p })), 5).length === 0);
  ok('₱797 product accepts 797 / 800 / 807 · rejects 597 (short) and 997 (over)', judgeAmount(797, 797, 5) === 'ok' && judgeAmount(800, 797, 5) === 'ok' && judgeAmount(807, 797, 5) === 'ok' && judgeAmount(597, 797, 5) === 'short' && judgeAmount(997, 797, 5) === 'over');
  ok('₱997 product rejects a ₱797 receipt; ₱597 product rejects a ₱797 receipt', judgeAmount(797, 997, 5) === 'short' && judgeAmount(797, 597, 5) === 'over');
  ok('Fundamentals/New Believers share ₱597 by design (slug chosen server-side)', R.getCatalogPrice('fundamentals') === R.getCatalogPrice('new-believers-curriculum'));

  console.log('\n[redirects — old routes never show outdated products]');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const cfg = require('../next.config.js');
  const rules: { source: string; destination: string; permanent: boolean }[] = await cfg.redirects();
  const rule = (src: string) => rules.find(r => r.source === src);
  ok('/products/lifegroup → /products/new-believers-curriculum (permanent)', rule('/products/lifegroup')?.destination === '/products/new-believers-curriculum' && rule('/products/lifegroup')?.permanent === true);
  ok('/products/encounter → /products/maturing-believers-curriculum (permanent)', rule('/products/encounter')?.destination === '/products/maturing-believers-curriculum' && rule('/products/encounter')?.permanent === true);
  ok('/products/sol → /products/multiplying-believers-curriculum (permanent)', rule('/products/sol')?.destination === '/products/multiplying-believers-curriculum' && rule('/products/sol')?.permanent === true);
  ok('/products/sunyl (old alias) → New Believers, single hop (no chain)', rule('/products/sunyl')?.destination === '/products/new-believers-curriculum');
  ok('Pre-/Post-Encounter + Bundle (no successor) → /checkout (temporary)', ['pre-encounter', 'post-encounter', 'bundle'].every(s => rule(`/products/${s}`)?.destination === '/checkout' && rule(`/products/${s}`)?.permanent === false));
  ok('every legacy product path has a redirect rule', R.LEGACY_PRODUCTS.every(p => !!rule(p.path)));
  ok('every successor mapping in the registry matches its redirect', R.LEGACY_PRODUCTS.filter(p => p.successor).every(p => rule(p.path)!.destination === R.getProductBySlug(p.successor!)!.path));
  ok('no redirect destination is itself redirected (no chains/loops)', rules.every(r => !rule(r.destination)));
  ok('redirect sources are unique', new Set(rules.map(r => r.source)).size === rules.length);
  ok('no redirect touches Fundamentals (/checkout) or the new routes', rules.every(r => r.source !== '/checkout' && !NEW.some(s => r.source === `/products/${s}`)));

  console.log('\n[routes & duplicate pages]');
  const prodDir = path.join(root, 'src/app/products');
  const dirs = fs.readdirSync(prodDir).filter(d => fs.statSync(path.join(prodDir, d)).isDirectory()).sort();
  ok('src/app/products contains exactly the 3 new route folders', dirs.join() === [...NEW].sort().join(), dirs.join());
  ok('no legacy page folder remains (no duplicate/conflicting product identities)', LEGACY.every(s => !fs.existsSync(path.join(prodDir, s))));
  ok('every new route has a page.tsx reading its ACTIVE registry entry', NEW.every(s => { const f = read(`src/app/products/${s}/page.tsx`); return f.includes(`getActiveProductBySlug('${s}')`) && f.includes(`slug: '${s}'`); }));
  ok('Fundamentals page still exists at /checkout', fs.existsSync(path.join(root, 'src/app/checkout/page.tsx')));

  console.log('\n[no outdated identity in active source]');
  const walk = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const src = walk(path.join(root, 'src')).filter(f => /\.(tsx?|css)$/.test(f) && !f.endsWith(path.join('lib', 'products.ts')));
  const offenders = src.filter(f => /\/products\/(lifegroup|encounter|sol|pre-encounter|post-encounter|bundle|sunyl)\b|Lifegroup Essentials|Encounter Journey|SOL 1, 2/.test(fs.readFileSync(f, 'utf-8')));
  ok('no file outside the registry links to or names a discontinued product', offenders.length === 0, offenders.map(f => path.relative(root, f)).join(', '));
  ok('no old banner assets that carry discontinued product names', ['lifegroup', 'encounter', 'sol', 'pre-encounter', 'post-encounter'].every(s => !fs.existsSync(path.join(root, `public/banner/banner_${s}.png`))));
  ok('GoogleTag buyer-suppression list is derived from the registry (not hard-coded)', !/'pre-encounter','lifegroup'/.test(read('src/components/GoogleTag.tsx')) && read('src/components/GoogleTag.tsx').includes('PRODUCTS.map'));

  console.log('\n[historical purchases remain valid — real route handlers + in-memory DB]');
  Object.assign(env, { DOWNLOAD_TOKEN_SECRET: 'b'.repeat(64), ADMIN_SESSION_SECRET: 'c'.repeat(64) });
  {
    const { NextRequest } = await import('next/server');
    const T = await import('../src/lib/tokens');
    const S = await import('../src/lib/supabase');
    const seed = (n: number, slug: string, name: string, amount: number, customerId: string | null) => S.recordVerifiedReceipt({
      referenceKey: `REF-${n}`, keys: [`REF-${n}`], imageHash: `HASH-${n}`, receiptDate: null, paymentChannel: 'gcash', route: 'direct_gcash',
      productSlug: slug, productName: name, expectedAmount: amount, paidAmount: amount, transferFee: 0, customerId, affiliateCode: null,
    } as any);
    // Pre-migration (V6-era) rows for customer c-1 …
    await seed(1, 'lifegroup', 'Lifegroup Essentials', 397, 'c-1');
    await seed(2, 'encounter', 'Encounter', 997, 'c-1');
    await seed(3, 'sol', 'SOL 1, 2 & 3', 1597, 'c-1');
    await seed(4, 'pre-encounter', 'Pre-Encounter', 297, 'c-1');
    await seed(5, 'bundle', 'Complete Ministry Bundle', 2997, 'c-1');
    // … plus a NEW v7 purchase made after the migration …
    await seed(6, 'new-believers-curriculum', 'New Believers Curriculum', 597, 'c-1');
    // … and an anonymous pre-migration purchase that only exists as a cookie on the buyer's device.
    await seed(7, 'encounter', 'Encounter', 997, null);

    const sess = T.signCustomerSession('c-1', 'juan@example.com');
    const mk = (url: string, cookies: Record<string, string> = {}) => new NextRequest(`http://localhost${url}`, { headers: { cookie: Object.entries({ [T.CUST_COOKIE]: sess, ...cookies }).map(([k, v]) => `${k}=${v}`).join('; ') } });

    const acct = await import('../src/app/api/account/purchases/route');
    const legacyCookie = T.signPurchaseCookie('REF-7', 997);
    const res = await acct.GET(mk('/api/account/purchases', { [`${T.PURCHASE_COOKIE}_encounter`]: legacyCookie }));
    const { purchases } = await res.json();
    const by = (slug: string) => purchases.filter((x: any) => x.slug === slug);
    ok('account lists ALL history: 5 legacy rows + 1 new + the cookie-claimed legacy purchase = 7', purchases.length === 7, `got ${purchases.length}`);
    ok('historical product NAMES are preserved exactly (rows are never rewritten)', by('lifegroup')[0]?.name === 'Lifegroup Essentials' && by('sol')[0]?.name === 'SOL 1, 2 & 3' && by('bundle')[0]?.name === 'Complete Ministry Bundle');
    ok('historical AMOUNTS are preserved exactly (₱397 / ₱997 / ₱1,597 / ₱2,997)', by('lifegroup')[0]?.amount === 397 && by('encounter').some((x: any) => x.amount === 997) && by('sol')[0]?.amount === 1597 && by('bundle')[0]?.amount === 2997);
    ok('legacy purchases keep a working Thank You / download link', by('lifegroup')[0]?.downloadPage.endsWith('/509465cd') && by('encounter')[0]?.downloadPage.endsWith('/fe6336c4') && by('sol')[0]?.downloadPage.endsWith('/7d4bc249'));
    ok('the new v7 purchase sits alongside them under its NEW slug', by('new-believers-curriculum').length === 1 && by('new-believers-curriculum')[0].amount === 597);
    ok('anonymous pre-migration purchase (legacy cookie tf_purchase_encounter) is still claimed into the account', purchases.some((x: any) => x.ref === 'REF-7'));
    ok('a legacy row with an unknown slug cannot crash the account page (empty link, no throw)', await (async () => { await seed(8, 'something-removed', 'Removed Thing', 100, 'c-1'); const r = await acct.GET(mk('/api/account/purchases')); const j = await r.json(); return r.status === 200 && j.purchases.some((x: any) => x.slug === 'something-removed' && x.downloadPage === ''); })());

    const ps = await import('../src/app/api/purchase-status/route');
    { const r = await ps.GET(mk('/api/purchase-status?product=lifegroup', { [`${T.PURCHASE_COOKIE}_lifegroup`]: T.signPurchaseCookie('REF-1', 397) })); const d = await r.json();
      ok('purchase-status: an old signed tf_purchase_lifegroup cookie is still honoured', d.purchased === true && d.product === 'lifegroup' && d.amount === 397 && d.downloadPageUrl.endsWith('/509465cd')); }
    { const r = await ps.GET(mk('/api/purchase-status?product=sunyl', { [`${T.PURCHASE_COOKIE}_lifegroup`]: T.signPurchaseCookie('REF-1', 397) })); const d = await r.json();
      ok('purchase-status: old "sunyl" alias resolves to the lifegroup record', d.purchased === true && d.product === 'lifegroup'); }
    { const r = await ps.GET(mk('/api/purchase-status?product=new-believers-curriculum', { [`${T.PURCHASE_COOKIE}_lifegroup`]: T.signPurchaseCookie('REF-1', 397) })); const d = await r.json();
      ok('an OLD Lifegroup purchase does NOT mark the NEW New Believers product as purchased', d.purchased === false); }
    { const r = await ps.GET(mk('/api/purchase-status?product=new-believers-curriculum', { [`${T.PURCHASE_COOKIE}_new-believers-curriculum`]: T.signPurchaseCookie('REF-6', 597) })); const d = await r.json();
      ok('a v7 purchase cookie works under the new slug (…/509465cd)', d.purchased === true && d.product === 'new-believers-curriculum' && d.downloadPageUrl.endsWith('/509465cd')); }

    const pb = await S.getProductBreakdown(365);
    ok('dashboard product breakdown keeps legacy and new products as separate rows', ['lifegroup', 'encounter', 'sol', 'new-believers-curriculum'].every(k => pb.some(x => x.slug === k)), pb.map(x => x.slug).join());
    ok('dashboard keeps each row\'s ORIGINAL name (no retroactive renaming)', pb.find(x => x.slug === 'lifegroup')?.name === 'Lifegroup Essentials' && pb.find(x => x.slug === 'new-believers-curriculum')?.name === 'New Believers Curriculum');
  }

  console.log('\n[buyer logic — ad suppression & history]');
  const mkCookie = (slugs: string[]) => 'tf_buyer=' + Buffer.from(JSON.stringify({ s: slugs })).toString('base64url') + '.sig';
  const B = await import('../src/lib/buyerState');
  const as = (slugs: string[]) => { (globalThis as any).document = { cookie: mkCookie(slugs) }; };
  as(['lifegroup']);
  ok('old Lifegroup buyer has NOT bought New Believers (different product → still advertised)', B.hasBought('lifegroup') && !B.hasBought('new-believers-curriculum'));
  as(['sunyl']);
  ok('legacy alias in cookie still counts as lifegroup', B.hasBought('lifegroup') && B.hasBought('sunyl'));
  as(['bundle']);
  ok('old Bundle buyer owns Fundamentals but none of the v7 curricula', B.hasBought('fundamentals') && NEW.every(s => !B.hasBought(s)) && !B.boughtEverything());
  as(['fundamentals', ...NEW]);
  ok('owning Fundamentals + all 3 curricula → boughtEverything', B.boughtEverything());
  as(['bundle', ...NEW]);
  ok('old Bundle + all 3 curricula → boughtEverything', B.boughtEverything());
  as(['fundamentals', 'new-believers-curriculum']);
  ok('partial ownership → NOT boughtEverything', !B.boughtEverything() && B.hasBought('new-believers-curriculum') && !B.hasBought('maturing-believers-curriculum'));
  delete (globalThis as any).document;

  console.log('\n[tracking — Purchase only after verified payment]');
  { const files = walk(path.join(root, 'src')).filter(f => /\.tsx?$/.test(f));
    const callers = files.filter(f => /\.trackPurchase\(/.test(fs.readFileSync(f, 'utf-8'))).map(f => path.basename(f));
    ok('trackPurchase is only called from ReceiptUploader', callers.length === 1 && callers[0] === 'ReceiptUploader.tsx', callers.join()); }
  { const f = read('src/components/ReceiptUploader.tsx');
    const verifiedAt = f.indexOf('data.success'), finishAt = f.indexOf('finishPurchase(');
    ok('Purchase events live inside finishPurchase (runs only after server-side verification)', f.includes('const finishPurchase') && f.indexOf('pixel.trackPurchase') > f.indexOf('const finishPurchase') && verifiedAt > -1 && finishAt > -1);
    ok('Purchase value = server catalog price; content id = product slug; transaction id = receipt ref (dedupe)', f.includes('conv.value') && f.includes('contentId: productSlug') && f.includes('transactionId: refNo')); }

  console.log('\n[database migration — safe & non-destructive]');
  { const sql = read('supabase/schema-v7.sql').split('\n').filter(l => !l.trim().startsWith('--')).join('\n').toLowerCase();
    ok('no drop / truncate / delete / rename statements', !/\b(drop\s+(table|column|constraint|index|view)|truncate|delete\s+from|rename\s+(to|column))\b/.test(sql));
    ok('only touches rows where product_slug IS NULL (never overwrites history)', /where\s+product_slug\s+is\s+null/.test(sql));
    ok('no historical slug is rewritten to a new one', !/set\s+product_slug\s*=\s*'(new|maturing|multiplying)[^']*'\s*(where|;)/.test(sql.replace(/case[\s\S]*?end/g, '')));
    ok('schema-v5.sql (previous baseline) is untouched and still present', fs.existsSync(path.join(root, 'supabase/schema-v5.sql'))); }

  console.log('\n[OCR / receipt verification files]');
  { const tdPath = path.join(root, 'eng.traineddata');
    ok('eng.traineddata present and byte-identical to V6 (SHA-256)', fs.existsSync(tdPath) && crypto.createHash('sha256').update(fs.readFileSync(tdPath)).digest('hex') === '5dc5d8d640a212c9d6184921ba103b186f50e0fed9ee716c53e6b312b400d747');
    ok('receiptVerifier / receiptParser / ocrEngine untouched by v7 (no product names hard-coded)', ['src/lib/receiptVerifier.ts', 'src/lib/receiptParser.ts', 'src/lib/ocrEngine.ts'].every(f => !/lifegroup|encounter|believers/i.test(read(f)))); }

  console.log(`\n${pass} passed, ${failN} failed`);
  process.exit(failN ? 1 : 0);
})();
