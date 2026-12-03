import './style.css';
import { TX } from './tx.js';
import { VTX } from './tx-verify.js';
import { GTX } from './tx-grow.js';
import { ATX, appDownload } from './app-download.js';
import { createGrow } from './grow.js';
import { RTX } from './tx-riders.js';
import { createRiders } from './riders.js';
import { createGoogle, GGTX } from './google.js';
import { createVerify } from './verify.js';
import { STX } from './tx-social.js';
import { createSocial } from './social.js';
Object.assign(TX.en, VTX.en); Object.assign(TX.sw, VTX.sw);
for (const l of ['en', 'sw']) { const { nkg, ...g } = GTX[l]; Object.assign(TX[l], g); TX[l].nk = { ...TX[l].nk, ...nkg }; }
for (const l of ['en', 'sw']) Object.assign(TX[l], GGTX[l]);
for (const l of ['en', 'sw']) Object.assign(TX[l], STX[l]);
for (const l of ['en', 'sw']) Object.assign(TX[l], ATX[l]);
for (const l of ['en', 'sw']) { const { nkr, ...r } = RTX[l]; Object.assign(TX[l], r); TX[l].nk = { ...TX[l].nk, ...nkr }; }
import { CATS, COUNTIES, TABS, EMO, PRICES, DOC, DEL, LEGAL } from './data.js';
import { TABS5 } from './data.js'; // Phase 0 preview scaffold only (nav-prototype-alignment branch); see bottom of file
import { sb, BUCKET, mediaUrl, phoneEmail, PREVIEW_MODE } from './supabase.js';
import { getMarketPrices } from './marketPrices.js';
import { MARKET_DIRECTORY, MARKETS_SOURCE_NOTE } from './marketsDirectory.js';
import { getMarketProducts } from './marketProducts.js';

// Preview build only (full-redesign branch Vercel Preview deployments, VITE_PREVIEW_MODE=1): label the
// sample content so it's never mistaken for the live store. No-op (element stays hidden) in every
// production build, where PREVIEW_MODE is always false.
if (PREVIEW_MODE) { const pb = document.getElementById('previewbar'); if (pb) pb.hidden = false; }

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KES = (n) => 'KES ' + Number(n || 0).toLocaleString('en-KE');

// ------------------------------------------------------------------ state
const S = {
  lang: 'en', tab: 'shop', cat: 'all', q: '', cty: 'All', cart: {}, crop: 'Tomato', sym: null, dm: 'boda', addr: '', phone: '', agree: false,
  f: { n: '', c: 'produce', y: 'Kirinyaga', p: '', u: '', ok: false, file: null, fileObj: null, imgs: [], cv: '' },
  am: null, after: null, spw: false, of: 'all', pend: null, gal: null, // am: null shows welcomeHtml() first (2026-12-02)
  user: null, profile: null, admin: false,
  listings: [], orders: [], reports: [], accounts: [], loaded: false, busy: false,
};
const t = (k) => TX[S.lang][k] ?? TX.en[k] ?? k;
try {
  const d = JSON.parse(localStorage.getItem('ss-app') || '{}');
  if (d.lang) S.lang = d.lang;
  if (d.cart && typeof d.cart === 'object') S.cart = d.cart;
} catch (e) { /* storage unavailable */ }
const save = () => { try { localStorage.setItem('ss-app', JSON.stringify({ lang: S.lang, cart: S.cart })); } catch (e) { /* ignore */ } };

const blankAf = (y) => ({ name: '', biz: '', phone: '', pw: '', pw2: '', role: 'buyer', y: y || 'Kiambu' });
S.af = blankAf();
const me = () => S.profile;
const isSeller = () => !!(S.profile && S.profile.role === 'seller');
const isAdmin = () => S.admin;
const normPh = (v) => { const x = String(v).replace(/[\s-]/g, ''); return /^(\+?254|0)[71]\d{8}$/.test(x) ? '254' + x.slice(-9) : ''; };
const showPh = (p) => (p ? '0' + p.slice(3) : '');
const maskPh = (p) => (p ? '0' + p.slice(3, 6) + ' ••• ' + p.slice(-3) : '');

function toast(m) { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 2800); }
const errMsg = (e) => {
  const m = String((e && (e.message || e.error_description)) || '');
  if (/fetch|network/i.test(m)) return t('eErr');
  if (/already registered|already exists|duplicate/i.test(m)) return t('eTaken');
  if (/Invalid login/i.test(m)) return t('eBad');
  if (/rate limit|too many/i.test(m)) return t('eLock');
  if (/no_tick/.test(m)) return t('eTick');
  return m || t('eErr');
};

// ------------------------------------------------------------------ data
const toListing = (r) => ({
  id: r.id, n: r.name, c: r.category, p: r.price, u: r.unit, s: r.seller_name, y: r.county, e: EMO[r.category], chem: r.chem, sr: r.seller_rider !== false, br: r.buyer_rider !== false,
  owner: r.owner, hidden: r.hidden, mine: 1, cv: r.cover || '', vu: r.video ? mediaUrl(r.video) : '', video: r.video,
  ph: (r.photos || []).map((x) => ({ id: x.path, u: mediaUrl(x.path), k: x.k })),
});
const toOrder = (r) => ({
  id: r.id, b: r.buyer, bn: r.buyer_name, bp: r.buyer_phone, sl: r.seller, sn: r.seller_name, items: r.items, sub: r.sub, fee: r.fee,
  dm: r.dm, t: r.total, a: r.address, st: r.status, ct: r.confirmed_total, cd: r.confirm_details || '', log: r.log || [], disp: r.disputes || [],
});

async function loadListings() {
  const { data, error } = await sb.from('listings').select('*').order('created_at', { ascending: false }).limit(500);
  if (error) { toast(errMsg(error)); return; }
  S.listings = data.map(toListing);
  S.loaded = true;
  // Drop cart items that are gone.
  let changed = false;
  for (const id of Object.keys(S.cart)) if (!S.listings.some((p) => p.id == id && !p.hidden)) { delete S.cart[id]; changed = true; }
  if (changed) save();
}
async function loadOrders() {
  if (!S.user) { S.orders = []; return; }
  const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(300);
  if (!error) S.orders = data.map(toOrder);
}
async function loadAdmin() {
  VF.loadApps();
  if (!isAdmin()) { S.reports = []; S.accounts = []; return; }
  const [r, a] = await Promise.all([
    sb.from('reports').select('*').order('created_at', { ascending: false }).limit(200),
    sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(500),
  ]);
  if (!r.error) S.reports = r.data;
  if (!a.error) S.accounts = a.data;
}
async function loadProfile() {
  const { data: { session } } = await sb.auth.getSession();
  S.user = session ? session.user : null;
  if (!S.user) { S.profile = null; S.admin = false; return; }
  // Fresh user details from the server, so newly connected sign-in methods (e.g. Google) show straight away.
  try { const { data: u } = await sb.auth.getUser(); if (u && u.user) S.user = u.user; } catch (e) { /* keep the stored session */ }
  const [p, a] = await Promise.all([
    sb.from('profiles').select('*').eq('id', S.user.id).maybeSingle(),
    sb.from('admins').select('user_id').eq('user_id', S.user.id).maybeSingle(),
  ]);
  S.profile = p.data || null;
  S.admin = !!a.data;
}
async function refreshAll() { await loadProfile(); await Promise.all([loadListings(), loadOrders(), loadAdmin(), VF.loadVerified(), VF.loadMine(), GR.loadPublic(), GR.loadMine(), GR.loadAdmin(), RD.loadMine(), RD.loadAdmin(), SO.loadAdmin(), loadEngagements()]); }

// ------------------------------------------------------------------ helpers
const all = () => S.listings.filter((p) => !p.hidden);
const cnt = () => Object.values(S.cart).reduce((a, b) => a + b, 0);
function calc() {
  const it = Object.keys(S.cart).map((id) => [all().find((p) => p.id == id), S.cart[id]]).filter((x) => x[0]);
  const g = {}; it.forEach((x) => (g[x[0].owner] = g[x[0].owner] || []).push(x));
  const sub = it.reduce((a, x) => a + x[0].p * x[1], 0), fee = 0; // no delivery fee: buyer and seller agree who pays the rider
  return { it, g, sub, fee };
}
const pendN = () => { const m = me(); return m ? S.orders.filter((o) => o.sl == m.id && o.st == 'placed').length : 0; };
const rideN = () => (S.user ? S.dels.filter((d) => d.rider == S.user.id && d.status == 'requested').length : 0);
const navTabs = () => (isSeller() ? [...TABS.slice(0, 4), ['orders', '📋']] : RD.isRider() ? [...TABS.slice(0, 3), ['rides', '🛵']] : TABS);

function chrome() {
  document.documentElement.lang = S.lang == 'sw' ? 'sw' : 'en';
  $('#tag').textContent = ADM ? t('admTag') : t('tag'); $('#inf').textContent = t('info');
  const l = $('#lg'); l.textContent = t('lg'); l.setAttribute('aria-label', t('lgl')); $('#cl').textContent = t('cl');
  const m = me(), b = $('#ac'), pn = pendN();
  $('header').classList.toggle('li', !!m);
  // Welcome screen (2026-12-02): hide the whole top bar (logo/notification/cart/menu) while it's showing --
  // the panel's own buttons are the entry point and the reference design has no header above it. The #appbar
  // Android-download banner is a separate element and is unaffected. Reappears the moment S.am is set or the
  // user is signed in, same as every other tab.
  document.documentElement.classList.toggle('welcome-on', !ADM && !m && !S.am);
  const vn = VF.unread();
  // Logged out: a clear "Log in / Sign up" button. Logged in: the existing account button.
  b.classList.toggle('lo', !m);
  b.hidden = !m; // logged out: the Welcome screen's own Log In/Create Account buttons are the entry point now (2026-12-02); the admin page already shows its own login form too
  const lbl = GG.needsProfile() ? t('gFinish') : t('lsu');
  b.textContent = m ? m.name.split(' ')[0] + (pn ? ' · ' + pn : '') + (vn ? ' 🔔' + vn : '') : lbl;
  b.setAttribute('aria-label', m ? t('acct') + ': ' + m.name : lbl);
  const mb = $('#mnu'); mb.setAttribute('aria-label', t('menu')); mb.title = t('menu');
  b.toggleAttribute('aria-current', S.tab == 'account');
  $('#mset').textContent = t('settings');
  appDownload(t, $);
  const lo = $('#mlo'); lo.hidden = !S.user; lo.textContent = t('logout');
  const hb = $('#home'); if (hb) hb.setAttribute('aria-label', t('home') + ': Shamba Soko');
  $('#nav').innerHTML = navTabs().map(([k, i]) => `<button data-a="tab" data-v="${k}" ${k == S.tab ? 'aria-current="page"' : ''}><span aria-hidden="true">${k == 'shop' ? '🏠' : i}</span>${k == 'shop' ? t('home') : t(k)}${k == 'cart' && cnt() ? `<b aria-label="${cnt()}">${cnt()}</b>` : k == 'orders' && pendN() ? `<b aria-label="${pendN()}">${pendN()}</b>` : k == 'rides' && rideN() ? `<b aria-label="${rideN()}">${rideN()}</b>` : ''}</button>`).join('');
}
// Separate admin page: www.shambasoko.store/admin shows only the admin login and dashboard.
const ADM = /^\/admin\/?$/.test(location.pathname);
if (ADM) { document.documentElement.classList.add('adm'); document.title = 'Shamba Soko Admin'; }
function render() {
  document.documentElement.classList.toggle('alog-on', ADM && !S.user);
  // Admin page: admin login form, the dashboard, or an access-denied message. Never marketplace onboarding.
  if (ADM) S.tab = isAdmin() ? 'admin' : S.user ? 'notadmin' : 'account';
  if (S.tab == 'admin' && !isAdmin()) S.tab = 'shop';
  if (S.tab == 'orders' && !isSeller()) S.tab = 'shop';
  if ((S.tab == 'verify' && !isSeller() && !RD.isRider()) || (S.tab == 'grow' && !isSeller()) || (S.tab == 'rides' && !RD.isRider())) S.tab = 'account';
  if (S.tab != 'verify') VF.stopCam();
  SO.syncUrl(ADM);
  chrome();
  $('#view').innerHTML = V[S.tab]();
  if (S.tab == 'browse') fill(); // moved from 'shop' 2026-12-02: the search/filter/grid UI this drives now lives on Browse, not Home
  if (S.tab == 'stores' && !S.storeProfileId) { if (S.marketProfileKey) fillMarketProfile(); else fillStores(); } // Stores directory results, or a Market Store Profile's products -- see fillStores()/fillMarketProfile()
  SO.after();
}
const needLogin = (after, msg) => { S.after = after; S.am = 'login'; S.tab = 'account'; render(); scrollTo(0, 0); toast(t(msg || 'needLogin')); };
// Approved Home-screen login gate (2026-12-04), for the five Home quick-action cards (Buy/Sell/Doctor/My
// orders/Deliver) only -- Market prices stays ungated and every other existing needLogin() call site elsewhere
// in the app (add-to-cart, checkout, become-seller, etc.) is untouched. Deliberately leaves S.am unset, unlike
// needLogin() above (which jumps straight to the plain phone/password form): account()'s own
// `if (!m && !S.am) return welcomeHtml()` guard then shows the exact approved welcome screen (farm/tea-plantation
// background, green panel, logo, yellow Log in, outlined Create account, Google, phone) -- the same screen a
// guest already sees tapping the Account tab directly, now also reached from these five cards. S.after still
// carries the originally-requested tab, so a guest who logs in from here lands straight on it (same afterSignIn()
// used everywhere else), and a button tapped while already logged in never gates at all.
const needLoginGate = (after) => { S.after = after; S.am = null; S.tab = 'account'; render(); scrollTo(0, 0); };

// ------------------------------------------------------------------ media helpers
const MAXN = 6, MAXB = 8 * 1048576;
async function sniff(f) {
  const x = Array.from(new Uint8Array(await f.slice(0, 12).arrayBuffer()), (v) => v.toString(16).padStart(2, '0')).join('');
  return x.startsWith('ffd8ff') || x.startsWith('89504e47') || (x.slice(0, 8) == '52494646' && x.slice(16, 24) == '57454250');
}
// Re-encode to JPEG: shrinks the photo and removes location (EXIF) data.
async function shrink(f) {
  let bm; try { bm = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch (e) { bm = await createImageBitmap(f); }
  if (bm.width < 200 || bm.height < 200 || bm.width * bm.height > 50e6) throw 0;
  const s = Math.min(1, 1280 / Math.max(bm.width, bm.height)), c = document.createElement('canvas');
  c.width = Math.round(bm.width * s); c.height = Math.round(bm.height * s);
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close();
  return new Promise((r, j) => c.toBlob((b) => (b ? r(b) : j(0)), 'image/jpeg', 0.82));
}
const rid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (v) => v.toString(16).padStart(2, '0')).join('');
const VIDEO_EXT = { 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };

const ptg = () => t('su');
const mediaOf = (p) => {
  const l = p.prev || p.ph || []; if (!l.length) return `<div class="em" aria-hidden="true">${p.e}</div>`;
  const c = l.find((x) => x.id == p.cv) || l[0];
  return `<button class="cvb" data-a="photos" data-id="${p.id}" aria-label="${esc(p.n)}: ${l.length} photo${l.length > 1 ? 's' : ''}"><img src="${esc(c.u)}" loading="lazy" alt="${esc(p.n)}, ${ptg(p)}"><span class="tag">${ptg(p)}</span>${l.length > 1 ? `<span class="cnt">📷 ${l.length}</span>` : ''}</button>`;
};
// Live Like/Follow row (2026-12-03): real counts from the engagements table (engMine()/engCount(), defined
// further down next to A.prodlike/A.prodfollow, but -- same already-established pattern as marketPriceCardHtml
// above -- already exist by the time this is ever called). Skipped for the unsaved "preview your listing"
// draft (p.id -1 from draft() above), which has no real id to attach an engagement row to. Follow targets the
// seller (p.owner when they have an account, else their listed name) rather than the individual listing, so
// every one of a seller's product cards shares one follower count. Inserted right after the media and before
// the existing title/seller/price/action elements, which keeps all of those exactly as they were -- just one
// new row above them.
const cardHtml = (p) => {
  const real = p.id >= 0;
  const liked = real && engMine('like', 'product', p.id), likeN = real ? engCount('like', 'product', p.id) : 0;
  const fkey = p.owner || p.s;
  const following = real && engMine('follow', 'seller', fkey), followN = real ? engCount('follow', 'seller', fkey) : 0;
  const eng = real ? `<div class="eng-row"><button class="eng-like" data-a="prodlike" data-id="${p.id}" aria-pressed="${liked}" aria-label="${liked ? t('liked') : t('like')} ${esc(p.n)}, ${likeN} likes">${liked ? '❤️' : '🤍'}<span class="eng-n">${likeN}</span></button><button class="eng-follow${following ? ' on' : ''}" data-a="prodfollow" data-id="${esc(fkey)}">${following ? '✓ ' + t('mktFollowing') : t('mktFollow')}<span class="eng-n">${followN}</span></button></div>` : '';
  return `<div class="card${GR.isFeatured(p.id) ? ' feat' : ''}">${GR.isFeatured(p.id) ? `<div class="ftag">${t('gFeatured')}</div>` : ''}${mediaOf(p)}${eng}<div class="pn">${esc(p.n)}</div><div class="mut"><button class="lk sl" data-a="sinfo" data-id="${p.id}">${esc(p.s)}</button>${VF.badge(p.owner)}</div><div class="mut">📍 ${esc(p.y)}</div><div class="mut">${p.owner && S.user && p.owner == S.user.id ? t('yours') : t('dlist')}</div>${p.chem ? `<div class="warn">⚠ ${t('chem')}</div>` : ''}<div class="price">${KES(p.p)} <span class="mut">/ ${esc(p.u)}</span></div>${p.vu ? `<button class="btn out" data-a="video" data-id="${p.id}">▶ ${t('vid')}</button>` : ''}<button class="btn" data-a="add" data-id="${p.id}">${t('add')}</button><button class="btn out" data-a="contact" data-id="${p.id}">📞 ${t('contact')}</button>${VF.waBtn(p.owner, p.n)}<button class="btn out" data-a="share" data-id="${p.id}">↗ ${t('shShare')}</button><button class="lk" data-a="report" data-id="${p.id}">${t('rep')}</button></div>`;
};
const gal = (p, i) => {
  const l = p.prev || p.ph, c = l[i], pt = t('pts');
  return `<div class="gv"><h2>${esc(p.n)}</h2><img class="main" src="${esc(c.u)}" alt="${esc(p.n)}, photo ${i + 1} of ${l.length}, ${ptg(p)}"><div class="mut" style="margin:6px 0"><b>${ptg(p)}</b> · ${pt[c.k] || ''} · ${i + 1}/${l.length}</div><div class="th">${l.map((x, j) => `<button data-a="gal" data-i="${j}" aria-current="${j == i}" aria-label="Photo ${j + 1}"><img src="${esc(x.u)}" alt="" style="width:100%;height:100%;object-fit:cover"></button>`).join('')}</div><div class="note">${t('unv')}</div>${p.prev ? '' : `<label class="f" for="rr">${t('rwhy')}</label><select id="rr">${t('rs').map((x, j) => `<option value="${j}">${x}</option>`).join('')}</select><button class="btn out" data-a="rphoto" data-i="${i}">${t('rph')}</button>`}</div>`;
};
const draft = () => { const f = S.f; return { id: -1, n: f.n.trim() || t('iname'), c: f.c, p: Number(f.p) || 0, u: f.u.trim() || 'unit', s: (me() && (me().biz || me().name)) || 'You', owner: S.user && S.user.id, y: f.y, e: EMO[f.c], mine: 1, chem: f.c == 'input', vu: f.file || '', cv: f.cv, prev: f.imgs.map((i) => ({ id: i.id, u: i.u, k: i.k })) }; };
const photoCard = () => { const f = S.f, pt = t('pts'); return `<div class="card"><div class="pn">📷 ${t('phH')}</div><p class="mut">${t('phN')}</p><input type="file" id="spi" accept="image/jpeg,image/png,image/webp" multiple data-a-change="imgs" aria-label="${t('phH')}" ${f.imgs.length >= MAXN ? 'disabled' : ''}><p class="mut">${t('phS')}</p>${f.imgs.length ? `<div class="pg">${f.imgs.map((i, n) => `<div class="pi"><div class="pw"><img src="${i.u}" alt="Photo ${n + 1} preview"><span class="tag">${t('su')}</span></div><button class="chip" aria-pressed="${f.cv == i.id}" data-a="cover" data-id="${i.id}">${f.cv == i.id ? '★ ' + t('cover') : t('mkcover')}</button><select data-a-change="ptype" data-id="${i.id}" aria-label="Photo type">${Object.keys(pt).map((k) => `<option value="${k}" ${i.k == k ? 'selected' : ''}>${pt[k]}</option>`).join('')}</select><button class="lk" data-a="prm" data-id="${i.id}">${t('prm')}</button></div>`).join('')}</div>` : ''}</div>`; };

function fill() {
  // 2026-12-02: base list is now browseSort()'s own already-shipped "buyer's county first, newest within it,
  // every other county after" order (previously only used by V.browse's separate, simpler grid) instead of
  // plain all(), since the search/category/county filtering UI this function drives moved here from Home onto
  // the same screen as that ordering. browseSort is defined further down but, like everything else fill() calls,
  // exists by the time fill() is ever invoked. Filtering and the isFeatured-first stable sort below are untouched.
  const q = S.q.toLowerCase();
  const l = browseSort(all(), S.profile && S.profile.county).filter((p) => (S.cat == 'all' || p.c == S.cat) && (S.cty == 'All' || p.y == S.cty) && (!q || (p.n + ' ' + p.s).toLowerCase().includes(q)));
  l.sort((a, b) => GR.isFeatured(b.id) - GR.isFeatured(a.id)); // paid, approved Featured products first (stable sort keeps the rest in order)
  // 2026-12-03: display-only narrowing, requested by product -- Browse now shows just the 8 green market-price
  // cards (recommendedHtml(), unchanged) and nothing else: no sponsored/ad cards (#ptop) and no seller-product
  // grid (#list). `l` above is still computed (search/category/county filtering and all underlying data are
  // untouched -- nothing is deleted or altered in Supabase/listings/promos), it's simply no longer rendered.
  // recommendedHtml() is always shown now, not just when no search/filter is active, since it's the only content
  // left on this screen.
  const top = $('#ptop'); if (top) top.innerHTML = '';
  const prec = $('#prec'); if (prec) prec.innerHTML = recommendedHtml();
  $('#list').innerHTML = '';
}
// "Recommended for you" (updated 2026-12-02, superseding the earlier Phase D organic-listing-ranking version
// of this section): per explicit product direction, this section is narrowed, for now, to a VEGETABLES-ONLY
// market-price board -- each card is a market-price reference (vegetable + market/town + price/unit + a
// prominent "MARKET PRICE" label + last-updated date), not an individual seller's product, so it intentionally
// does not reuse cardHtml() or S.listings at all. See src/marketPrices.js for the data-source rules: real,
// verified prices in the live app (not built yet -- a separate backend proposal) vs. clearly-labelled
// illustrative sample prices in this development preview. Fruits, grains and farm inputs are out of scope for
// now but the row shape already carries a `category` field so widening this later needs no redesign.
const fD = (iso) => new Date(iso).toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
// List-row layout (not the grid cards used elsewhere) per the approved visual reference: square photo on the
// left, details on the right, a heart/like icon per card, and Follow + Share for the market/source below the
// details. engMine()/engCount()/mktKey() are defined further down (next to A.mktlike/A.mktfollow) but already
// exist by the time this function is ever called, since the whole module finishes loading before the first
// render(). Love/Follow counts are real, database-backed counters (see the engagements block above) -- not
// fake or hardcoded -- shown right next to each button per the approved design.
const marketPriceCardHtml = (m) => {
  const liked = engMine('like', 'market_price', m.id), likeN = engCount('like', 'market_price', m.id);
  const key = mktKey(m), following = engMine('follow', 'market', key), followN = engCount('follow', 'market', key);
  return `<div class="mkt-row"><button class="mkt-heart" data-a="mktlike" data-id="${m.id}" aria-pressed="${liked}" aria-label="${liked ? t('liked') : t('like')} ${esc(m.vegetable)}, ${likeN} likes">${liked ? '❤️' : '🤍'}<span class="eng-n">${likeN}</span></button><div class="mkt-ph">${m.photo ? `<img src="${esc(m.photo)}" loading="lazy" alt="${esc(m.vegetable)}">` : `<div class="em" aria-hidden="true">${m.emoji || '🥬'}</div>`}</div><div class="mkt-info"><div class="mkt-name">${esc(m.vegetable)}</div><span class="badge-mkt">${t('mktPrice')}</span><div class="mkt-loc">📍 ${esc(m.market)}, ${esc(m.town)}</div><div class="mkt-price">${KES(m.price)} <span class="mkt-unit">/ ${esc(m.unit)}</span></div><div class="mkt-upd">${t('mktUpdated')} ${fD(m.updated_at)}</div>${PREVIEW_MODE ? `<span class="badge-preview">${t('mktSample')}</span>` : ''}<div class="mkt-actions"><button class="${following ? 'on' : ''}" data-a="mktfollow" data-key="${esc(key)}">${following ? '✓ ' + t('mktFollowing') : t('mktFollow')} <span class="eng-n">${followN}</span></button><button data-a="mktshare" data-id="${m.id}">↗ ${t('shShare')}</button></div></div></div>`;
};
const recommendedHtml = () => {
  const l = getMarketPrices(PREVIEW_MODE).filter((m) => m.category == 'vegetable');
  return l.length ? `<h3>${esc(t('recFor'))}</h3><div class="mkt-list">${l.map(marketPriceCardHtml).join('')}</div>` : '';
};
const opts = (a, sel, fn) => a.map((x) => `<option value="${esc(x)}" ${x == sel ? 'selected' : ''}>${fn ? fn(x) : esc(x)}</option>`).join('');

// ------------------------------------------------------------------ orders
const fT = (at) => new Date(at).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' });
const STI = { placed: 0, confirmed: 1, dispatched: 2, received: 3 };
const stL = (o) => { const x = t('sts'), d = o.dm == 'self'; return ({ placed: x.placed, confirmed: x.confirmed, dispatched: d ? x.dispS : x.dispD, received: d ? x.recS : x.recD, declined: x.declined, cancelled: x.cancelled })[o.st] || o.st; };
const canSell = (o) => !!S.user && o.sl == S.user.id, canBuy = (o) => !!S.user && o.b == S.user.id;
const lnk = 'display:flex;align-items:center;justify-content:center;text-decoration:none';
const callB = (ph, waNum) => `<a class="btn out" style="${lnk}" href="tel:+${ph}">📞 ${t('call')} ${showPh(ph)}</a>${waNum ? `<a class="btn out wa" style="${lnk}" href="https://wa.me/${waNum}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}`;
const SG = (o) => ({ placed: 'pending', confirmed: 'confirmed', dispatched: 'confirmed', received: 'completed', declined: 'cancelled', cancelled: 'cancelled' })[o.st] || 'pending';
const OF = ['all', 'pending', 'confirmed', 'completed', 'cancelled'];
const fOrders = (l) => l.filter((o) => S.of == 'all' || SG(o) == S.of);
const ofChips = (l) => `<div class="chips" role="group">${OF.map((k) => `<button class="chip" aria-pressed="${S.of == k}" data-a="ofilt" data-v="${k}">${k == 'all' ? t('all') : t('sg')[k]} (${k == 'all' ? l.length : l.filter((o) => SG(o) == k).length})</button>`).join('')}</div>`;
const sActs = (o) => {
  if (!canSell(o)) return '';
  if (o.st == 'placed') return `<label class="f" for="ot-${o.id}">${t('o_tot')}</label><input type="number" id="ot-${o.id}" min="1" max="10000000" inputmode="numeric" value="${o.t}"><label class="f" for="od-${o.id}">${t('o_dt')}</label><input type="text" id="od-${o.id}" maxlength="200"><p class="mut">${t('o_hint')}</p><button class="btn" data-a="oact" data-x="confirm" data-id="${o.id}">${t('o_cf')}</button><button class="btn out" data-a="oact" data-x="decline" data-id="${o.id}">${t('o_dc')}</button>`;
  if (o.st == 'confirmed') return `<button class="btn" data-a="oact" data-x="dispatch" data-id="${o.id}">${o.dm == 'self' ? t('o_rd') : t('o_dp')}</button><button class="btn" data-a="oact" data-x="complete" data-id="${o.id}">${t('o_mc')}</button><button class="btn out" data-a="oact" data-x="decline" data-id="${o.id}">${t('o_cn')}</button>`;
  if (o.st == 'dispatched') return `<button class="btn" data-a="oact" data-x="complete" data-id="${o.id}">${t('o_mc')}</button>`;
  return '';
};
const bActs = (o) => {
  if (!canBuy(o)) return '';
  if (o.st == 'placed' || o.st == 'confirmed') return `<button class="btn out" data-a="oact" data-x="cancel" data-id="${o.id}">${t('o_cn')}</button>`;
  if (o.st == 'dispatched') return `<button class="btn" data-a="oact" data-x="receive" data-id="${o.id}">${o.dm == 'self' ? t('o_cl') : t('o_rv')}</button>`;
  return '';
};
const orderCard = (o, v) => {
  const idx = STI[o.st], lg = o.log || [], last = lg[lg.length - 1], g = SG(o);
  const lines = (o.items || []).map((i) => `<div class="mut">• ${esc(i.n)} × ${i.q}${i.p ? ' · ' + KES(i.p) + '/' + esc(i.u || '') : ''}</div>`).join('');
  const bu = `${t('o_buyer')}: <b>${esc(o.bn)}</b>${o.bp ? ' · 📞 ' + showPh(o.bp) : ''}`;
  const who = v == 's' ? bu : v == 'a' ? `${bu}<br>${t('o_seller')}: <b>${esc(o.sn)}</b>${VF.badge(o.sl)}` : `${t('o_seller')}: ${esc(o.sn)}${VF.badge(o.sl)}`;
  let ct = '';
  if ((v == 's' || v == 'a') && o.bp) ct = callB(o.bp, o.bp);
  else if (v == 'b' && o.ct && g != 'cancelled') ct = `<button class="btn out" data-a="ocontact" data-id="${o.id}">📞 ${t('contact')}</button>`;
  const adm = v == 'a' ? `<label class="f" for="as-${o.id}">${t('o_as')}</label><select id="as-${o.id}">${OF.slice(1).map((k) => `<option value="${k}" ${g == k ? 'selected' : ''}>${t('sg')[k]}</option>`).join('')}</select><button class="btn out" data-a="oadm" data-id="${o.id}">${t('o_au')}</button>` : '';
  return `<div class="card"><div class="tr" style="padding-top:0"><b>${esc(o.id)}</b><span>${KES(o.ct || o.t)}</span></div><div><span class="bd ${g}">${t('sg')[g]}</span><span class="pn">${stL(o)}</span></div><div class="mut">${who}</div>${lines}${RD.orderLine(o) ? `<div class="mut">${t('o_sub')} ${KES(o.sub || 0)}</div>${RD.orderLine(o)}${o.a ? `<div class="mut">📍 ${esc(o.a)}</div>` : ''}` : `<div class="mut">${t('o_sub')} ${KES(o.sub || 0)} · ${t('dlv')} ${KES(o.fee || 0)}</div><div class="mut">${DEL[o.dm] ? DEL[o.dm][0] : ''}${o.a ? ' · 📍 ' + esc(o.a) : ''}</div>`}${lg[0] ? `<div class="mut">${t('o_date')}: ${fT(lg[0].at)}</div>` : ''}${idx != null ? `<div class="steps" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${i <= idx ? 'on' : ''}"></i>`).join('')}</div>` : ''}${last && last !== lg[0] ? `<div class="mut">↻ ${fT(last.at)}</div>` : ''}${o.ct ? `<div class="mut">${t('o_conf')}: ${KES(o.ct)}${o.ct != o.t ? ` (${t('o_est')}: ${KES(o.t)})` : ''}</div><div class="mut">${t('o_det')}: ${esc(o.cd)}</div>` : ''}${ct}${o.ct && idx >= 1 ? `<div class="note">${t('o_pn')}</div>` : ''}${v == 's' ? sActs(o) : v == 'b' ? bActs(o) : adm}${RD.orderBlock(o, v)}${v == 'a' ? '' : `<button class="lk" data-a="odlg" data-id="${o.id}" data-r="${v}">${(o.disp || []).some((d) => d.by == v) ? t('o_dop') : t('o_rep')}</button>`}<details><summary>${t('o_hist')}</summary>${lg.map((e) => `<div class="tl">${fT(e.at)} · ${t('evt')[e.s == 'received' && e.by == 's' ? 'recS2' : e.s] || e.s} · ${t('o_by')[e.by]}${e.t ? ' · ' + KES(e.t) : ''}${e.to ? ' → ' + t('sg')[SG({ st: e.to })] : ''}</div>`).join('')}</details></div>`;
};

// ------------------------------------------------------------------ views
function sellGate() {
  const m = me(); if (m && m.role == 'seller') return '';
  if (m && m.role == 'rider') return `<h2>${t('sellH')}</h2><div class="card gate"><div class="em" aria-hidden="true">🛵</div><p>${t('rFree')}</p><button class="btn" data-a="tab" data-v="rides">${t('rOpenDash')}</button></div>`;
  if (!m) return `<h2>${t('sellH')}</h2><div class="card gate"><div class="em" aria-hidden="true">🔒</div><p>${t('gateS')}</p><button class="btn" data-a="goauth" data-v="login" data-n="sell">${t('login')}</button><button class="btn out" data-a="goauth" data-v="signup" data-n="sell" data-r="seller">${t('signup')}</button></div>`;
  return `<h2>${t('sellH')}</h2><div class="card gate"><div class="em" aria-hidden="true">🧺</div><p>${t('gateB')}</p><button class="btn" data-a="acct">${t('become')}</button></div>`;
}
const V = {
  // Home screen (2026-12-02 redesign, per the attached visual reference): now a launcher/dashboard, not the
  // search-and-browse screen it used to be. The search box, category chips, sponsored slot (#ptop), Recommended
  // for you (#prec) and the product grid (#list) that used to live here have all moved to V.browse below,
  // verbatim -- see that assignment for the (unchanged) fill()-driven wiring. Guest CTA (Create account/Log in,
  // shown only when !me()) reuses the existing A.goauth action, same as before, just restyled/repositioned.
  // The six action cards are pure navigation: every data-a="tab" target (browse/sell/prices/doctor/orders or
  // cart/rides) is an existing tab with its own existing guards (sellGate(), RD.dash()'s isRider() redirect to
  // Account, needLogin() where relevant) -- nothing new is authorized or exposed by adding a shortcut to it.
  // "My orders" goes to the seller's existing Orders tab for sellers, or Cart (which already lists the buyer's
  // own past orders below the cart itself, see V.cart) for everyone else -- matching moreItems()'s same split.
  shop: () => `<div class="home-redesign"><section class="home-hero" aria-label="${esc(t('tag'))}"><div class="home-hero-bg" aria-hidden="true"><img src="${HERO_BG}" alt="" loading="eager"></div><div class="home-hero-in"><span class="home-badge">${t('homeBadge')}</span><h2 class="home-h">${t('homeH')} <span class="accent">${t('homeHAccent')}</span></h2><p class="home-sub">${t('homeSub')}</p>${!me() ? `<div class="guest-cta home-cta"><button class="btn sun" data-a="goauth" data-v="signup">${t('guestCreate')}</button><button class="btn out home-login" data-a="goauth" data-v="login">${t('guestLogin')}</button></div>` : ''}</div></section><h3 class="home-q">${t('homeQ')}</h3><div class="home-actions"><button class="action-card sel-green" data-a="homeGo" data-v="browse"><span class="ic" aria-hidden="true">🧺</span>${t('homeBuy')}</button><button class="action-card sel-gold" data-a="homeGo" data-v="sell"><span class="ic" aria-hidden="true">➕</span>${t('homeSell')}</button><button class="action-card" data-a="tab" data-v="prices"><span class="ic" aria-hidden="true">📈</span>${t('homePrices')}</button><button class="action-card" data-a="homeGo" data-v="doctor"><span class="ic" aria-hidden="true">🩺</span>${t('homeDoctor')}</button><button class="action-card" data-a="homeGo" data-v="${isSeller() ? 'orders' : 'cart'}"><span class="ic" aria-hidden="true">📦</span>${t('homeOrders')}</button><button class="action-card" data-a="homeGo" data-v="rides"><span class="ic" aria-hidden="true">🛵</span>${t('homeDeliver')}</button></div></div>`,
  prices: () => `<h2>${t('pricesH')}</h2><div class="card">${PRICES.map((r) => `<div class="tr"><div><div class="pn">${r[0]}</div><div class="mut">${r[1]}</div></div><div style="text-align:right"><div class="pn">${KES(r[2])}</div><div class="${r[3] >= 0 ? 'up' : 'dn'}">${r[3] > 0 ? '▲' : r[3] < 0 ? '▼' : '●'} ${Math.abs(r[3])}%</div></div></div>`).join('')}</div><div class="note">${t('pricesN')}</div>`,
  doctor: () => { const d = DOC[S.crop]; return `<h2>${t('docH')}</h2><p class="mut">${t('docP')}</p><div class="chips" role="group">${Object.keys(DOC).map((k) => `<button class="chip" aria-pressed="${k == S.crop}" data-a="crop" data-v="${esc(k)}">${k}</button>`).join('')}</div>${d.map((s, i) => `<button class="opt" aria-pressed="${S.sym === i}" data-a="sym" data-v="${i}">${s[0]}</button>`).join('')}${S.sym !== null ? `<div class="card"><div class="pn">${d[S.sym][1]}</div><p>${d[S.sym][2]}</p><button class="btn" data-a="find">${t('find')}</button></div>` : ''}<div class="note" role="note">⚠ ${t('docS')}</div>`; },
  sell: () => { const g = sellGate(); if (g) return g; const f = S.f; return `<h2>${t('sellH')}</h2><label class="f" for="sn">${t('iname')}</label><input type="text" id="sn" maxlength="40" value="${esc(f.n)}" data-m="f.n"><div class="row"><div><label class="f" for="sc">${t('category')}</label><select id="sc" data-m="f.c" data-r="render">${opts(CATS.slice(1), f.c, (c) => t(c))}</select></div><div><label class="f" for="sy">${t('county')}</label><select id="sy" data-m="f.y">${opts(COUNTIES.slice(1), f.y)}</select></div></div><div class="row"><div><label class="f" for="sp">${t('price')}</label><input type="number" id="sp" inputmode="numeric" min="1" max="1000000" value="${esc(f.p)}" data-m="f.p"></div><div><label class="f" for="su">${t('unit')}</label><input type="text" id="su" maxlength="15" value="${esc(f.u)}" data-m="f.u"></div></div>${f.c == 'input' ? `<label class="ck"><input type="checkbox" data-m="f.ok" ${f.ok ? 'checked' : ''}><span>${t('agro')}</span></label>` : ''}${photoCard()}<div class="card"><label class="f" for="sv">🎥 ${t('vh')}</label><input type="file" id="sv" accept="video/mp4,video/webm,video/quicktime" data-a-change="pv"><video id="vp" controls playsinline ${f.file ? `src="${f.file}"` : ''} style="width:100%;border-radius:10px;display:${f.file ? 'block' : 'none'}"></video></div>${RD.sellCard(f)}<button class="btn out" data-a="preview">${t('prev')}</button><button class="btn sun" data-a="list" ${S.busy ? 'disabled' : ''}>${S.busy ? '…' : t('publish')}</button><div class="note">${t('sellN')}</div>`; },
  cart: () => {
    if (me() && !S.phone) S.phone = showPh(me().phone);
    const c = calc(); let h = `<h2>${t('cart')}</h2>`;
    if (!c.it.length) h += `<p class="mut">${t('empty')}</p>`;
    else {
      h += Object.keys(c.g).map((s) => `<div class="card"><div class="pn">${esc(c.g[s][0][0].s)}${VF.badge(s)}</div>${c.g[s].map(([p, n]) => `<div class="tr"><div><div class="pn"><span aria-hidden="true">${p.e}</span> ${esc(p.n)}</div><div class="mut">${KES(p.p)} / ${esc(p.u)}</div></div><div class="qty"><button data-a="chg" data-id="${p.id}" data-d="-1" aria-label="−">−</button><span>${n}</span><button data-a="chg" data-id="${p.id}" data-d="1" aria-label="+">+</button></div></div>`).join('')}${RD.cartChoice(s, c.g[s])}</div>`).join('') +
        `<div class="card"><div class="tr"><b>${t('tot')}</b><b>${KES(c.sub)}</b></div><div class="mut">${t('dFeeN')}</div></div><p class="mut">${t('sepR')}</p>
 <label class="f" for="ad">${t('dAddr')}</label><input type="text" id="ad" maxlength="120" autocomplete="street-address" value="${esc(S.addr)}" data-m="addr"><label class="f" for="ph">${t('phone')}</label><input type="tel" id="ph" inputmode="tel" autocomplete="tel" maxlength="16" value="${esc(S.phone)}" data-m="phone"><label class="ck"><input type="checkbox" data-m="agree" ${S.agree ? 'checked' : ''}><span>${t('agree')} <button class="lk" data-a="info" style="display:inline">${t('info')}</button></span></label>${me() ? '' : `<p class="mut">🔒 ${t('payLogin')}</p>`}${RD.isRider() ? `<p class="mut">${t('rNoOrder')}</p>` : ''}<button class="btn" data-a="pay" ${S.busy || !RD.cartReady(c.g) ? 'disabled' : ''}>${t('pay')} · ${KES(c.sub)}</button><div class="note">${t('escrow')}</div><div class="note">${t('o_dev')}</div>`;
    }
    const mo = S.orders.filter((o) => S.user && o.b == S.user.id);
    if (mo.length) h += `<h2 style="margin-top:18px">${t('ord')}</h2>` + mo.map((o) => orderCard(o, 'b')).join('');
    return h;
  },
  orders: () => { const m = me(), mine = S.orders.filter((o) => o.sl == m.id), l = fOrders(mine); return `<h2>📋 ${t('orders')}</h2><div class="note">${t('o_dn2')}</div>${ofChips(mine)}${l.length ? l.map((o) => orderCard(o, 's')).join('') : `<p class="mut">${mine.length ? t('o_none2') : t('o_none')}</p>`}`; },
  admin: () => {
    const L = S.listings, gm = S.orders.filter((o) => o.st != 'declined' && o.st != 'cancelled').reduce((a, o) => a + (o.ct || o.t), 0);
    const st = [['Live listings', L.filter((p) => !p.hidden).length], ['Hidden listings', L.filter((p) => p.hidden).length], ['Agrochemical listings', L.filter((p) => p.chem && !p.hidden).length], ['Orders', S.orders.length], ['Order value (not payments)', KES(gm)], ['Open reports', S.reports.length], ['Accounts', S.accounts.length], ['Seller accounts', S.accounts.filter((a) => a.role == 'seller').length]];
    return `<h2>Admin dashboard</h2><div class="grid">${st.map((s) => `<div class="card"><div class="mut">${s[0]}</div><div class="price" style="font-size:22px">${s[1]}</div></div>`).join('')}</div>
<h2 style="margin-top:18px">Reports</h2>${S.reports.length ? S.reports.map((r) => `<div class="card"><div class="pn">${esc(r.name)}</div><div class="mut">${r.kind} report${r.why ? ' · ' + esc(r.why) : ''} · ${fT(r.created_at)}</div>${r.kind == 'photo' ? `<img src="${esc(mediaUrl(r.photo))}" alt="Reported photo" class="thm"><button class="btn" data-a="rph" data-id="${r.id}">Remove photo</button>` : ''}${r.kind != 'order' ? `<button class="btn" data-a="rhide" data-id="${r.id}">Hide listing</button>` : ''}<button class="btn out" data-a="rdis" data-id="${r.id}">Dismiss</button></div>`).join('') : '<p class="mut">No open reports.</p>'}
<h2 style="margin-top:18px">All listings</h2><div class="card">${L.length ? L.map((p) => `<div class="tr"><div><div class="pn"><span aria-hidden="true">${p.e}</span> ${esc(p.n)}</div><div class="mut">${esc(p.s)} · ${esc(p.y)} · ${KES(p.p)}${p.chem ? ' · ⚠ agrochemical' : ''}${p.ph.length ? ' · 📷 ' + p.ph.length : ''}${p.hidden ? ' · hidden' : ''}</div></div><button class="chip" data-a="${p.hidden ? 'unhide' : 'hide'}" data-id="${p.id}">${p.hidden ? 'Unhide' : 'Hide'}</button></div>`).join('') : '<p class="mut">No listings yet.</p>'}</div>
<h2 style="margin-top:18px">Accounts</h2>${S.accounts.length ? `<div class="card">${S.accounts.map((a) => `<div class="tr"><div><div class="pn">${esc(a.name)} <span class="badge">${a.role}</span></div><div class="mut">${maskPh(a.phone)} · ${esc(a.county)}${a.biz ? ' · ' + esc(a.biz) : ''}</div></div></div>`).join('')}</div>` : '<p class="mut">No accounts yet.</p>'}
${VF.adminSection()}${GR.adminSection()}${SO.adminSection()}${RD.adminSection()}
<h2 style="margin-top:18px">Orders (${S.orders.length})</h2>${ofChips(S.orders)}${(() => { const l = fOrders(S.orders); return l.length ? l.map((o) => orderCard(o, 'a')).join('') : `<p class="mut">${t('o_none2')}</p>`; })()}
<button class="btn out" data-a="tab" data-v="shop">← Back to shop</button>`;
  },
  account: () => {
    const m = me(), f = S.af;
    if (!m && GG.needsProfile() && !ADM) return GG.completeView(); // signed in with Google, profile not finished yet
    if (!m && ADM) { // Admin page: standalone sign-in screen (same login logic as the marketplace)
      S.am = 'login'; const f = S.af;
      return `<div class="alog"><div class="alog-ic" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div><h2>${t('admTitle')}</h2><p class="alog-sub">Shamba Soko</p>
<div class="alog-card" id="authf"><button class="alog-g" data-a="google">${GG.logo}<span>${t('admGoogle')}</span></button><div class="alog-or"><span>${t('admOr')}</span></div><label for="ap">${t('admPhone')}</label><div class="alog-in"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg><input type="tel" id="ap" inputmode="tel" autocomplete="tel" maxlength="16" placeholder="0712345678" value="${esc(f.phone)}" data-m="af.phone"></div>
<label for="aw">${t('pwl')}</label><div class="alog-in"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><input type="${S.spw ? 'text' : 'password'}" id="aw" maxlength="64" autocomplete="current-password" placeholder="••••••••" value="${esc(f.pw)}" data-m="af.pw"></div>
<label class="alog-ck"><input type="checkbox" data-a-change="spw" ${S.spw ? 'checked' : ''}><span>${t('show')}</span></label><p class="err" id="aerr" role="alert"></p>
<button class="alog-btn" data-a="auth" ${S.busy ? 'disabled' : ''}>${S.busy ? '…' : t('admSignIn')}</button><button class="alog-lk" data-a="forgot">${t('forgot')}</button></div></div>`;
    }
    // Welcome/login screen (2026-12-02): a path-choice screen (see welcomeHtml() above) comes before this
    // existing form -- shown only once the user has actually picked Log in / Create account / Continue with
    // phone (S.am set by A.goauth, called from welcomeHtml()'s buttons). Nothing inside the form below changed.
    if (!m && !S.am) return welcomeHtml();
    if (!m) {
      // Marketplace login/signup (Phase B reskin, trimmed 2026-12-02: the old ulog-ic icon + h2 title + "Shamba
      // Soko" subtitle duplicated the brand mark now shown on welcomeHtml() just before this screen, so it's
      // replaced by a plain back-to-welcome link; every field, data-m/data-a binding and conditional below is
      // otherwise unchanged from before).
      const su = S.am == 'signup', pt = S.spw ? 'text' : 'password';
      const phoneIc = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>`;
      const lockIc = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>`;
      return `<div class="ulog"><button class="lk" data-a="setam" data-v="">← ${t('back')}</button><h2>${su ? t('signup') : t('login')}</h2><div class="ulog-card" id="authf">${GG.button(su ? t('gUp') : t('gCont'))}${su ? `<div class="mut" style="margin-bottom:6px">${t('iam')}</div>${['buyer', 'seller', 'rider'].map((r) => `<button class="opt" aria-pressed="${f.role == r}" data-a="role" data-v="${r}">${t(r == 'buyer' ? 'roleB' : r == 'seller' ? 'roleS' : 'roleR')}</button>`).join('')}<label class="f" for="an">${t('fname')}</label><input type="text" id="an" maxlength="40" autocomplete="name" value="${esc(f.name)}" data-m="af.name">${f.role == 'seller' ? `<label class="f" for="ab">${t('biz')}</label><input type="text" id="ab" maxlength="40" autocomplete="organization" value="${esc(f.biz)}" data-m="af.biz">` : ''}<label class="f" for="ay">${t('county')}</label><select id="ay" data-m="af.y">${opts(COUNTIES.slice(1), f.y)}</select>` : ''}<label class="f" for="ap">${t('lphone')}</label><div class="ulog-in">${phoneIc}<input type="tel" id="ap" inputmode="tel" autocomplete="tel" maxlength="16" value="${esc(f.phone)}" data-m="af.phone"></div><label class="f" for="aw">${su ? t('pw') : t('pwl')}</label><div class="ulog-in">${lockIc}<input type="${pt}" id="aw" maxlength="64" autocomplete="${su ? 'new-password' : 'current-password'}" value="${esc(f.pw)}" data-m="af.pw"></div>${su ? `<label class="f" for="aw2">${t('pw2')}</label><div class="ulog-in">${lockIc}<input type="${pt}" id="aw2" maxlength="64" autocomplete="new-password" value="${esc(f.pw2)}" data-m="af.pw2"></div>` : ''}<label class="ck"><input type="checkbox" data-a-change="spw" ${S.spw ? 'checked' : ''}><span>${t('show')}</span></label><p class="err" id="aerr" role="alert"></p><button class="ulog-btn" data-a="auth" ${S.busy ? 'disabled' : ''}>${S.busy ? '…' : su ? t('signup') : t('login')}</button>${su ? '' : `<button class="lk forgot" data-a="forgot">🔑 ${t('forgot')}</button>`}<div class="authalt"><span>${su ? t('haveaccQ') : t('noaccQ')}</span><button class="btn out" data-a="goauth" data-v="${su ? 'login' : 'signup'}">${su ? t('login') : t('signup')}</button></div></div><div class="note">${t('accN')}</div></div>`;
    }
    const mine = S.listings.filter((p) => p.owner == m.id), so = S.orders.filter((o) => o.sl == m.id), bo = S.orders.filter((o) => o.b == m.id);
    return `<h2>${t('acct')}</h2><div class="card"><div class="pn">${esc(m.name)}${VF.badge(m.id)} <span class="badge">${t(m.role)}</span>${isAdmin() ? ` <span class="badge">${t('admin')}</span>` : ''}</div>${m.biz ? `<div class="mut">🏪 ${esc(m.biz)}</div>` : ''}<div class="mut">📞 ${showPh(m.phone)}</div><div class="mut">📍 ${esc(m.county)}</div><div class="mut">${t('since')} ${new Date(m.created_at).toLocaleDateString('en-KE')}</div></div>${isAdmin() ? `<button class="btn sun" data-a="admin">🛡️ ${t('adminD')}</button>` : ''}` +
      (m.role == 'rider' ? `${VF.notesCard()}${RD.accountCard()}` : m.role == 'buyer' ? `${VF.notesCard()}<div class="card"><div class="pn">${t('become')}</div><p class="mut">${t('becomeN')}</p><label class="f" for="ab">${t('biz')}</label><input type="text" id="ab" maxlength="40" autocomplete="organization" value="${esc(f.biz)}" data-m="af.biz"><button class="btn sun" data-a="become">${t('become')}</button></div>` :
        `${VF.notesCard()}${GR.accountButton()}${SO.shopButton()}${VF.accountCard()}${VF.waCard()}<h2 style="margin-top:18px">${t('myl')}</h2><div class="card">${mine.length ? mine.map((p) => `<div class="tr"><div><div class="pn"><span aria-hidden="true">${p.e}</span> ${esc(p.n)}</div><div class="mut">${KES(p.p)} / ${esc(p.u)}${p.hidden ? ' · ' + t('hid') : ''}</div>${RD.listingChips(p)}</div><button class="chip" data-a="rml" data-id="${p.id}">${t('prm')}</button></div>`).join('') : `<p class="mut">${t('nol')}</p>`}<button class="btn" data-a="tab" data-v="sell">➕ ${t('sellH')}</button></div><h2 style="margin-top:18px">${t('soldH')}</h2><button class="btn out" data-a="tab" data-v="orders">📋 ${t('orders')} (${so.length})</button>`) +
      `<h2 style="margin-top:18px">${t('ord')}</h2>${bo.length ? `<button class="btn out" data-a="tab" data-v="cart">${t('ord')} (${bo.length}) →</button>` : `<p class="mut">${t('noord')}</p>`}${GG.linkCard()}<button class="btn out" data-a="logout" style="margin-top:14px">${t('logout')}</button><button class="lk" data-a="delacc">${t('del')}</button><div class="note">${t('accN')}</div>`;
  },
};

const fTx = (at) => fT(at);
const dlgOpen = (h) => { $('#dc').innerHTML = h; if (!$('#dlg').open) $('#dlg').showModal(); };
const findL = (id) => S.listings.find((x) => x.id == id);
const ofind = (id) => S.orders.find((o) => o.id == id);

async function afterSignIn() {
  await refreshAll();
  const a = me(); if (!a) return;
  S.of = 'all'; S.af = blankAf(a.county); S.spw = false; S.phone = showPh(a.phone); S.f.y = a.county;
  toast(t('welcome') + a.name.split(' ')[0]);
  S.tab = S.after || 'shop'; S.after = null;
  if (S.pend) { const pp = findL(S.pend); if (pp && !isSeller() && pp.owner != a.id) { S.cart[S.pend] = Math.min(99, (S.cart[S.pend] || 0) + 1); save(); } S.pend = null; }
  render(); scrollTo(0, 0);
}
async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) { toast(errMsg(error)); return { error }; }
  return { data };
}
async function guarded(fn) { if (S.busy) return; S.busy = true; try { await fn(); } catch (e) { toast(errMsg(e)); } finally { S.busy = false; } }

// ------------------------------------------------------------------ verification (optional blue tick)
const VF = createVerify({ S, t, esc, KES, sb, toast, dlgOpen, rpc, guarded, errMsg, opts, COUNTIES, showPh, rid, normPh, V, fT: fTx, render: () => render() });

// ------------------------------------------------------------------ actions
const A = {
  tab: (d) => { S.pend = null; if (d.v == 'cart' && !me()) return needLogin('cart'); if (d.v == 'orders') S.of = 'all'; S.tab = d.v; render(); scrollTo(0, 0); if (['cart', 'orders', 'admin', 'account', 'grow', 'rides'].includes(d.v)) reloadOrders(); },
  // Home quick-action gate (2026-12-04): Buy goods/Sell goods/Crop doctor/My orders/Deliver orders. A logged-in
  // user hits this with me() already true, so it just delegates straight to the normal A.tab above -- identical
  // behaviour to today, nothing added on that path. A guest gets routed to the welcome/login screen instead
  // (needLoginGate), with d.v remembered so they land on the same destination the moment they sign in.
  homeGo: (d) => { if (!me()) return needLoginGate(d.v); A.tab(d); },
  cat: (d) => { S.cat = d.v; render(); },
  add: (d) => {
    const pp = findL(d.id); if (!pp || pp.hidden) return toast(t('pvonly'));
    if (S.user && pp.owner == S.user.id) return toast(t('own'));
    if (!me()) { S.pend = pp.id; return needLogin('shop'); }
    if (isSeller()) return toast(t('o_sno'));
    S.cart[pp.id] = Math.min(99, (S.cart[pp.id] || 0) + 1); toast(t('added')); save(); chrome();
  },
  chg: (d) => { const n = (S.cart[d.id] || 0) + +d.d; if (n <= 0) delete S.cart[d.id]; else S.cart[d.id] = Math.min(99, n); save(); render(); },
  dm: (d) => { S.dm = d.v; render(); },
  crop: (d) => { S.crop = d.v; S.sym = null; render(); },
  sym: (d) => { S.sym = +d.v; render(); },
  // find() targets 'browse' now (fixed 2026-12-02 redesign) -- see gopen/gshop in grow.js for why.
  find: () => { const s = DOC[S.crop][S.sym]; S.cat = s[3]; S.q = s[4]; S.cty = 'All'; S.tab = 'browse'; render(); scrollTo(0, 0); },
  lang: () => { menu(false); S.lang = S.lang == 'en' ? 'sw' : 'en'; save(); render(); },
  info: () => { menu(false); dlgOpen(LEGAL); },
  menu: () => menu(),
  mlogout: () => { menu(false); A.logout(); },
  settings: () => { menu(false); S.tab = 'settings'; render(); scrollTo(0, 0); },
  setlang: (d) => { if (S.lang != d.v) { S.lang = d.v; save(); render(); } },
  // Home: the logo, the title and the first tab all go back to the start of the shop.
  home: () => { if (ADM) { location.href = '/'; return; } menu(false); S.q = ''; S.cat = 'all'; S.cty = 'All'; S.tab = 'shop'; render(); scrollTo(0, 0); },
  close: () => $('#dlg').close(),
  report: (d) => guarded(async () => {
    if (d.id == '-1') return toast(t('pvonly'));
    if (!me()) return needLogin('shop', 'needLoginR');
    const r = await rpc('report_listing', { p_listing: +d.id, p_why: '' }); if (!r.error) toast(t('reped'));
  }),
  admin: () => { S.tab = 'admin'; render(); scrollTo(0, 0); reloadOrders(); },
  rdis: (d) => guarded(async () => { if (!(await rpc('admin_dismiss_report', { p_report: +d.id })).error) { await loadAdmin(); render(); } }),
  rhide: (d) => guarded(async () => { const r = S.reports.find((x) => x.id == d.id); if (!r) return; if ((await rpc('admin_set_hidden', { p_listing: +r.ref, p_hidden: true })).error) return; await rpc('admin_dismiss_report', { p_report: r.id }); await Promise.all([loadListings(), loadAdmin()]); render(); }),
  hide: (d) => guarded(async () => { if (!(await rpc('admin_set_hidden', { p_listing: +d.id, p_hidden: true })).error) { await loadListings(); render(); } }),
  unhide: (d) => guarded(async () => { if (!(await rpc('admin_set_hidden', { p_listing: +d.id, p_hidden: false })).error) { await loadListings(); render(); } }),
  rph: (d) => guarded(async () => { const r = await rpc('admin_remove_photo', { p_report: +d.id }); if (r.error) return; if (r.data) await sb.storage.from(BUCKET).remove([r.data]); await Promise.all([loadListings(), loadAdmin()]); render(); }),
  video: (d) => { const p = +d.id == -1 ? draft() : findL(d.id); if (p && p.vu) dlgOpen(`<h2>${esc(p.n)}</h2><video src="${esc(p.vu)}" controls playsinline></video>${p.id == -1 ? '' : `<button class="btn" data-a="add" data-id="${p.id}">${t('add')}</button>`}`); },
  pv: (el) => {
    const f = el.files[0], v = $('#vp'); if (S.f.file) URL.revokeObjectURL(S.f.file); S.f.file = null; S.f.fileObj = null; v.style.display = 'none';
    if (!f) return; if (!VIDEO_EXT[f.type] || f.size > 20 * 1048576) { el.value = ''; toast(t('bv')); return; }
    S.f.file = URL.createObjectURL(f); S.f.fileObj = f; v.src = S.f.file; v.style.display = 'block';
  },
  list: () => guarded(async () => {
    if (!me()) return needLogin('sell'); if (!isSeller()) return toast(t('needSeller'));
    const f = S.f, n = f.n.trim(), p = Number(f.p), u = f.u.trim() || 'unit';
    if (n.length < 2 || n.length > 40) return toast(t('bn')); if (!(p >= 1 && p <= 1000000)) return toast(t('bp')); if (f.c == 'input' && !f.ok) return toast(t('ba'));
    if (f.sr === false && f.br === false) return toast(t('dNeed'));
    render();
    const uid = S.user.id, uploaded = [];
    const up = async (path, blob, type) => { const { error } = await sb.storage.from(BUCKET).upload(path, blob, { contentType: type, upsert: false }); if (error) throw error; uploaded.push(path); };
    try {
      const photos = [];
      for (const i of f.imgs) { const path = `${uid}/${rid()}.jpg`; await up(path, i.b, 'image/jpeg'); photos.push({ path, k: i.k, local: i.id }); }
      let video = null;
      if (f.fileObj) { video = `${uid}/${rid()}.${VIDEO_EXT[f.fileObj.type]}`; await up(video, f.fileObj, f.fileObj.type); }
      const cover = (photos.find((x) => x.local == f.cv) || photos[0] || {}).path || null;
      const { error } = await sb.from('listings').insert({ owner: uid, seller_name: '-', name: n, category: f.c, price: Math.round(p), unit: u, county: f.y, photos: photos.map(({ path, k }) => ({ path, k })), cover, video, seller_rider: f.sr !== false, buyer_rider: f.br !== false });
      if (error) throw error;
    } catch (e) {
      if (uploaded.length) await sb.storage.from(BUCKET).remove(uploaded);
      toast(errMsg(e)); S.busy = false; render(); return;
    }
    f.imgs.forEach((i) => URL.revokeObjectURL(i.u)); if (f.file) URL.revokeObjectURL(f.file);
    S.f = { n: '', c: 'produce', y: f.y, p: '', u: '', ok: false, file: null, fileObj: null, imgs: [], cv: '' };
    S.cat = 'all'; S.q = ''; S.cty = 'All'; S.tab = 'shop';
    await loadListings(); toast(t('listed')); S.busy = false; render(); scrollTo(0, 0);
  }),
  pay: () => guarded(async () => {
    if (!me()) return needLogin('cart');
    const c = calc(), ph = normPh(S.phone); if (!c.it.length) return;
    if (!ph) return toast(t('badph')); if (S.addr.trim().length < 5) return toast(t('badaddr')); if (!RD.cartReady(c.g)) return toast(t('dChoose')); if (!S.agree) return toast(t('badag'));
    const r = await rpc('place_orders_v2', { p_items: c.it.map(([p, q]) => ({ id: p.id, q })), p_delivery: Object.fromEntries(Object.keys(c.g).map((sid) => [sid, S.dch[sid]])), p_address: S.addr.trim(), p_phone: ph });
    if (r.error) { await loadListings(); render(); return; }
    S.cart = {}; save(); await loadOrders(); toast(t('placed')); S.busy = false; render();
  }),
  imgs: async (el) => {
    const fs = [...el.files]; el.value = ''; let bad = 0;
    for (const f of fs) {
      if (S.f.imgs.length >= MAXN) { toast(t('pmax')); break; }
      if (f.size > MAXB) { bad++; continue; }
      try { if (!(await sniff(f))) { bad++; continue; } const b = await shrink(f), id = 'ph' + rid(); S.f.imgs.push({ id, b, u: URL.createObjectURL(b), k: 'product' }); if (!S.f.cv) S.f.cv = id; } catch (e) { bad++; }
    }
    if (bad) toast(t('pbad')); render();
  },
  cover: (d) => { S.f.cv = d.id; render(); },
  ptype: (el) => { const i = S.f.imgs.find((x) => x.id == el.dataset.id); if (i) i.k = el.value; },
  prm: (d) => { const i = S.f.imgs.find((x) => x.id == d.id); if (i) URL.revokeObjectURL(i.u); S.f.imgs = S.f.imgs.filter((x) => x.id != d.id); if (S.f.cv == d.id) S.f.cv = S.f.imgs[0] ? S.f.imgs[0].id : ''; render(); },
  preview: () => dlgOpen(`<h2>${t('pvh')}</h2><div class="grid" style="grid-template-columns:1fr">${cardHtml(draft())}</div><p class="mut">${t('pvn')}</p>`),
  photos: (d) => { const p = +d.id == -1 ? draft() : findL(d.id); if (!p || !(p.prev || p.ph || []).length) return; S.gal = { id: +d.id, i: 0 }; dlgOpen(gal(p, 0)); },
  gal: (d) => { const p = S.gal.id == -1 ? draft() : findL(S.gal.id); if (p) { S.gal.i = +d.i; $('#dc').innerHTML = gal(p, +d.i); } },
  rphoto: (d) => guarded(async () => {
    const p = findL(S.gal.id), c = p && p.ph && p.ph[+d.i]; if (!c) return;
    if (!me()) { $('#dlg').close(); return needLogin('shop', 'needLoginR'); }
    const r = await rpc('report_listing', { p_listing: p.id, p_why: TX.en.rs[+$('#rr').value], p_photo: c.id });
    if (!r.error) { $('#dlg').close(); toast(t('reped')); }
  }),
  ofilt: (d) => { S.of = d.v; render(); },
  oact: (d) => guarded(async () => {
    const o = ofind(d.id); if (!o) return; const args = { p_id: o.id, p_action: d.x };
    if (d.x == 'confirm') {
      const tt = Math.round(Number($('#ot-' + o.id).value)), det = $('#od-' + o.id).value.trim();
      if (!(tt >= 1 && tt <= 10000000)) return toast(t('o_etot')); if (det.length < 5) return toast(t('o_edet'));
      args.p_total = tt; args.p_details = det;
    }
    if (!(await rpc('order_action', args)).error) { await loadOrders(); toast(t('o_done')); S.busy = false; render(); }
  }),
  oadm: (d) => guarded(async () => {
    if (!isAdmin()) return toast(t('noAdmin'));
    const m = { pending: 'placed', confirmed: 'confirmed', completed: 'received', cancelled: 'cancelled' }[$('#as-' + d.id).value];
    if (!(await rpc('admin_set_order_status', { p_id: d.id, p_status: m })).error) { await loadOrders(); toast(t('o_done')); S.busy = false; render(); }
  }),
  odlg: (d) => { const o = ofind(d.id), v = d.r; if (!o || (v == 'b' ? !canBuy(o) : !canSell(o))) return; dlgOpen(`<h2>${t('o_dh')}</h2><div class="mut">${esc(o.id)}</div><label class="f" for="dr">${t('o_dw')}</label><select id="dr">${t(v == 'b' ? 'o_rb' : 'o_rs').map((x, i) => `<option value="${i}">${x}</option>`).join('')}</select><label class="f" for="dn">${t('o_dn')}</label><input type="text" id="dn" maxlength="200"><button class="btn" data-a="odsub" data-id="${esc(o.id)}" data-r="${v}">${t('o_ds')}</button>`); },
  odsub: (d) => guarded(async () => {
    const v = d.r, why = TX.en[v == 'b' ? 'o_rb' : 'o_rs'][+$('#dr').value] || 'Other', note = $('#dn').value.trim().slice(0, 200);
    if (!(await rpc('order_dispute', { p_id: d.id, p_why: why, p_note: note })).error) { $('#dlg').close(); toast(t('o_dsent')); await loadOrders(); S.busy = false; render(); }
  }),
  ocontact: (d) => guarded(async () => {
    const o = ofind(d.id); if (!o) return;
    const it = (o.items || [])[0]; const r = it ? await sb.rpc('seller_contact', { p_listing: it.id }) : { data: null };
    dlgOpen(`<h2>${t('ctH')}</h2><div class="pn">${esc(o.sn)}</div>${r.data ? callB(r.data.phone) : `<p class="mut">${t('o_nocontact')}</p>`}${VF.waBtn(o.sl)}<div class="note">${t('ctTip')}</div>`);
  }),
  sinfo: (d) => { const p = findL(d.id); if (!p) return; const n = all().filter((x) => x.owner == p.owner).length; dlgOpen(`<h2>${esc(p.s)}${VF.badge(p.owner)}</h2><div class="mut">📍 ${esc(p.y)} · ${n} ${t(n == 1 ? 'sListing' : 'sListings')}</div>${VF.badge(p.owner) ? `<p class="mut">${t('vBadge')}</p>` : ''}<button class="btn" data-a="contact" data-id="${p.id}">📞 ${t('contact')}</button>${VF.waBtn(p.owner, p.n, '')}<button class="btn out" data-a="sshop" data-id="${p.id}">${t('sSee')}</button><button class="btn out" data-a="rprofile" data-id="${p.id}">${t('sProfile')}</button>`); },
  // sshop() targets 'browse' now (fixed 2026-12-02 redesign) -- see gopen/gshop in grow.js for why.
  sshop: (d) => { const p = findL(d.id); if (!p) return; $('#dlg').close(); S.q = p.s; S.cat = 'all'; S.cty = 'All'; S.tab = 'browse'; render(); scrollTo(0, 0); },
  // 2026-12-03: Store Profile redesign. Was a dialog (dlgOpen); now a real in-app page so the bottom nav and
  // header stay visible and functional behind it, matching the approved screenshot (back arrow + nav bar both
  // on screen at once). Still reached the same way, from the same places (sinfo dialog's "View store profile"
  // button, "All Stores"), with the same d.id (a listing id, used only to look up its owner) -- just renders
  // via S.tab='stores' + S.storeProfileId instead of dlgOpen. See V.stores()/storeProfileHtml() below.
  rprofile: (d) => { const p = findL(d.id); if (!p) return; $('#dlg').close(); S.storeProfileId = p.owner; S.storeProfTab = 'store'; S.storeCat = 'all'; S.tab = 'stores'; render(); scrollTo(0, 0); },
  storeback: () => { S.storeProfileId = null; render(); scrollTo(0, 0); },
  stprofTab: (d) => { S.storeProfTab = d.v; render(); },
  stprofCat: (d) => { S.storeCat = d.v; render(); },
  acct: () => { S.tab = 'account'; if (!me()) S.am = 'login'; render(); scrollTo(0, 0); },
  goauth: (d) => { S.am = d.v; if (d.n) S.after = d.n; if (d.r) S.af.role = d.r; S.tab = 'account'; render(); scrollTo(0, 0); },
  setam: (d) => { S.am = d.v || null; render(); scrollTo(0, 0); }, // back-to-welcome link on the login/signup form
  role: (d) => { S.af.role = d.v; render(); },
  spw: (el) => { S.spw = el.checked; render(); },
  forgot: () => dlgOpen(`<h2>${t('forgot')}</h2><p>${t('forgotN')}</p>`),
  auth: async () => {
    if (S.busy) return;
    const f = S.af, su = S.am == 'signup', er = (m) => { const e = $('#aerr'); if (e) e.textContent = m; toast(m); };
    const ph = normPh(f.phone);
    if (su) {
      const n = f.name.trim().replace(/\s+/g, ' '), b = f.biz.trim();
      if (n.length < 2 || n.length > 40) return er(t('eName'));
      if (f.role == 'seller' && b.length < 2) return er(t('eBiz'));
      if (!ph) return er(t('badph'));
      if (f.pw.length < 8) return er(t('ePw'));
      if (f.pw !== f.pw2) return er(t('ePw2'));
      S.busy = true; render();
      const { data, error } = await sb.auth.signUp({ email: phoneEmail(ph), password: f.pw, options: { data: { name: n, role: f.role, biz: f.role == 'seller' ? b : '', phone: ph, county: f.y } } });
      S.busy = false;
      if (error || !data.session) { render(); return er(error ? errMsg(error) : t('eErr')); }
    } else {
      if (!ph || !f.pw) return er(t('eBad'));
      S.busy = true; render();
      const { error } = await sb.auth.signInWithPassword({ email: phoneEmail(ph), password: f.pw });
      S.busy = false;
      if (error) { render(); return er(errMsg(error)); }
    }
    await afterSignIn();
  },
  logout: async () => { await sb.auth.signOut(); S.user = null; S.profile = null; S.admin = false; S.orders = []; S.phone = ''; S.am = null; S.af = blankAf(); S.tab = 'shop'; toast(t('bye')); render(); scrollTo(0, 0); },
  become: () => guarded(async () => {
    const b = S.af.biz.trim(); if (!me()) return needLogin('account'); if (b.length < 2) return toast(t('eBiz'));
    if ((await rpc('become_seller', { p_biz: b })).error) return;
    S.af.biz = ''; await loadProfile(); S.cart = {}; save(); toast(t('nowSeller')); S.busy = false; render();
  }),
  rml: (d) => guarded(async () => {
    const p = findL(d.id); if (!p || !S.user || p.owner != S.user.id) return;
    const { error } = await sb.from('listings').delete().eq('id', p.id); if (error) return toast(errMsg(error));
    const files = [...p.ph.map((x) => x.id), p.video].filter(Boolean); if (files.length) await sb.storage.from(BUCKET).remove(files);
    delete S.cart[p.id]; save(); await loadListings(); S.busy = false; render();
  }),
  delacc: () => dlgOpen(`<h2>${t('del')}</h2><p>${t('delq')}</p><button class="btn" style="background:var(--red)" data-a="delok">${t('del')}</button>`),
  delok: () => guarded(async () => {
    if (!S.user) return;
    const mine = S.listings.filter((p) => p.owner == S.user.id), files = mine.flatMap((p) => [...p.ph.map((x) => x.id), p.video]).filter(Boolean);
    if (files.length) await sb.storage.from(BUCKET).remove(files);
    // Verification records and photos are kept for their retention period and deleted automatically afterwards.
    if ((await rpc('withdraw_my_verifications', {})).error) return;
    if ((await rpc('delete_my_account', {})).error) return;
    await sb.auth.signOut().catch(() => {});
    S.user = null; S.profile = null; S.admin = false; S.orders = []; S.cart = {}; save(); S.phone = '';
    $('#dlg').close(); S.tab = 'shop'; await loadListings(); toast(t('deleted')); S.busy = false; render(); scrollTo(0, 0);
  }),
  contact: (d) => guarded(async () => {
    const p = findL(d.id); if (!p) return;
    if (!me()) return needLogin('shop', 'needLoginC');
    if (p.owner == S.user.id) return toast(t('own'));
    const r = await sb.rpc('seller_contact', { p_listing: p.id }); const c = r.data;
    dlgOpen(`<h2>${t('ctH')}</h2><div class="pn">${esc(p.s)}${VF.badge(p.owner)}</div><div class="mut">${esc(p.n)} · 📍 ${esc(p.y)}</div>${c ? `<a class="btn" style="${lnk}" href="tel:+${c.phone}">📞 ${t('call')} ${showPh(c.phone)}</a>` : `<p class="mut">${t('ctNone')}</p>`}${VF.waBtn(p.owner, p.n, '')}<div class="note">${t('ctTip')}</div>`);
  }),
};
V.verify = () => VF.view();
Object.assign(A, VF.actions);
// ------------------------------------------------------------------ grow your business (optional paid promotions)
const GR = createGrow({ S, t, esc, KES, sb, toast, rpc, guarded, VF, V, fT: fTx, render: () => render() });
V.grow = () => GR.view();
Object.assign(A, GR.actions);
// ------------------------------------------------------------------ sharing links and admin social media
const SO = createSocial({ S, t, esc, KES, sb, toast, rpc, guarded, VF, mediaUrl, dlgOpen, fT: fTx, TX, cardHtml: (p) => cardHtml(p), marketPriceCardHtml: (m) => marketPriceCardHtml(m), getMarketPrices, PREVIEW_MODE, render: () => render() });
V.item = () => SO.itemView();
V.shopv = () => SO.shopView();
V.mitem = () => SO.marketItemView();
Object.assign(A, SO.actions);
// ------------------------------------------------------------------ live Like/Follow counters (2026-12-03)
// Real, persisted engagement counters for product Likes and product-seller/market Follows -- backed by a
// single `engagements` table (see supabase/proposed-engagements-migration.sql). IMPORTANT: that migration has
// NOT been applied to any Supabase project -- it is a separate proposal awaiting explicit approval, per
// standing project rules. Until it's applied and run, sb.from('engagements') calls below will error against
// the real backend (handled gracefully -- counts just show 0 and toggles no-op after reverting optimistically);
// in Preview-mode builds they already work end-to-end against the in-memory client (src/previewClient.js),
// which supports any table name generically, so the full toggle/duplicate-prevention/persist-for-the-session
// flow can be exercised in this preview right now.
//
// One row per (kind, target_type, target_id, visitor_id). A database UNIQUE constraint on exactly that tuple
// -- not just client-side checking -- is what prevents a duplicate like/follow from the same visitor, even a
// double-click race or two open tabs. Counts are derived by counting the rows themselves (no separate counter
// column to drift out of sync). kind is 'like' or 'follow'; target_type is 'product' (a single listing, by
// p.id), 'market_price' (a single market-price card, by m.id -- used for its ❤️ Love button, matching the old
// per-card Love), or 'market'/'seller' (follow targets, keyed by mktKey(m) or the seller's id/name so every
// card from the same market or seller shares one follower count, matching the old per-market Follow).
//
// visitorId() gives every browser a stable anonymous id (localStorage, generated once with the same rid()
// helper used elsewhere in this file) so visitors without an account can Like/Follow too, without ever
// touching real account data; a logged-in user's own id is used instead so their reactions are tied to their
// account like everything else. Toggling updates local state and re-renders immediately (optimistic UI), then
// confirms with the database; any error (including a safe duplicate-insert race) re-syncs from the server
// rather than trusting the optimistic guess.
const visitorId = () => {
  if (S.user) return 'u_' + S.user.id;
  let v; try { v = localStorage.getItem('ss-vid'); } catch (e) { v = null; }
  if (!v) { v = 'v_' + rid(); try { localStorage.setItem('ss-vid', v); } catch (e) { /* ignore: still works for this session */ } }
  return v;
};
const engRows = () => S.eng || (S.eng = []);
const engCount = (k, ty, id) => engRows().filter((r) => r.kind == k && r.target_type == ty && r.target_id == String(id)).length;
const engMine = (k, ty, id) => engRows().some((r) => r.kind == k && r.target_type == ty && r.target_id == String(id) && r.visitor_id == visitorId());
async function loadEngagements() {
  const { data, error } = await sb.from('engagements').select('kind,target_type,target_id,visitor_id');
  if (!error && data) S.eng = data; // on error (e.g. migration not yet applied), leave whatever we already have -- counts simply read as 0
}
async function engToggle(k, ty, id) {
  const vid = visitorId(), tid = String(id), mine = engMine(k, ty, id);
  S.eng = mine
    ? engRows().filter((r) => !(r.kind == k && r.target_type == ty && r.target_id == tid && r.visitor_id == vid))
    : [...engRows(), { kind: k, target_type: ty, target_id: tid, visitor_id: vid }];
  render();
  const { error } = mine
    ? await sb.from('engagements').delete().match({ kind: k, target_type: ty, target_id: tid, visitor_id: vid })
    : await sb.from('engagements').insert({ kind: k, target_type: ty, target_id: tid, visitor_id: vid });
  if (error) { await loadEngagements(); render(); } // including a 23505 duplicate (e.g. another tab beat us to it) -- just resync to the true state
}
// ------------------------------------------------------------------ vegetable market-price board interactions
// (see src/marketPrices.js and marketPriceCardHtml() above). Share opens a small menu covering WhatsApp,
// Facebook and X via their own web share links, Instagram/TikTok via copy-link (neither platform has a public
// web share-intent URL), a native-share-sheet option where the browser supports it, and copy-link always --
// every option shares the same /m/<id> deep link (SO.marketItemUrl), which SO's router + V.mitem/marketItemView()
// resolve back to this exact card.
const mktKey = (m) => m.market + '|' + m.town;
const mktById = (id) => getMarketPrices(PREVIEW_MODE).find((x) => x.id == id);
A.mktlike = (d) => engToggle('like', 'market_price', d.id);
A.mktfollow = (d) => engToggle('follow', 'market', d.key);
A.prodlike = (d) => engToggle('like', 'product', d.id);
A.prodfollow = (d) => engToggle('follow', 'seller', d.id);
A.mktshare = (d) => {
  const m = mktById(d.id); if (!m) return;
  const url = SO.marketItemUrl(m.id), text = `${m.vegetable}: ${KES(m.price)} / ${m.unit} at ${m.market}, ${m.town} on Shamba Soko`;
  const row = (label, href) => `<a class="btn out" style="display:flex;align-items:center;justify-content:center;text-decoration:none" href="${href}" target="_blank" rel="noopener">${esc(label)}</a>`;
  dlgOpen(`<h2>${t('mktShareH')}</h2><p class="mut">${esc(m.vegetable)} · ${esc(m.market)}, ${esc(m.town)}</p>
${typeof navigator !== 'undefined' && navigator.share ? `<button class="btn sun" data-a="mktsharenative" data-id="${m.id}">↗ ${t('shShare')}</button>` : ''}
${row('💬 WhatsApp', 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url))}
${row('📘 Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url))}
${row('✕ X', 'https://twitter.com/intent/tweet?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text))}
<button class="btn out" data-a="mktcopy" data-id="${m.id}">📸 Instagram (${t('mktCopy')})</button>
<button class="btn out" data-a="mktcopy" data-id="${m.id}">🎵 TikTok (${t('mktCopy')})</button>
<button class="btn" data-a="mktcopy" data-id="${m.id}">🔗 ${t('mktCopy')}</button>
<p class="mut">${t('mktShareN')}</p>`);
};
A.mktsharenative = (d) => { const m = mktById(d.id); if (m) SO.shareLink(m.vegetable, `${m.vegetable}: ${KES(m.price)} / ${m.unit} at ${m.market}, ${m.town} on Shamba Soko`, SO.marketItemUrl(m.id)); };
A.mktcopy = (d) => { const m = mktById(d.id); if (m) SO.copyText(SO.marketItemUrl(m.id)); $('#dlg').close(); };
// ------------------------------------------------------------------ riders and deliveries
const RD = createRiders({ S, t, esc, KES, sb, toast, rpc, guarded, errMsg, VF, V, opts, COUNTIES, dlgOpen, fT: fTx, render: () => render() });
V.rides = () => RD.dash();
// Settings (☰ → Settings): language, account and sign-in options in one place. Reuses the existing cards.
V.notadmin = () => `<h2>🚫 ${t('admDenied')}</h2><div class="card"><p>${t('admNo')}</p><button class="btn" data-a="logout">${t('logout')}</button><a class="btn out" style="display:block;text-align:center;text-decoration:none" href="/">${t('admBack')}</a></div>`;
V.settings = () => {
  const m = me(), opt = (v, l) => `<button class="opt" aria-pressed="${S.lang == v}" data-a="setlang" data-v="${v}">${l}</button>`;
  let h = `<h2>⚙️ ${t('settings')}</h2><div class="card"><div class="pn">${t('setLang')}</div>${opt('en', 'English')}${opt('sw', 'Kiswahili')}</div>`;
  if (m) {
    h += `<div class="card"><div class="pn">${t('acct')}</div><div class="tr"><div><div>${esc(m.name)}${VF.badge(m.id)}</div><div class="mut">📞 ${showPh(m.phone)} · 📍 ${esc(m.county)} · ${t(m.role)}</div></div></div><button class="btn out" data-a="tab" data-v="account">${t('setOpenAcct')}</button></div>`;
    if (isAdmin()) h += `<div class="card"><div class="pn">🛡️ ${t('admTag')}</div><p class="mut">www.shambasoko.store/admin</p><a class="btn sun" style="display:block;text-align:center;text-decoration:none" href="/admin">${t('admOpen')}</a></div>`;
    h += GG.linkCard() + (m.role == 'seller' ? VF.waCard() : '');
    h += `<div class="card"><div class="pn">${t('setHelp')}</div><button class="btn out" data-a="info">${t('info')}</button><button class="btn out" data-a="forgot">🔑 ${t('forgot')}</button></div>`;
    h += `<button class="btn out" data-a="logout">${t('logout')}</button><button class="lk" data-a="delacc">${t('del')}</button>`;
  } else {
    h += `<div class="card"><div class="pn">${t('acct')}</div><p class="mut">${t('setGuest')}</p><button class="btn sun" data-a="acct">${t('lsu')}</button></div><div class="card"><div class="pn">${t('setHelp')}</div><button class="btn out" data-a="info">${t('info')}</button></div>`;
  }
  return h;
};
Object.assign(A, RD.actions);
// ------------------------------------------------------------------ Google sign-in
const GG = createGoogle({ S, t, esc, sb, toast, rpc, guarded, opts, COUNTIES, normPh, refreshAll: () => refreshAll(), render: () => render() });
Object.assign(A, GG.actions);
GG.readRedirectError();
['admin', 'rdis', 'rhide', 'hide', 'unhide', 'rph'].forEach((k) => { const f = A[k]; A[k] = (...a) => (isAdmin() ? f(...a) : toast(t('noAdmin'))); });

async function reloadOrders() {
  const a = document.activeElement;
  await Promise.all([loadOrders(), loadAdmin(), VF.loadMine(), GR.loadMine(), GR.loadAdmin(), RD.loadMine(), RD.loadAdmin(), SO.loadAdmin()]);
  if (['orders', 'account', 'cart', 'admin', 'grow', 'rides'].includes(S.tab) && !(a && /INPUT|SELECT|TEXTAREA/.test(a.tagName)) && !$('#dlg').open) render(); else chrome();
}

document.addEventListener('keydown', (e) => { const el = e.target; if (e.key == 'Enter' && el.tagName == 'INPUT' && el.type != 'checkbox' && el.closest('#authf')) { e.preventDefault(); A.auth(); } });
// Header menu (☰): Help & legal and language. Closes on outside tap or Escape.
function menu(open) {
  const p = $('#hm'), b = $('#mnu'), o = open ?? p.hidden;
  p.hidden = !o; b.setAttribute('aria-expanded', String(o));
}
document.addEventListener('pointerdown', (e) => { if (!$('#hm').hidden && !e.target.closest('#hm, #mnu')) menu(false); });
document.addEventListener('keydown', (e) => { if (e.key == 'Escape' && !$('#hm').hidden) { menu(false); $('#mnu').focus(); } });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && A[b.dataset.a]) A[b.dataset.a](b.dataset); if (e.target == $('#dlg')) $('#dlg').close(); });
document.addEventListener('input', (e) => {
  const el = e.target;
  if (el.dataset.aChange) { A[el.dataset.aChange](el); return; }
  if (!el.dataset.m) return;
  const k = el.dataset.m.split('.'), o = k.slice(0, -1).reduce((x, y) => x[y], S); o[k[k.length - 1]] = el.type == 'checkbox' ? el.checked : el.value;
  if (el.dataset.r == 'fill') fill(); else if (el.dataset.r == 'render') render();
  else if (el.dataset.r == 'vacc') { const x = $('#vpbacc'); if (x) x.textContent = el.value.trim() || S.vset.accRule; } // M-Pesa account = seller's full name
});
$('#dlg').addEventListener('close', () => { const v = $('#dc video'); if (v) v.pause(); });

// Live order updates for buyers and sellers.
let channel = null;
function subscribe() {
  if (channel) { sb.removeChannel(channel); channel = null; }
  if (!S.user) return;
  channel = sb.channel('orders-' + S.user.id).on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => reloadOrders()).on('postgres_changes', { event: '*', schema: 'public', table: 'deliveries' }, () => reloadOrders()).subscribe();
}
sb.auth.onAuthStateChange((ev) => { if (ev == 'SIGNED_IN' || ev == 'SIGNED_OUT') setTimeout(subscribe, 0); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { Promise.all([loadListings(), VF.loadVerified(), GR.loadPublic(), loadEngagements()]).then(() => { if (S.tab == 'browse') fill(); else if (S.tab == 'stores' && !S.storeProfileId) { if (S.marketProfileKey) fillMarketProfile(); else fillStores(); } }); if (S.user) reloadOrders(); } });

// ------------------------------------------------------------------ Approved redesign (full-redesign branch)
// Promotes the former nav-prototype-alignment preview to the real, permanent 5-tab bar (Home, Browse, Stores,
// Verified, Account) approved for production, plus a "More" screen (reached from the header menu) for the tabs
// it displaces: Prices, Doctor, Sell, Cart/Orders/Rides. Nothing above this block is edited: TABS, navTabs(),
// chrome(), render(), every V.* view and every A.* action keep their original code, byte for byte — `chrome` is
// still a wrapper that calls the untouched original first. Home, Browse, Stores and Account all reuse real,
// already-shipped data (V.shop/V.browse/V.stores/V.account) — nothing here is a placeholder. Verified alone is
// shown (per the approved design, so it is never silently missing) but intentionally kept non-functional,
// wired to the existing "coming soon" toast, because its backend (Community Verified Seller) is a separate,
// not-yet-approved migration and must not be presented as working until that is reviewed and applied.
const NAV5 = true;
const NAVTX = {
  en: { browse: 'Browse', stores: 'Stores', verified: 'Verified', more: 'More', comingSoon: 'Verified sellers — coming soon.', soonTag: 'Soon', guestCreate: '＋ Create account', guestLogin: 'Log in' },
  sw: { browse: 'Vinjari', stores: 'Maduka', verified: 'Yamethibitishwa', more: 'Zaidi', comingSoon: 'Wauzaji walioidhinishwa — hivi karibuni.', soonTag: 'Hivi karibuni', guestCreate: '＋ Fungua akaunti', guestLogin: 'Ingia' },
};
for (const l of ['en', 'sw']) Object.assign(TX[l], NAVTX[l]);
// Stores landing page (directory) redesign, 2026-12-03 -- new keys only, kept beside the feature that uses
// them rather than in tx.js/tx-verify.js, matching the NAVTX convention just above.
const STORESTX = {
  en: { sFeatured: 'Featured Stores', sAllStores: 'All Stores', sSearchPh: 'Search stores', sCatSoon: 'Store categories — coming soon.', sKind_all: 'All Stores', sKind_farmers: 'Farmers', sKind_agrodeals: 'AgroDeals', sKind_local: 'Local', sSellers: 'Sellers', sMarkets: 'Markets', sSelectCounty: 'Select county', sMarketsSearchPh: 'Search markets', sNoMarketsCounty: 'No markets listed yet for this county.' },
  sw: { sFeatured: 'Maduka Maarufu', sAllStores: 'Maduka Yote', sSearchPh: 'Tafuta maduka', sCatSoon: 'Aina za maduka — hivi karibuni.', sKind_all: 'Maduka Yote', sKind_farmers: 'Wakulima', sKind_agrodeals: 'AgroDeals', sKind_local: 'Karibu Nawe', sSellers: 'Wauzaji', sMarkets: 'Masoko', sSelectCounty: 'Chagua kaunti', sMarketsSearchPh: 'Tafuta soko', sNoMarketsCounty: 'Hakuna masoko yaliyoorodheshwa bado kwa kaunti hii.' },
};
for (const l of ['en', 'sw']) Object.assign(TX[l], STORESTX[l]);
// Same role-based set as navTabs() above, minus 'shop' (which becomes the dedicated Home tab): preserves every
// item, every role restriction and every individual badge exactly as today, just reached one level deeper.
const moreItems = () => (isSeller() ? [...TABS.slice(1, 4), ['orders', '📋']] : RD.isRider() ? [...TABS.slice(1, 3), ['rides', '🛵']] : TABS.slice(1));
const moreBadge = () => cnt() + pendN() + rideN(); // aggregate, from the same existing counts used today
V.more = () => `<h2>${esc(t('more'))}</h2><div class="card">${moreItems().map(([k, i]) => `<button class="mr" data-a="tab" data-v="${k}"><span aria-hidden="true">${i}</span><span>${esc(t(k))}</span>${k == 'cart' && cnt() ? ` <b aria-label="${cnt()}">${cnt()}</b>` : k == 'orders' && pendN() ? ` <b aria-label="${pendN()}">${pendN()}</b>` : k == 'rides' && rideN() ? ` <b aria-label="${rideN()}">${rideN()}</b>` : ''}</button>`).join('')}</div>`;
A.soon = () => toast(t('comingSoon'));
// Phase 2 (nav-prototype-alignment branch): Browse screen. County-first, stable, never-exclusive partition of the
// same already-loaded, already-sorted (newest-first), already-hidden-filtered list() Shop reads via all(). A plain
// filter-based partition is enough to satisfy "buyer's county first, newest within it, every other county after,
// also newest, nothing ever excluded" because all() already arrives newest-first and Array#filter is stable.
const browseSort = (list, myCounty) => (myCounty ? [...list.filter((p) => p.y == myCounty), ...list.filter((p) => p.y != myCounty)] : list);
// 2026-12-02: Browse now also carries the search box, category chips, sponsored slot and Recommended for you
// section that used to sit on Home (V.shop above), moved here verbatim -- same ids (#ptop/#prec/#list), same
// data-m/data-a/data-r bindings, same fill() function (now gated on S.tab=='browse' instead of 'shop', see
// render()), so search, category filtering, the county select, GR.shopTop() and recommendedHtml() all work
// exactly as before, just one tab over. browseSort()'s own "buyer's county first" ordering (used by this grid
// since Phase 2) is preserved too -- fill() now applies it as the base order before the search/category/county
// filter runs, rather than this view sorting its own separate unfiltered copy of all().
V.browse = () => `<div class="browse-redesign"><h2>${esc(t('browse'))}</h2><div class="browse-search"><input type="search" placeholder="${t('search')}" value="${esc(S.q)}" data-m="q" data-r="fill" aria-label="${t('search')}"><select data-m="cty" data-r="fill" aria-label="${t('county')}">${opts(COUNTIES, S.cty, (c) => (c == 'All' ? t('all') : esc(c)))}</select></div><div class="chips cat-strip" role="group">${CATS.map((c) => `<button class="chip" aria-pressed="${c == S.cat}" data-a="cat" data-v="${c}">${t(c)}</button>`).join('')}</div><div id="ptop"></div><div id="prec"></div><div class="grid" id="list"></div></div>`;
// Phase 3 (nav-prototype-alignment branch): Stores directory. Groups the same already-loaded, already-hidden-
// filtered all() list by seller owner id (a UUID — grouping by this, never by display name, so two sellers who
// happen to share a name are never merged), keeping each seller's most-recent listing as the row's representative
// (all() already arrives newest-first, so "first seen per owner" is that seller's newest listing). No new query,
// no new state, no new action: the seller name reuses the exact data-a="sinfo" wiring cardHtml() already uses for
// seller names, and the "see all their listings" button reuses the exact existing data-a="sshop" action and its
// existing sSee translation string, so both buttons behave identically to tapping the same elements from a product
// card today.
const storeList = () => { const seen = new Set(); const out = []; for (const p of all()) { if (!seen.has(p.owner)) { seen.add(p.owner); out.push(p); } } return out; };
// Phase 3 visual redesign (preview/demo only, nav-prototype-alignment branch). Everything below adds a "Featured
// Stores" preview section and restyles the Stores screen to match the supplied reference design; it does NOT
// change storeList() above or the real "All Stores" section's data source, sinfo/sshop wiring, or empty-state
// behavior in any way — those stay byte-identical to the already-shipped Phase 3 logic.
//
// SAMPLE_STORES holds four businesses and phone numbers supplied as SAMPLE/PREVIEW content only, exactly as given,
// for cross-reference. These are never read from or written to Supabase, never merged into storeList()'s real
// output, and are visibly labelled "Preview" everywhere they render so they can never be mistaken for a real
// seller. Ratings/follower counts are fictional placeholder numbers for this preview only.
//
// Imagery note: true photographs can't safely be embedded here — this build has no path to license or fetch real
// stock photography into committed code, and hotlinking arbitrary web images would risk both copyright issues and
// implying these are real seller uploads. ICONS below are original flat-vector illustrations (hand-coded SVG, not
// photos, not any existing emoji/stock asset) matching each business's actual products, more detailed than a plain
// emoji while staying clearly illustrative/preview rather than a real photograph.
const ICONS = {
  maizeGreen: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M26 6 C18 14 16 30 20 48 C22 54 28 58 32 58 C36 58 42 54 44 48 C48 30 46 14 38 6 Z" fill="#f4d35e"/><g fill="#d9b23d"><circle cx="26" cy="18" r="2"/><circle cx="34" cy="18" r="2"/><circle cx="22" cy="26" r="2"/><circle cx="30" cy="26" r="2"/><circle cx="38" cy="26" r="2"/><circle cx="24" cy="34" r="2"/><circle cx="32" cy="34" r="2"/><circle cx="40" cy="34" r="2"/><circle cx="26" cy="42" r="2"/><circle cx="34" cy="42" r="2"/></g><path d="M20 10 C14 16 12 24 14 30 C16 24 18 16 24 10 Z" fill="#4caf50"/><path d="M44 10 C50 16 52 24 50 30 C48 24 46 16 40 10 Z" fill="#4caf50"/></svg>`,
  maizeDry: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M26 6 C18 14 16 30 20 48 C22 54 28 58 32 58 C36 58 42 54 44 48 C48 30 46 14 38 6 Z" fill="#c9a24a"/><g fill="#a9833a"><circle cx="26" cy="18" r="2"/><circle cx="34" cy="18" r="2"/><circle cx="22" cy="26" r="2"/><circle cx="30" cy="26" r="2"/><circle cx="38" cy="26" r="2"/><circle cx="24" cy="34" r="2"/><circle cx="32" cy="34" r="2"/><circle cx="40" cy="34" r="2"/><circle cx="26" cy="42" r="2"/><circle cx="34" cy="42" r="2"/></g><path d="M20 10 C14 16 12 24 14 30 C16 24 18 16 24 10 Z" fill="#8a6a30"/><path d="M44 10 C50 16 52 24 50 30 C48 24 46 16 40 10 Z" fill="#8a6a30"/></svg>`,
  fishPerch: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M6 32 C16 16 34 12 48 18 C56 21 60 27 60 32 C60 37 56 43 48 46 C34 52 16 48 6 32 Z" fill="#6b8ca3"/><path d="M48 18 L60 6 L54 26 Z" fill="#4e7188"/><path d="M48 46 L60 58 L54 38 Z" fill="#4e7188"/><circle cx="18" cy="29" r="3.2" fill="#1a2630"/></svg>`,
  tomato: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="36" r="22" fill="#e0402f"/><ellipse cx="24" cy="28" rx="6" ry="4" fill="#ff7a63" opacity="0.55"/><path d="M22 18 Q32 10 42 18 Q36 15 32 19 Q28 15 22 18 Z" fill="#4caf50"/></svg>`,
  carrot: `<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg"><path d="M32 22 L41 56 Q32 62 23 56 Z" fill="#e8792a"/><g stroke="#c96a1e" stroke-width="1.6"><line x1="29" y1="31" x2="33" y2="31"/><line x1="28" y1="39" x2="34" y2="39"/><line x1="28" y1="47" x2="32" y2="47"/></g><path d="M32 22 L27 6 M32 22 L32 4 M32 22 L37 6" stroke="#4caf50" stroke-width="3.2" stroke-linecap="round"/></svg>`,
};
// Real photos the user supplied directly for specific sample products (Hass/Fuerte/seedling avocados for Muchina
// Farm, dry maize grain for Kariuki Farm, tilapia for Davis Kiosk). Served from public/sample/ (Vite serves
// public/ at the site root), resized/compressed on the way in. Everything without a real photo still falls back
// to an original SVG illustration via ICONS above (Omena, Nile perch, tomato, carrot) -- mediaFor() below picks
// whichever applies. These are still labelled "Preview" everywhere they render, same as the illustrated ones.
const PHOTOS = {
  avocadoHass: '/sample/avocado-hass-real.jpg',
  avocadoFuerte: '/sample/avocado-fuerte-real.jpg',
  avocadoSeedlings: '/sample/avocado-seedlings-real.jpg',
  maizeGrain: '/sample/maize-grain-real.jpg',
  fishTilapia: '/sample/fish-tilapia-real.jpg',
};
const mediaFor = (key) => (PHOTOS[key] ? `<img src="${PHOTOS[key]}" alt="" loading="lazy">` : ICONS[key] || '');
// Shop hero background (Phase A home redesign): a photorealistic Kenyan farm-landscape photo, generated with
// Canva's AI image generator at the user's own request and downloaded from their own logged-in Canva account
// (so it carries clear usage rights for this project, unlike an arbitrary web stock photo) -- cultivated green
// crop rows, rolling hills, morning light, no people, no text, nothing that could be mistaken for a seller's
// own upload or a real listing photo. Purely decorative; no product/seller data is drawn from or implied by it.
const HERO_BG = '/sample/hero-farm-real.jpg';
// Welcome/login screen background (2026-12-02 redesign, see welcomeHtml() below). A real Kenyan tea-plantation
// photo (AI-generated via Canva's AI Image Generator, logged into the user's own Canva account, after the
// Canva MCP tool's image-generation credits ran out) -- rolling hills of tea bushes, not the vegetable-crop
// HERO_BG used elsewhere in the app.
const WELCOME_BG = '/sample/tea-plantation.jpg';
// Explicit width/height/fill (matching GLOGO's inline sizing above) so this renders as a small 20x20 icon next
// to the button label, the same as the Google "G" does -- without them the bare <path> had no intrinsic size
// and stretched to fill the whole button (the bug on the live preview).
const PHONE_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="#3c4043" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>';
// Welcome/login screen (2026-12-02, per the attached visual reference): a single "choose how to continue"
// screen -- photo background, dark-green panel, the real brand mark, Log in / Create account, then Google /
// phone. Shown only before S.am is set (see account()'s `if (!S.am) return welcomeHtml();` guard just above its
// existing marketplace login/signup form, which is unchanged and still does the real work once a path is
// picked). Every button below calls an already-working action -- goauth (existing login/signup routing) or
// google (GG's existing Google sign-in) -- nothing new is wired up here. "Continue with phone" intentionally
// goes to the same place as "Log in": there is no separate passwordless-phone method in this app, only the
// existing phone+password sign-in, so this button is a second, reference-matching entry point to that same
// working flow rather than a new one.
const welcomeHtml = () => `<div class="welcome-screen"><div class="welcome-bg" aria-hidden="true"><img src="${WELCOME_BG}" alt=""></div><div class="welcome-panel">
<div class="welcome-logo" aria-hidden="true"><svg viewBox="0 0 120 120" width="46" height="46"><circle cx="60" cy="60" r="54" fill="none" stroke="#115035" stroke-width="5"/><path d="M60 52v46" stroke="#115035" stroke-width="5" stroke-linecap="round"/><path d="M58.8 71.6C41.5 71 31.5 59 31.4 42.3 47.5 43 56.5 52.5 58.8 71.6z" fill="#115035"/><path d="M59.8 60.2C60 39 73.5 25.5 94 24 92.8 45 81 58.6 59.8 60.2z" fill="#F2B101"/></svg></div>
<h2>${t('welcomeH')}</h2><p class="welcome-sub">${t('welcomeSub')}</p>
<button class="btn sun" data-a="goauth" data-v="login">${t('login')}</button>
<button class="btn out" data-a="goauth" data-v="signup">${t('signup')}</button>
<div class="or"><span>${t('welcomeOr')}</span></div>
<button class="gbtn" data-a="google" ${S.busy ? 'disabled' : ''}>${GG.logo}<span>${t('gCont')}</span></button>
<button class="gbtn" data-a="goauth" data-v="login">${PHONE_SVG}<span>${t('contPhone')}</span></button>
<p class="welcome-safe">🛡️ ${t('dataSafe')}</p>
</div></div>`;
// Products matched to what each business actually sells, as given: Wa Penina Shop (tomatoes, carrots -- corrected
// from the earlier groceries placeholder), Kariuki Farm (maize), Muchina Farm (Hass avocados, Fuerte avocados and
// avocado seedlings -- all three as the user supplied photos for), Davis Kiosk (fish). Davis Kiosk's kind moved
// from 'agrodeals' to 'local' to match its actual trade (fishmonger, not a farm-input dealer); flagged in report.
const SAMPLE_STORES = [
  { id: 'samp1', name: 'Muchina Farm', phone: '0727713903', kind: 'farmers', icon: 'avocadoHass', rating: 4.6, followers: 86,
    products: [{ n: 'Hass avocados', ic: 'avocadoHass', p: 15, u: 'piece' }, { n: 'Fuerte avocados', ic: 'avocadoFuerte', p: 12, u: 'piece' }, { n: 'Avocado seedlings', ic: 'avocadoSeedlings', p: 200, u: 'seedling' }] },
  { id: 'samp2', name: 'Kariuki Farm', phone: '0720733234', kind: 'farmers', icon: 'maizeGreen', rating: 4.8, followers: 102,
    products: [{ n: 'Green maize', ic: 'maizeGreen', p: 15, u: 'piece' }, { n: 'Dry maize grain', ic: 'maizeGrain', p: 55, u: 'kg' }, { n: 'Dried maize cobs', ic: 'maizeDry', p: 10, u: 'piece' }] },
  { id: 'samp3', name: 'Davis Kiosk', phone: '0784552793', kind: 'local', icon: 'fishTilapia', rating: 4.5, followers: 54,
    products: [{ n: 'Tilapia', ic: 'fishTilapia', p: 250, u: 'piece' }, { n: 'Nile perch', ic: 'fishPerch', p: 450, u: 'kg' }] },
  { id: 'samp4', name: 'Wa Penina Shop', phone: '0716291829', kind: 'local', icon: 'tomato', rating: 4.7, followers: 41,
    products: [{ n: 'Tomatoes', ic: 'tomato', p: 80, u: 'kg' }, { n: 'Carrots', ic: 'carrot', p: 70, u: 'kg' }] },
];
const STORE_KINDS = [['all', 'All Stores'], ['farmers', 'Farmers'], ['agrodeals', 'AgroDeals'], ['local', 'Local']];
// 2026-12-03: Store Profile redesign, matching the approved screenshot (circular photo, verification badge,
// Followers/Products/Rating stats, yellow Follow + outlined Chat, Store/Products/Category tabs, 2-col product
// grid with a heart + live like count on each card). Replaces the old realStoreHtml() (Phase C), which never
// invented Followers/Rating/Chat because none of that existed yet for real sellers. It all exists for real now:
// -- Followers is the real, database-backed engagements follow count added earlier today (engCount('follow',
//    'seller', ownerId)) -- the exact same counter cardHtml()'s own Follow button reads/writes, so following a
//    seller from a product card and from their Store Profile page are the same follow, not two separate ones.
// -- Rating has no real backend (no reviews/ratings table exists, and adding one is outside this page's scope)
//    -- shown as "New" rather than ever inventing a number. Flagged plainly, not hidden.
// -- "Online Store" in the screenshot was a label for that one example business -- there's no real per-seller
//    tagline field to show instead, so this uses VF.badge()'s already-real verified/not-verified status rather
//    than fabricate one.
// -- Chat opens the exact same real, existing seller_contact flow as the old "📞 Contact" button (phone + their
//    real WhatsApp button if they've enabled one) -- there is no in-app messaging system in this app to open a
//    "conversation" inside, so Chat here means the real channels a buyer can actually reach this seller on,
//    not a new fabricated inbox. Happy to scope a real in-app chat as its own project if that's wanted instead.
// Built entirely from data already loaded for the Shop/Stores tabs (S.listings, VF's verified-seller set,
// S.eng from the engagements system) -- no new Supabase query, RPC, schema or RLS change beyond the
// already-proposed-but-unapplied engagements table (supabase/proposals/engagements-likes-follows.sql).
const storeProfileHtml = (ownerId) => {
  const mine = all().filter((p) => p.owner == ownerId);
  if (!mine.length) return `<button class="lk" data-a="storeback">← ${t('sBack')}</button><h2>${esc(t('stores'))}</h2><p class="mut">${t('none')}</p>`;
  const rep = mine[0]; // most recent listing: source for the real seller/business name and county shown above
  const withPhoto = mine.find((p) => (p.ph || []).length); // first (most recent) listing that has a real photo
  const headerImg = withPhoto ? (withPhoto.ph.find((x) => x.id == withPhoto.cv) || withPhoto.ph[0]) : null;
  const verified = !!VF.badge(ownerId);
  const following = engMine('follow', 'seller', ownerId), followerN = engCount('follow', 'seller', ownerId);
  const tab = S.storeProfTab || 'store';
  const justIn = mine.slice(0, 4); // "Just In": the 4 most recent (mine is already newest-first)
  const byCat = S.storeCat && S.storeCat != 'all' ? mine.filter((p) => p.c == S.storeCat) : mine;
  // .prodc modifier (not plain .sprod .card, which sprofileHtml()'s SAMPLE_STORES view above still uses
  // untouched) -- scoped CSS below sizes mediaOf(p)'s real .cvb photo button/.em fallback for this 2-col grid,
  // the same box-sizing fix already applied to Browse's grid so a no-photo card isn't short/mis-shaped.
  const prodCard = (p) => { const liked = engMine('like', 'product', p.id), likeN = engCount('like', 'product', p.id); return `<div class="card prodc" data-a="sprodopen" data-id="${p.id}">${mediaOf(p)}<button class="heart" data-a="prodlike" data-id="${p.id}" aria-pressed="${liked}" aria-label="${liked ? t('liked') : t('like')} ${esc(p.n)}, ${likeN} likes" onclick="event.stopPropagation()">${liked ? '❤️' : '🤍'}<span class="eng-n">${likeN}</span></button><div class="pn">${esc(p.n)}</div><div class="price">${KES(p.p)} <span class="mut">/ ${esc(p.u)}</span></div></div>`; };
  const body = tab == 'category'
    ? `<div class="chips cat-strip" role="group">${CATS.map((c) => `<button class="chip" aria-pressed="${(S.storeCat || 'all') == c}" data-a="stprofCat" data-v="${c}">${t(c)}</button>`).join('')}</div><div class="sprod">${byCat.length ? byCat.map(prodCard).join('') : `<p class="mut">${t('sNoProducts')}</p>`}</div>`
    : tab == 'products'
    ? `<div class="sprod">${mine.map(prodCard).join('')}</div>`
    : `<div class="store-sec-h"><h3>${t('sJustIn')}</h3>${mine.length > 4 ? `<button class="lk" data-a="stprofTab" data-v="products">${t('sSeeAll')} →</button>` : ''}</div><div class="sprod">${justIn.map(prodCard).join('')}</div>`;
  return `<div class="stores-redesign"><button class="lk back-a" data-a="storeback" aria-label="${t('sBack')}">←</button><div class="store-hero"><div class="ic">${headerImg ? `<img src="${esc(headerImg.u)}" alt="">` : `<div class="em" aria-hidden="true">${rep.e}</div>`}</div><div class="pn">${esc(rep.s)}${VF.badge(ownerId)}</div><div class="mut">${verified ? t('sVerifiedSeller') : t('sSeller')}</div><div class="stat3"><div><b>${followerN}</b><span>${t('sFollowers')}</span></div><div><b>${mine.length}</b><span>${t('sProducts')}</span></div><div><b>${t('sNew')}</b><span>${t('sRating')}</span></div></div><div class="row"><button class="btn follow${following ? ' on' : ''}" data-a="prodfollow" data-id="${esc(ownerId)}">${following ? '✓ ' + t('mktFollowing') : t('mktFollow')}</button><button class="btn out" data-a="contact" data-id="${rep.id}">💬 ${t('sChat')}</button></div></div><div class="store-tabs" role="group"><button class="chip" aria-pressed="${tab == 'store'}" data-a="stprofTab" data-v="store">${t('sTabStore')}</button><button class="chip" aria-pressed="${tab == 'products'}" data-a="stprofTab" data-v="products">${t('sTabProducts')}</button><button class="chip" aria-pressed="${tab == 'category'}" data-a="stprofTab" data-v="category">${t('sTabCategory')}</button></div>${body}</div>`;
};
A.sprodopen = (d) => { const p = findL(d.id); if (!p) return; dlgOpen(`<h2>${esc(p.n)}</h2><div class="grid soone">${cardHtml(p)}</div>`); };
// Visual-only interaction state: in-memory Sets, nothing persisted beyond this browser tab's session, no Supabase
// read or write of any kind. Lazily created on first use so the large shared S object above is never touched.
const sampleFollows = () => (S.sampleFollows || (S.sampleFollows = new Set()));
const sampleFavs = () => (S.sampleFavs || (S.sampleFavs = new Set()));
A.sfilt = (d) => { S.storeFilt = d.v; render(); };
// dlgOpen() only snapshots HTML into #dc once -- it is not reactive to render() like the main #view is. So a
// toggle made while the sample store-profile dialog is open must re-render that dialog's own content directly,
// not just call render() (which only refreshes the Stores screen behind it). S.sprofileOpen tracks which sample
// store's dialog is currently showing, so the toggle handlers know whether to refresh it.
const sprofileHtml = (st) => {
  const following = sampleFollows().has(st.id);
  return `<div class="store-hero"><div class="ic">${mediaFor(st.icon)}</div><div class="pn">${esc(st.name)} <span class="badge-preview">Preview</span></div><div class="mut">Sample store — not a real seller</div><div class="stat3"><div><b>${st.followers + (following ? 1 : 0)}</b><span>Followers</span></div><div><b>${st.products.length}</b><span>Products</span></div><div><b>${st.rating}</b><span>Rating</span></div></div><div class="row"><button class="btn${following ? ' out' : ''}" data-a="sfollow" data-id="${st.id}">${following ? 'Following' : 'Follow'}</button><button class="btn out" data-a="soon">Chat</button></div></div><h3>Just In</h3><div class="sprod">${st.products.map((p, i) => { const fid = st.id + '-' + i; const fav = sampleFavs().has(fid); return `<div class="card"><button class="heart" data-a="sfav" data-id="${fid}" aria-label="Favourite">${fav ? '❤️' : '🤍'}</button><div class="ic">${mediaFor(p.ic)}</div><div class="pn">${esc(p.n)}</div><div class="price">${KES(p.p)} <span class="mut">/ ${esc(p.u)}</span></div></div>`; }).join('')}</div>`;
};
A.sfollow = (d) => { const s = sampleFollows(); s.has(d.id) ? s.delete(d.id) : s.add(d.id); if (S.sprofileOpen == d.id) { const st = SAMPLE_STORES.find((x) => x.id == d.id); if (st) dlgOpen(sprofileHtml(st)); } render(); };
A.sfav = (d) => { const s = sampleFavs(); s.has(d.id) ? s.delete(d.id) : s.add(d.id); if (S.sprofileOpen) { const st = SAMPLE_STORES.find((x) => x.id == S.sprofileOpen); if (st) dlgOpen(sprofileHtml(st)); } render(); };
A.sprofile = (d) => {
  const st = SAMPLE_STORES.find((x) => x.id == d.id); if (!st) return;
  S.sprofileOpen = st.id;
  dlgOpen(sprofileHtml(st));
};
// Featured Stores (Preview) strip and its filter chips removed from the public Stores experience -- the chips
// only ever filtered SAMPLE_STORES (feat), never the real directory below (real/storeList() has no kind field
// and was always rendered unfiltered), so removing the strip without the chips would have left non-functional
// filter buttons. SAMPLE_STORES, sprofileHtml(), A.sprofile/A.sfollow/A.sfav/A.sfilt, sampleFollows()/sampleFavs()
// and STORE_KINDS are left defined above, just unreferenced from the UI now -- nothing else in the app calls them;
// the new directory below reuses STORE_KINDS' key list only (not its old English-only labels or A.sfilt) in a
// fresh, clearly-named S.storeDirFilt/A.sdfilt* pair, so it carries none of that dead code's history.
// 2026-12-03: Stores landing page redesign, matching the attached screenshot, reusing only real existing data --
// nothing here is invented:
// -- Featured Stores: sellers with at least one real, paid/approved Featured listing (GR.isFeatured(), the same
//    flag Browse's own card sort already uses) -- not a separate, fabricated "featured seller" concept.
// -- Farmers/AgroDeals/Local: no real field distinguishes sellers this way yet (confirmed above -- storeList()/
//    real sellers have no "kind"). Shown for visual fidelity to the screenshot, but only "All Stores" is wired;
//    the other three use the app's existing "coming soon" toast pattern (A.soon/#soon-tab for Verified) rather
//    than silently doing nothing or faking a split. A real seller-category field can be proposed as a separate,
//    approved migration if wanted.
// -- Rating/review count: no reviews backend exists (same honest gap as the Store Profile page) -- shown as
//    t('sNew'), never an invented number.
// -- Search: real client-side filter over storeList() by store name -- no new backend query.
// -- "See all": expands the same list in place (it's already the full real directory) rather than a second screen.
// -- Store/Featured rows open the real per-seller storeProfileHtml() via the existing A.rprofile action (same
//    handler product cards' "Store profile" link already uses) -- never merged into this page, per instruction.
const storeIcon = (p) => {
  const withPhoto = all().find((x) => x.owner == p.owner && (x.ph || []).length);
  if (withPhoto) { const img = withPhoto.ph.find((x) => x.id == withPhoto.cv) || withPhoto.ph[0]; return `<img src="${esc(img.u)}" alt="">`; }
  return `<div class="em" aria-hidden="true">${p.e}</div>`;
};
const storeRow = (p) => `<div class="tr st-row" data-a="rprofile" data-id="${p.id}">${storeIcon(p)}<div class="st-row-b"><div class="pn">${esc(p.s)}${VF.badge(p.owner)}</div><div class="mut">${t('sNew')}</div></div><span class="st-arrow" aria-hidden="true">›</span></div>`;
function fillSellers() {
  const el = $('#stbody'); if (!el) return;
  const real = storeList();
  const q = (S.storeQuery || '').trim().toLowerCase();
  const filtered = q ? real.filter((p) => (p.s || '').toLowerCase().includes(q)) : real;
  const featured = real.filter((p) => GR.isFeatured(p.id)).slice(0, 6);
  const seeAll = !!S.storesSeeAll || filtered.length <= 6;
  const shown = seeAll ? filtered : filtered.slice(0, 6);
  el.innerHTML = `${featured.length ? `<h3>${t('sFeatured')}</h3><div class="st-feat-grid">${featured.map((p) => `<button class="st-feat" data-a="rprofile" data-id="${p.id}">${storeIcon(p)}<span>${esc(p.s)}</span></button>`).join('')}</div>` : ''}
<div class="store-sec-h"><h3>${t('sAllStores')}</h3>${!seeAll ? `<button class="lk" data-a="storeseeall">${t('sSeeAll')} →</button>` : ''}</div>
<div class="card">${!S.loaded ? `<p class="mut">…</p>` : shown.length ? shown.map(storeRow).join('') : `<p class="mut">${t('none')}</p>`}</div>`;
}
// Markets directory (2026-12-04 addition, approved): reads only src/marketsDirectory.js's MARKET_DIRECTORY --
// the project owner's own supplied list, verbatim -- never a fabricated name. Does not touch, filter or hide
// anything in the Sellers view above; the two views live side by side behind the Sellers/Markets toggle below.
const ALL_COUNTIES_V = 'All';
const marketRow = (county, name) => `<div class="tr mkt-row-dir" data-a="mktprofile" data-county="${esc(county)}" data-name="${esc(name)}"><span class="em" aria-hidden="true">🏪</span><div class="st-row-b"><div class="pn">${esc(name)}</div><div class="mut">📍 ${esc(county)} County</div></div><span class="st-arrow" aria-hidden="true">›</span></div>`;
function fillMarkets() {
  const el = $('#stbody'); if (!el) return;
  const county = S.marketsCounty || ALL_COUNTIES_V;
  const q = (S.marketsQuery || '').trim().toLowerCase();
  const counties = county == ALL_COUNTIES_V ? Object.keys(MARKET_DIRECTORY).filter((c) => MARKET_DIRECTORY[c].length) : [county];
  const sections = counties.map((c) => {
    const names = (MARKET_DIRECTORY[c] || []).filter((n) => !q || n.toLowerCase().includes(q));
    if (!names.length) return '';
    return `<h3>${esc(c)}</h3><div class="card">${names.map((n) => marketRow(c, n)).join('')}</div>`;
  }).filter(Boolean);
  const noMarketsForCounty = county != ALL_COUNTIES_V && !(MARKET_DIRECTORY[county] || []).length;
  el.innerHTML = `${noMarketsForCounty ? `<p class="mut">${t('sNoMarketsCounty')}</p>` : sections.length ? sections.join('') : `<p class="mut">${t('none')}</p>`}
<p class="mkt-src-note">ℹ️ ${esc(MARKETS_SOURCE_NOTE)}</p>`;
}
function fillStores() { (S.storesView == 'markets' ? fillMarkets : fillSellers)(); }
A.sdfiltsoon = () => toast(t('sCatSoon'));
A.storeq = (el) => { S.storeQuery = el.value; fillSellers(); };
A.storeseeall = () => { S.storesSeeAll = true; fillSellers(); };
A.storesearchtoggle = () => { if (S.tab != 'stores' || S.storeProfileId) { S.tab = 'stores'; S.storeProfileId = null; render(); scrollTo(0, 0); } const sel = S.storesView == 'markets' ? '#mktq' : '#storeq'; const el = $(sel); if (el) { el.focus(); el.scrollIntoView({ block: 'center' }); } };
A.stview = (d) => { S.storesView = d.v; render(); };
A.mktq = (el) => { S.marketsQuery = el.value; fillMarkets(); };
A.mktCounty = (el) => { S.marketsCounty = el.value; fillMarkets(); };
// when a store profile has been opened (S.storeProfileId, set by A.rprofile), show that page instead of the
// directory -- same 'stores' tab throughout, so the bottom nav's Stores indicator stays active and the nav
// itself stays functional, exactly like the approved screenshot. A.storeback (the page's own "←" button)
// clears S.storeProfileId to come back here.
V.stores = () => {
  if (S.storeProfileId) return storeProfileHtml(S.storeProfileId);
  if (S.marketProfileKey) return marketProfileHtml(S.marketProfileKey);
  const view = S.storesView == 'markets' ? 'markets' : 'sellers';
  const sellersBar = `<div class="store-search"><input id="storeq" type="search" placeholder="${esc(t('sSearchPh'))}" value="${esc(S.storeQuery || '')}" data-a-change="storeq" aria-label="${esc(t('sSearchPh'))}"></div>
<div class="chips cat-strip store-kind-strip" role="group">${STORE_KINDS.map(([k]) => `<button class="chip" aria-pressed="${k == 'all'}" data-a="${k == 'all' ? 'noop' : 'sdfiltsoon'}">${t('sKind_' + k)}</button>`).join('')}</div>`;
  const marketCountyOpt = (c) => `<option value="${esc(c)}" ${c == (S.marketsCounty || ALL_COUNTIES_V) ? 'selected' : ''}>${esc(c)}</option>`;
  const marketsBar = `<div class="store-search"><input id="mktq" type="search" placeholder="${esc(t('sMarketsSearchPh'))}" value="${esc(S.marketsQuery || '')}" data-a-change="mktq" aria-label="${esc(t('sMarketsSearchPh'))}"></div>
<label class="f mkt-county-f" for="mktCounty">${t('sSelectCounty')}</label><select id="mktCounty" data-a-change="mktCounty">${marketCountyOpt(ALL_COUNTIES_V)}${Object.keys(MARKET_DIRECTORY).map(marketCountyOpt).join('')}</select>`;
  return `<div class="stores-redesign stores-dir"><h2>${esc(t('stores'))}</h2>
<div class="seg store-view-seg" role="tablist">${[['sellers', 'sSellers'], ['markets', 'sMarkets']].map(([v, k]) => `<button role="tab" aria-selected="${view == v}" data-a="stview" data-v="${v}">${t(k)}</button>`).join('')}</div>
${view == 'sellers' ? sellersBar : marketsBar}
<div id="stbody"></div></div>`;
};
A.noop = () => {};
// Market Store Profile (approved 2026-12-04): opened from a market row in the Markets directory
// (fillMarkets()'s marketRow(), via A.mktprofile below), reusing the exact same 'stores' tab and
// visual language as the seller Store Profile above (.stores-redesign/.store-hero/.store-tabs/
// .sprod/.card.prodc) -- see supabase/proposals/market-products-catalogue.sql for the schema
// inspection/proposal this page's (currently empty-in-production) data depends on. Two categories
// only, per approved scope: vegetables and cereals/grains -- no fruits, livestock or equipment.
const MKT_PROD_CATS = ['vegetable', 'cereal'];
const mktProductCard = (p) => `<div class="card prodc mktprodc">${p.photo ? `<div class="cvb"><img src="${esc(p.photo)}" loading="lazy" alt="${esc(p.name)}"></div>` : `<div class="em" aria-hidden="true">${p.category == 'vegetable' ? '🥬' : '🌾'}</div>`}<div class="pn">${esc(p.name)}</div><div class="price">${p.price != null ? `${KES(p.price)}${p.unit ? ` <span class="mut">/ ${esc(p.unit)}</span>` : ''}` : `<span class="mut">${t('sPriceUnavail')}</span>`}</div></div>`;
// Only the results list is patched (focus-preserving pattern, same as fillSellers()/fillMarkets()
// above) so typing in the in-market search box (#mktpq) never loses focus/cursor position.
function fillMarketProfile() {
  const el = $('#mktpbody'); if (!el) return;
  const key = S.marketProfileKey; if (!key) return;
  const all = getMarketProducts(PREVIEW_MODE, key);
  const cat = S.marketProfCat || 'vegetable';
  const q = (S.marketProfQuery || '').trim().toLowerCase();
  const byCat = all.filter((p) => p.category == cat);
  const shown = q ? byCat.filter((p) => p.name.toLowerCase().includes(q)) : byCat;
  el.innerHTML = shown.length ? `<div class="sprod">${shown.map(mktProductCard).join('')}</div>`
    : `<p class="mut">${all.length ? t('sNoCatProducts') : t('sNoMarketProducts')}</p>`;
}
const marketProfileHtml = (key) => {
  const [county, name] = key.split('|');
  const cat = S.marketProfCat || 'vegetable';
  return `<div class="stores-redesign"><button class="lk back-a" data-a="mktback" aria-label="${t('sBack')}">←</button><div class="store-hero"><div class="ic"><div class="em" aria-hidden="true">🏪</div></div><div class="pn">${esc(name)}</div><div class="mut">📍 ${esc(county)} County</div></div><div class="store-tabs" role="group">${MKT_PROD_CATS.map((c) => `<button class="chip" aria-pressed="${cat == c}" data-a="mktProfCat" data-v="${c}">${t(c == 'vegetable' ? 'mktCatVeg' : 'mktCatCereal')}</button>`).join('')}</div><div class="store-search"><input id="mktpq" type="search" placeholder="${esc(t('sMarketProfSearchPh'))}" value="${esc(S.marketProfQuery || '')}" data-a-change="mktProfQ" aria-label="${esc(t('sMarketProfSearchPh'))}"></div><div id="mktpbody"></div>${PREVIEW_MODE ? `<p class="mkt-src-note">ℹ️ ${esc(t('sMarketProdSample'))}</p>` : ''}</div>`;
};
A.mktprofile = (d) => { S.marketProfileKey = `${d.county}|${d.name}`; S.marketProfCat = 'vegetable'; S.marketProfQuery = ''; render(); scrollTo(0, 0); };
A.mktback = () => { S.marketProfileKey = null; render(); scrollTo(0, 0); };
A.mktProfCat = (d) => { S.marketProfCat = d.v; S.marketProfQuery = ''; render(); };
A.mktProfQ = (el) => { S.marketProfQuery = el.value; fillMarketProfile(); };
const _chrome0 = chrome;
chrome = function () {
  _chrome0();
  // Header bell/cart badges: same counts already computed by the untouched chrome() above (VF.unread(), cnt()) —
  // no new state, no new query.
  const belln = $('#hbelln'), cartn = $('#hcartn'), vn2 = VF.unread(), cn = cnt();
  if (belln) { belln.hidden = !vn2; belln.textContent = vn2; }
  if (cartn) { cartn.hidden = !cn; cartn.textContent = cn; }
  const mb = $('#mmore');
  if (mb) { mb.hidden = !NAV5; if (NAV5) { mb.textContent = t('more') + (moreBadge() ? ' · ' + moreBadge() : ''); } }
  // Home screen header (2026-12-02 redesign): search icon + cart only, "Soko" in gold -- see #hsearch/.home-on
  // in index.html/style.css. Every other tab's header is untouched by this.
  document.documentElement.classList.toggle('home-on', !ADM && S.tab == 'shop');
  // Stores-directory-only header + dark forest-green theme (2026-12-03), approved Stores landing-page redesign.
  // Scoped to html.stores-dir-on, set only while on the Stores tab AND showing the directory (S.storeProfileId
  // unset) -- the Store Profile drill-down (same 'stores' tab) is excluded on purpose, so it keeps the separate,
  // lighter look already built for it from the earlier approved Store Profile screenshot. See #hstitle/
  // #hstoresearch in index.html and the matching rules in style.css.
  document.documentElement.classList.toggle('stores-dir-on', !ADM && S.tab == 'stores' && !S.storeProfileId && !S.marketProfileKey);
  const hst = $('#hstitle');
  if (hst) { hst.hidden = !(S.tab == 'stores' && !S.storeProfileId && !S.marketProfileKey); hst.textContent = t('stores'); }
  // Verified gets its own class + a small "Soon" tag so it reads as present-but-disabled at a glance, not just
  // on tap — it is never rendered as aria-current (it can't become the active tab) and is excluded from the
  // isSeller()/RD.isRider() role juggling below since it behaves the same for every role until it has a feature.
  $('#nav').innerHTML = TABS5.map(([k, i]) => `<button class="${k == 'verified' ? 'soon-tab' : ''}" data-a="${k == 'verified' ? 'soon' : 'tab'}" data-v="${k}" ${k != 'verified' && k == S.tab ? 'aria-current="page"' : ''}><span aria-hidden="true">${i}</span>${t(k == 'shop' ? 'home' : k == 'account' ? 'acct' : k)}${k == 'verified' ? `<i class="soon-tag">${t('soonTag')}</i>` : ''}</button>`).join('');
};

// Android app: Google sign-in comes back to /app-return (the only link the app opens). Finish the sign-in, then
// continue to the real page (e.g. /admin), keeping any sign-in error message for readRedirectError.
if (location.pathname.startsWith('/app-return')) {
  const to = location.pathname.slice('/app-return'.length) || '/';
  const err = /error/.test(location.search + location.hash) ? location.search + location.hash : '';
  sb.auth.getSession().finally(() => location.replace(to + err));
} else {
render();
refreshAll().then(() => { if (GG.needsProfile()) S.tab = 'account'; if (S.profile) { S.phone = showPh(S.profile.phone); S.f.y = S.profile.county; } subscribe(); render(); });
}
