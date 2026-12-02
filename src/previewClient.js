// Preview-mode Supabase stand-in. Used ONLY when VITE_PREVIEW_MODE=1 (see src/supabase.js), which is
// set exclusively as a Vercel *Preview*-environment variable — never Production. This module never
// imports '@supabase/supabase-js' and never constructs a URL from real config, so it is structurally
// incapable of reaching any real Supabase project, production included: there is no network call
// anywhere in this file.
//
// It implements just enough of the supabase-js client surface (auth, from().., rpc(), storage, channel)
// for the app's existing code (src/main.js and the feature modules it wires up) to run unmodified
// against an in-memory, per-page-load data set. Nothing here persists across a reload or is shared
// between visitors — it is local to the single browser tab.

import { PREVIEW_LISTINGS, PREVIEW_APP_SETTINGS } from './previewSampleData.js';

const uid = (p) => `${p}-${Math.random().toString(36).slice(2, 10)}`;

// ---------------------------------------------------------------- query builder
// Minimal, generic stand-in for the PostgREST query builder. Supports the handful of chained methods
// actually used in this app (select/insert/update/upsert/delete, eq/neq/is/in/match, order/limit/range,
// single/maybeSingle) against a plain in-memory array per table. Awaiting it resolves via `.then`,
// exactly like the real supabase-js builder.
class PreviewQuery {
  constructor(table, store) {
    this.table = table; this.store = store;
    this._op = null; this._payload = null; this._filters = [];
    this._order = null; this._limit = null; this._single = false; this._maybeSingle = false;
  }
  select() { if (!this._op) this._op = 'select'; return this; }
  insert(payload) { this._op = 'insert'; this._payload = payload; return this; }
  update(payload) { this._op = 'update'; this._payload = payload; return this; }
  upsert(payload) { this._op = 'upsert'; this._payload = payload; return this; }
  delete() { this._op = 'delete'; return this; }
  eq(col, val) { this._filters.push(['eq', col, val]); return this; }
  neq(col, val) { this._filters.push(['neq', col, val]); return this; }
  is(col, val) { this._filters.push(['is', col, val]); return this; }
  in(col, vals) { this._filters.push(['in', col, vals]); return this; }
  match(obj) { this._filters.push(['match', obj]); return this; }
  order(col, opts) { this._order = { col, asc: !(opts && opts.ascending === false) }; return this; }
  limit(n) { this._limit = n; return this; }
  range(a, b) { this._limit = b - a + 1; return this; }
  single() { this._single = true; return this; }
  maybeSingle() { this._maybeSingle = true; return this; }
  _rows() {
    let rows = this.store.get(this.table) || [];
    for (const f of this._filters) {
      if (f[0] === 'eq') rows = rows.filter((r) => r[f[1]] == f[2]);
      else if (f[0] === 'neq') rows = rows.filter((r) => r[f[1]] != f[2]);
      else if (f[0] === 'is') rows = rows.filter((r) => (r[f[1]] ?? null) === f[2]);
      else if (f[0] === 'in') rows = rows.filter((r) => (f[2] || []).includes(r[f[1]]));
      else if (f[0] === 'match') rows = rows.filter((r) => Object.entries(f[1]).every(([k, v]) => r[k] == v));
    }
    if (this._order) rows = [...rows].sort((a, b) => ((a[this._order.col] > b[this._order.col] ? 1 : -1) * (this._order.asc ? 1 : -1)));
    if (this._limit != null) rows = rows.slice(0, this._limit);
    return rows;
  }
  then(resolve) {
    let data = null, error = null;
    try {
      if (this._op === 'insert') {
        const rows = this.store.get(this.table) || [];
        const items = (Array.isArray(this._payload) ? this._payload : [this._payload]).map((it) => ({ id: it.id || uid('preview'), created_at: new Date().toISOString(), ...it }));
        this.store.set(this.table, [...items, ...rows]);
        data = (this._single || this._maybeSingle) ? items[0] : items;
      } else if (this._op === 'update') {
        const matchIds = this._rows().map((r) => r.id);
        const rows = (this.store.get(this.table) || []).map((r) => (matchIds.includes(r.id) ? { ...r, ...this._payload } : r));
        this.store.set(this.table, rows);
        data = rows.filter((r) => matchIds.includes(r.id));
        if (this._single || this._maybeSingle) data = data[0] || null;
      } else if (this._op === 'upsert') {
        let rows = this.store.get(this.table) || [];
        const items = Array.isArray(this._payload) ? this._payload : [this._payload];
        for (const it of items) {
          const idx = it.id ? rows.findIndex((r) => r.id === it.id) : -1;
          if (idx >= 0) rows[idx] = { ...rows[idx], ...it };
          else rows = [{ id: it.id || uid('preview'), created_at: new Date().toISOString(), ...it }, ...rows];
        }
        this.store.set(this.table, rows);
        data = items;
      } else if (this._op === 'delete') {
        const matchIds = this._rows().map((r) => r.id);
        this.store.set(this.table, (this.store.get(this.table) || []).filter((r) => !matchIds.includes(r.id)));
        data = [];
      } else {
        data = this._rows();
        if (this._single) { data = data[0] || null; if (!data) error = { message: 'No rows found', code: 'PGRST116' }; }
        else if (this._maybeSingle) data = data[0] || null;
      }
    } catch (e) { data = null; error = { message: String((e && e.message) || e) }; }
    resolve({ data, error });
  }
}

// ---------------------------------------------------------------- storage
class PreviewBucket {
  constructor(name) { this.name = name; }
  async upload(path) { return { data: { path }, error: null }; }
  getPublicUrl(path) { return { data: { publicUrl: `https://preview.invalid/storage/${this.name}/${path}` } }; }
  async remove(paths) { return { data: paths, error: null }; }
  async list() { return { data: [], error: null }; }
  async download() { return { data: null, error: { message: 'Not available in preview mode.' } }; }
}

// ---------------------------------------------------------------- auth
// A sign-up/sign-in that "just works" for preview testing: it fabricates a session and also writes a
// matching row into the in-memory `profiles` table (mirroring what the real backend's trigger does),
// so the rest of the app (which reads S.profile) behaves the same as with a real account.
function createPreviewAuth(store) {
  let session = null;
  const listeners = [];
  const fire = (event) => listeners.slice().forEach((cb) => { try { cb(event, session); } catch (e) { /* ignore */ } });
  return {
    async getSession() { return { data: { session }, error: null }; },
    async getUser() { return { data: { user: session ? session.user : null }, error: null }; },
    async signUp({ email, password, options }) {
      const meta = (options && options.data) || {};
      const user = { id: uid('preview-user'), email, user_metadata: meta };
      const profiles = store.get('profiles') || [];
      store.set('profiles', [{ id: user.id, name: meta.name || 'Preview User', role: meta.role || 'buyer', biz: meta.biz || '', phone: meta.phone || '', county: meta.county || 'Nairobi', created_at: new Date().toISOString() }, ...profiles]);
      session = { user, access_token: 'preview-token' };
      fire('SIGNED_IN');
      return { data: { user, session }, error: null };
    },
    async signInWithPassword({ email }) {
      // No real credential check in preview mode — any phone/password combination signs in to a demo account.
      const existing = (store.get('profiles') || [])[0];
      const user = { id: (existing && existing.id) || uid('preview-user'), email, user_metadata: {} };
      session = { user, access_token: 'preview-token' };
      fire('SIGNED_IN');
      return { data: { user, session }, error: null };
    },
    async signOut() { session = null; fire('SIGNED_OUT'); return { error: null }; },
    async linkIdentity() { return { data: null, error: { message: 'Google sign-in is not available in this preview.' } }; },
    async signInWithOAuth() { return { data: null, error: { message: 'Google sign-in is not available in this preview.' } }; },
    onAuthStateChange(cb) {
      listeners.push(cb);
      return { data: { subscription: { unsubscribe() { const i = listeners.indexOf(cb); if (i >= 0) listeners.splice(i, 1); } } } };
    },
  };
}

// RPC name -> safe canned response, so every existing call site (which already expects arrays or
// falsy-checked objects — see e.g. VF.loadVerified()'s v.data.map(...)) gets a shape it can consume
// without crashing, instead of a generic null.
const RPC_RESPONSES = {
  verified_sellers: [],
  seller_whatsapp: [],
  active_promotions: [],
  available_riders: [],
  delivery_contacts: [],
  admin_revenue: { gross: 0, net: 0 },
  seller_contact: { phone: '254700000000' }, // clearly-fake preview placeholder, not a real contact
};

export function createPreviewClient() {
  const store = new Map();
  store.set('listings', PREVIEW_LISTINGS.map((r) => ({ ...r })));
  store.set('app_settings', PREVIEW_APP_SETTINGS.map((r) => ({ ...r })));
  for (const t of ['profiles', 'orders', 'admins', 'reports', 'social_channels', 'social_posts', 'riders', 'deliveries', 'promo_requests', 'promo_services', 'seller_notifications', 'seller_verifications', 'verification_cases', 'verification_blocks', 'verification_audit', 'verification_purge_queue', 'engagements']) {
    if (!store.has(t)) store.set(t, []);
  }

  return {
    auth: createPreviewAuth(store),
    from(table) { return new PreviewQuery(table, store); },
    async rpc(name) { return { data: Object.prototype.hasOwnProperty.call(RPC_RESPONSES, name) ? RPC_RESPONSES[name] : [], error: null }; },
    storage: { from(name) { return new PreviewBucket(name); } },
    channel() { return { on() { return this; }, subscribe(cb) { if (cb) cb('SUBSCRIBED'); return this; } }; },
    removeChannel() { /* no-op: no real-time connection exists in preview mode */ },
  };
}
