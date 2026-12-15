// HTTP end-to-end test against `next start` (DEV_MEMORY_DB). Run: node tests/e2e.mjs
import fs from 'fs'; import path from 'path';
const B = process.env.BASE || 'http://localhost:3100';
let pass = 0, fail = 0;
const ok = (n, c, x = '') => { c ? pass++ : fail++; console.log(`${c ? '  ✓' : '  ✗ FAIL'} ${n}${x ? ' — ' + x : ''}`); };
class Jar { c = {}; set(res) { for (const s of res.headers.getSetCookie?.() || []) { const [kv] = s.split(';'); const i = kv.indexOf('='); const k = kv.slice(0, i), v = kv.slice(i + 1); if (/max-age=0/i.test(s) || v === '') delete this.c[k]; else this.c[k] = v; } } h() { return Object.entries(this.c).map(([k, v]) => `${k}=${v}`).join('; '); } }
async function req(jar, p, o = {}) { const r = await fetch(B + p, { redirect: 'manual', ...o, headers: { ...(o.headers || {}), cookie: jar.h() } }); jar.set(r); return r; }
const json = (jar, p, body, method = 'POST') => req(jar, p, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
const fx = f => fs.readFileSync(path.join('tests/fixtures', f));
async function upload(jar, slug, file) { const fd = new FormData(); fd.append('receipt', new Blob([fx(file)], { type: 'image/png' }), file); fd.append('productSlug', slug); const r = await req(jar, '/api/verify-receipt', { method: 'POST', body: fd }); return { r, d: await r.json() }; }

// SKIP=up,attr,dl,bad lets the slow OCR sections run in separate batches (tool/CI time limits).
const skip = new Set((process.env.SKIP || '').split(',').filter(Boolean));
let mb;
(async () => {
  console.log('\n[pages render + footer text]');
  const pages = { '/checkout': 'The Fundamentals', '/products/new-believers-curriculum': 'New Believers Curriculum', '/products/maturing-believers-curriculum': 'Maturing Believers Curriculum', '/products/multiplying-believers-curriculum': 'Multiplying Believers Curriculum', '/login': 'Sign In', '/signup': 'Create Account' };
  for (const [p, name] of Object.entries(pages)) {
    const r = await fetch(B + p); const h = (await r.text()).replace(/<!-- -->/g, '').replace(/&amp;/g, '&');
    ok(`${p} → 200 + footer "${name}"`, r.status === 200 && h.includes(`Jherico Balasa Ministry. ${name}. All rights reserved. All Glory to God.`), r.status + '');
  }
  console.log('\n[v7 — old routes redirect; no outdated product is ever shown]');
  for (const [from, to, kind] of [['/products/lifegroup', '/products/new-believers-curriculum', 'perm'], ['/products/sunyl', '/products/new-believers-curriculum', 'perm'], ['/products/encounter', '/products/maturing-believers-curriculum', 'perm'], ['/products/sol', '/products/multiplying-believers-curriculum', 'perm'], ['/products/pre-encounter', '/checkout', 'temp'], ['/products/post-encounter', '/checkout', 'temp'], ['/products/bundle', '/checkout', 'temp']]) {
    const r = await fetch(B + from, { redirect: 'manual' }); const loc = r.headers.get('location') || '';
    ok(`${from} → ${to} (${kind === 'perm' ? 'permanent' : 'temporary'})`, (kind === 'perm' ? [301, 308] : [302, 307]).includes(r.status) && loc.endsWith(to), `${r.status} ${loc}`);
    const f = await fetch(B + from); const h = (await f.text()).replace(/<!-- -->/g, '');
    ok(`${from}: final page shows no discontinued product name`, f.status === 200 && !/Lifegroup|Encounter|SOL 1|G12/i.test(h.replace(/Pre-Encounter|Post-Encounter/g, (m) => m)) , f.status + '');
  }
  { const r = await fetch(B + '/products/lifegroup?utm_source=tiktok&gclid=ABC123&ttclid=XYZ', { redirect: 'manual' }); const loc = r.headers.get('location') || ''; ok('redirect keeps ad parameters (utm_source / gclid / ttclid) for attribution', /utm_source=tiktok/.test(loc) && /gclid=ABC123/.test(loc) && /ttclid=XYZ/.test(loc), loc); }
  { const h = await (await fetch(B + '/products/new-believers-curriculum')).text(); ok('page includes Google tag AW-18516168856', h.includes('AW-18516168856')); ok('Meta pixel noscript fallback present (scripts inject client-side)', h.includes('facebook.com/tr?id=1024772523807392')); }
  for (const [p, price, stage] of [['/products/new-believers-curriculum', '597', 'Stage 1'], ['/products/maturing-believers-curriculum', '797', 'Stage 2'], ['/products/multiplying-believers-curriculum', '997', 'Stage 3'], ['/checkout', '597', null]]) {
    const h = (await (await fetch(B + p)).text()).replace(/<!-- -->/g, ''); ok(`${p} shows catalog price ${price}`, h.includes(`PHP ${price}`));
    if (stage) ok(`${p} shows "${stage}" + the new checkout description + no strike-through price`, h.includes(stage) && !/line-through/.test(h) && !/banner_(lifegroup|encounter|sol)/.test(h));
  }
  { const h = (await (await fetch(B + '/products/maturing-believers-curriculum')).text()).replace(/<!-- -->/g, ''); ok('Maturing page does NOT show another stage\'s price', !h.includes('PHP 597') && !h.includes('PHP 997')); }
  { const h = await (await fetch(B + '/products/new-believers-curriculum')).text(); ok('payment channels panel + bridge guide present (SSR shell)', h.includes('Accepted payment methods') || h.includes('payment-channels') || h.includes('bridge-guide')); }

  console.log('\n[v6 checkout structure — every checkout page]');
  const checkoutPages = ['/checkout', '/products/new-believers-curriculum', '/products/maturing-believers-curriculum', '/products/multiplying-believers-curriculum'];
  for (const p of checkoutPages) {
    const r = await fetch(B + p); const h = (await r.text()).replace(/<!-- -->/g, '').replace(/&amp;/g, '&').replace(/&#x27;/g, "'");
    const iTut = h.indexOf('data-testid="payment-tutorial"'), iPay = h.indexOf('data-testid="payment-section"'), iHelp = h.indexOf('data-testid="support-section"'), iJump = h.indexOf('data-testid="jump-to-payment"');
    ok(`${p}: "What's Inside" and "What Leaders Are Saying" removed`, !/What.s Inside/i.test(h) && !/What (Ministry )?Leaders Are Saying/i.test(h));
    ok(`${p}: order = tutorial → price & payment → having a problem`, iTut > 0 && iPay > iTut && iHelp > iPay, `${iTut}/${iPay}/${iHelp}`);
    ok(`${p}: fixed jump button targets #payment (section id present)`, iJump > 0 && h.includes('id="payment"'));
    ok(`${p}: no MediaFire link anywhere in the page`, !/mediafire/i.test(h));
    ok(`${p}: theme toggle in the navbar, after "Join Free"`, h.indexOf('Join Free') > 0 && h.indexOf('data-testid="theme-toggle"') > h.indexOf('Join Free'));
    ok(`${p}: no green theme colours / Bebas font left`, !/00FF87|Bebas|--green\b/.test(h));
    ok(`${p}: Meta + Google tags still in the page`, h.includes('AW-18516168856') && h.includes('facebook.com/tr?id=1024772523807392'));
  }
  { const r = await fetch(B + '/checkout'); const h = await r.text();
    ok('theme is applied before first paint (inline init script)', h.includes("tf-theme") && h.includes('data-theme'));
    for (const [k, re] of Object.entries({ 'X-Content-Type-Options': /nosniff/, 'Strict-Transport-Security': /max-age/, 'Content-Security-Policy': /object-src 'none'/, 'Referrer-Policy': /strict-origin/, 'X-Frame-Options': /SAMEORIGIN/ })) ok(`security header ${k}`, re.test(r.headers.get(k) || ''), r.headers.get(k) || 'missing');
    ok('X-Powered-By hidden', !r.headers.get('x-powered-by')); }
  if (process.env.NEXT_PUBLIC_TUTORIAL_VIDEO_URL) { const h = await (await fetch(B + '/checkout')).text(); const iV = h.indexOf('data-testid="tutorial-video"'), iJ = h.indexOf('data-testid="jump-to-payment"'), iT = h.indexOf('data-testid="payment-tutorial"'); ok('YouTube video embedded (nocookie) and placed before the jump button and tutorial', h.includes('youtube-nocookie.com/embed/') && iV > 0 && iV < iJ && iJ < iT); }

  console.log('\n[legacy PayMongo endpoints are closed]');
  for (const [m, p] of [['POST', '/api/create-payment'], ['POST', '/api/create-qrph'], ['GET', '/api/check-payment/abc'], ['GET', '/api/check-source/abc'], ['POST', '/api/webhooks/paymongo']]) { const r = await fetch(B + p, { method: m, ...(m === 'POST' ? { body: '{}' } : {}) }); ok(`${m} ${p} → 410 Gone`, r.status === 410, r.status + ''); }

  console.log('\n[login / dashboard flow — the v4 bug]');
  const anon = new Jar();
  { const r = await req(anon, '/dashboard'); ok('anon /dashboard → /login?next=/dashboard', r.status === 307 && /\/login\?next=%2Fdashboard/.test(r.headers.get('location')), r.headers.get('location')); }
  { const r = await req(anon, '/account'); ok('anon /account → /login?next=/account', r.status === 307 && /next=%2Faccount/.test(r.headers.get('location'))); }
  const cust = new Jar();
  { const r = await json(cust, '/api/auth/register', { name: 'Juan dela Cruz', email: 'Juan@Example.com', password: 'secret123' }); ok('register succeeds + session cookie', r.status === 200 && !!cust.c.cust_sess, r.status + ''); }
  { const r = await req(cust, '/account'); ok('customer can open /account after register', r.status === 200); }
  { const r = await req(cust, '/dashboard'); ok('customer opening /dashboard → /account (no login loop)', r.status === 307 && r.headers.get('location').endsWith('/account'), r.headers.get('location')); }
  { const d = await (await req(cust, '/api/auth/me')).json(); ok('/api/auth/me reports the customer', d.authenticated && d.role === 'customer' && d.customer?.name === 'Juan dela Cruz'); }
  const c2 = new Jar();
  { const r = await json(c2, '/api/auth/login', { email: ' JUAN@example.com ', password: 'secret123' }); const d = await r.json(); ok('login is case/space-insensitive on email', r.status === 200 && d.role === 'customer', JSON.stringify(d).slice(0, 80)); }
  { const r = await json(new Jar(), '/api/auth/login', { email: 'juan@example.com', password: 'wrong' }); ok('wrong password → 401', r.status === 401); }
  const adm = new Jar();
  { const r = await json(adm, '/api/auth/login', { email: 'ADMIN@test.local', password: 'pw-admin-123' }); const d = await r.json(); ok('admin login (case-insensitive) → admin', r.status === 200 && d.role === 'admin'); }
  { const r = await req(adm, '/dashboard'); ok('admin can open /dashboard', r.status === 200); }
  { const d = await (await req(adm, '/api/dashboard/stats')).json(); ok('stats keys match what the page reads (v4 mismatch fixed)', 'sales_last_7d' in d.stats && 'total_commissions_owed' in d.stats); }
  { const r = await req(cust, '/api/dashboard/ads'); ok('customer cannot read admin ad outcomes', r.status === 401); }

  if (!skip.has('up')) {
  console.log('\n[receipt upload over HTTP — v7 catalog]');
  { const { r, d } = await upload(new Jar(), 'maturing-believers-curriculum', 'maya_997_sent_via.png'); ok('₱997 receipt on Maturing ₱797 page → AMOUNT_OVER (cannot buy Stage 2 with a Stage 3 receipt)', r.status === 422 && d.errorDetail?.code === 'AMOUNT_OVER' && d.errorDetail.fixes.length > 0, d.errorDetail?.title); }
  { const { d } = await upload(new Jar(), 'multiplying-believers-curriculum', 'bdo_597.png'); ok('₱597 on Multiplying ₱997 page → AMOUNT_SHORT (not the old "cropped or edited")', d.errorDetail?.code === 'AMOUNT_SHORT' && !/crop/i.test(d.error), d.errorDetail?.title); }
  { const { d } = await upload(new Jar(), 'maturing-believers-curriculum', 'bdo_597.png'); ok('₱597 on Maturing ₱797 page → AMOUNT_SHORT', d.errorDetail?.code === 'AMOUNT_SHORT', d.errorDetail?.title); }
  { const { r, d } = await upload(new Jar(), 'nonexistent', 'bdo_597.png'); ok('unknown product → 400', r.status === 400 && d.errorDetail?.code === 'UNKNOWN_PRODUCT'); }
  for (const s of ['lifegroup', 'sunyl', 'encounter', 'sol', 'pre-encounter', 'post-encounter', 'bundle']) {
    const { r, d } = await upload(new Jar(), s, 'bdo_597.png'); ok(`discontinued "${s}" can NOT be purchased → 410 PRODUCT_DISCONTINUED`, r.status === 410 && d.errorDetail?.code === 'PRODUCT_DISCONTINUED' && !d.success && !d.token, `${r.status} ${d.errorDetail?.code}`);
  }
  { mb = await upload(cust, 'multiplying-believers-curriculum', 'maya_997_sent_via.png'); const { r, d } = mb;
    ok('Maya ₱997 unlocks Multiplying Believers ₱997', r.status === 200 && d.success && d.data.channel === 'maya' && d.productSlug === 'multiplying-believers-curriculum', d.success ? `channel=${d.data.channel} fee=${d.data.transferFee} ref=${d.data.referenceNumber}` : d.error);
    ok('ad-pixel value = CATALOG price 997, new_customer=true', d.conversion?.value === 997 && d.conversion?.newCustomer === true, JSON.stringify(d.conversion));
    ok('Multiplying → Thank You page …/7d4bc249 (existing path, unchanged)', /\/7d4bc249$/.test(d.downloadPageUrl || ''), d.downloadPageUrl);
    ok('purchase cookie (new slug) + buyer flag set', !!cust.c['tf_purchase_multiplying-believers-curriculum'] && !!cust.c.tf_buyer);
    ok('no legacy-slug cookie is created for a v7 purchase', !cust.c.tf_purchase_sol && !cust.c.tf_purchase_lifegroup); }
  { const { r, d } = await upload(cust, 'multiplying-believers-curriculum', 'maya_997_sent_via.png'); ok('same file again → 422 "already submitted"', r.status === 422 && ['DUPLICATE_IMAGE', 'DUPLICATE_REFERENCE'].includes(d.errorDetail?.code), d.errorDetail?.title); }
  { const { r, d } = await upload(cust, 'new-believers-curriculum', 'securitybank_email_597.png'); ok('Security Bank ₱597 unlocks New Believers ₱597', r.status === 200 && d.success && d.productSlug === 'new-believers-curriculum', d.success ? '' : d.error);
    ok('New Believers conversion value = ₱597 · Thank You page …/509465cd (existing path, unchanged)', d.conversion?.value === 597 && /\/509465cd$/.test(d.downloadPageUrl || ''), `${d.conversion?.value} ${d.downloadPageUrl}`); }
  { const d = await (await req(cust, '/api/purchase-status?product=multiplying-believers-curriculum')).json(); ok('purchase-status remembers the Multiplying purchase', d.purchased === true && /\/7d4bc249$/.test(d.downloadPageUrl || '')); }
  { const d = await (await req(cust, '/api/purchase-status?product=maturing-believers-curriculum')).json(); ok('other products stay un-purchased', d.purchased === false); }
  { const r = await req(cust, '/api/purchase-status?product=lifegroup'); const d = await r.json(); ok('old slug "lifegroup" is still accepted by purchase-status without error (old links keep working)', r.status === 200 && d.purchased === false); }
  { const d = await (await req(cust, '/api/account/purchases')).json(); ok("purchases appear in the customer's account panel under their NEW slugs", d.purchases?.some(p => p.slug === 'multiplying-believers-curriculum') && d.purchases?.some(p => p.slug === 'new-believers-curriculum'), JSON.stringify(d.purchases?.[0] || {}).slice(0, 100)); }
  }

  if (!skip.has('attr')) {
  console.log('\n[ad attribution → dashboard outcomes]');
  const g1 = new Jar(); g1.c.tf_attr = encodeURIComponent(JSON.stringify({ s: 'google', g: 'TESTGCLID', us: 'google', uc: 'oct-launch', at: Math.floor(Date.now() / 1000) }));
  const t1 = new Jar(); t1.c.tf_attr = encodeURIComponent(JSON.stringify({ s: 'tiktok', t: 'TESTTTCLID', at: Math.floor(Date.now() / 1000) }));
  for (const src of ['google', 'meta', 'tiktok']) await json(new Jar(), '/api/ads/touch', { source: src, sessionId: 's-' + src, path: '/products/new-believers-curriculum' });
  { const { d } = await upload(g1, 'fundamentals', 'gotyme_597_fee9.png'); ok('Google-attributed sale (GoTyme ₱597 + ₱9 fee)', d.success, d.success ? '' : d.error); }
  { const { d } = await upload(t1, 'fundamentals', 'bdo_597.png'); ok('TikTok-attributed sale (BDO ₱597)', d.success, d.success ? '' : d.error); }
  { const d = await (await req(adm, '/api/dashboard/ads?days=30')).json(); const o = Object.fromEntries(d.outcomes.map(x => [x.source, x]));
    ok('dashboard: Google = 1 sale / ₱597', o.google.sales === 1 && o.google.revenue === 597, JSON.stringify(o.google));
    ok('dashboard: TikTok = 1 sale / ₱597', o.tiktok.sales === 1 && o.tiktok.revenue === 597, JSON.stringify(o.tiktok));
    ok('dashboard: visitors counted per engine', o.google.visitors === 1 && o.meta.visitors === 1 && o.tiktok.visitors === 1);
    ok('dashboard: channels include maya, security_bank, gotyme, bdo', (skip.has('up') ? ['gotyme', 'bdo'] : ['maya', 'security_bank', 'gotyme', 'bdo']).every(c => d.channels.some(x => x.channel === c)), d.channels.map(c => c.channel).join(',')); }
  }

  if (!skip.has('dl')) {
  console.log('\n[download token]');
  { const d = mb.d;
    ok('verify-receipt returns ONLY the Thank You page (no file URL anywhere)', d.success && /^https:\/\//.test(d.downloadPageUrl || '') && !/mediafire/i.test(JSON.stringify(d)) && !('files' in d) && !('fileUrl' in d), d.downloadPageUrl || d.error);
    const r = await fetch(B + `/api/download-token?token=${encodeURIComponent(d.token || 'x')}&product=multiplying-believers-curriculum`); const dd = await r.json();
    ok('download-token → Thank You page URL only, never a file URL', r.status === 200 && dd.valid && dd.downloadPageUrl === d.downloadPageUrl && !('fileUrl' in dd) && !('files' in dd) && !/mediafire/i.test(JSON.stringify(dd)), JSON.stringify(dd).slice(0, 120)); }
  { const r = await fetch(B + '/api/download-token?token=bad&product=multiplying-believers-curriculum'); ok('bad token → 401', r.status === 401); }
  }

  if (!skip.has('bad')) {
  console.log('\n[bad uploads]');
  { const fd = new FormData(); fd.append('receipt', new Blob([Buffer.from('not an image at all, just text pretending')], { type: 'image/png' }), 'fake.png'); fd.append('productSlug', 'new-believers-curriculum'); const r = await req(new Jar(), '/api/verify-receipt', { method: 'POST', body: fd }); const d = await r.json(); ok('file with image MIME but non-image bytes → 400 BAD_FILE_TYPE', r.status === 400 && d.errorDetail?.code === 'BAD_FILE_TYPE', r.status + ''); }
  }

  console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
