import { createClient } from '@supabase/supabase-js';
import { createPreviewClient } from './previewClient.js';

// Preview mode (full-redesign branch Vercel Preview deployments only — set as a Preview-scoped env var,
// never Production/local): the app runs entirely on in-memory sample data (src/previewClient.js) and
// never creates a real Supabase client, so it cannot reach any real project, production included.
// Checked first and used to short-circuit everything below, so no production URL/key is ever read,
// referenced, or used to open a network connection while this flag is set.
export const PREVIEW_MODE = import.meta.env.VITE_PREVIEW_MODE === '1';

// Public values (safe to ship in the app). Access is controlled by the database rules.
// In preview mode this is intentionally NOT the real project URL (see mediaUrl below), so even a stray
// call that builds a URL from it cannot resolve to production.
export const SUPABASE_URL = PREVIEW_MODE
  ? 'https://preview.invalid'
  : (import.meta.env.VITE_SUPABASE_URL || 'https://nskbksmguplcdchbbxje.supabase.co');
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_stVo5g5OaNn4MvqP9t5aww_SHzrvw0t';

export const sb = PREVIEW_MODE
  ? createPreviewClient()
  : createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

export const BUCKET = 'listing-media';
export const mediaUrl = (path) => (path ? `${SUPABASE_URL}/storage/v1/object/public/${BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}` : '');

// Phone-based accounts: Supabase Auth needs an email, so each phone maps to a private address that is never emailed.
export const phoneEmail = (phone) => `p${phone}@phone.shambasoko.app`;
