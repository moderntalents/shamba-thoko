// Preview-mode sample data only. Used exclusively when VITE_PREVIEW_MODE=1 (see src/supabase.js /
// src/previewClient.js). Never imported or reachable when that flag is unset, so it has zero effect
// on the production build. Shapes mirror the real `listings` table columns exactly (see toListing()
// in main.js) so the redesign screens render the same way they would with real data.
//
// All names, phone numbers, prices and ids below are invented placeholders for UI testing only —
// none refer to real sellers, and none are published anywhere outside this disposable preview build.
//
// Photos: site-relative paths under public/sample/, the same already-approved location and treatment
// used by the app's existing SAMPLE_STORES preview feature (see the PHOTOS map in main.js) — real,
// realistic-looking product photos with no people, no text, no brand/logo, generated via the user's own
// Canva account for this purpose. mediaUrl() (src/supabase.js) passes a leading-"/" path through
// unchanged instead of rewriting it into a Supabase storage URL, so these render with no network call.
// Three (avocado-hass, avocado-seedlings, fish-tilapia) reuse the existing approved sample photos;
// the rest were generated for this redesign preview. Anything without a photo falls back to the
// existing emoji placeholder via mediaOf() in main.js -- nothing is ever broken or blank.
const photo = (path) => [{ path, k: 'img' }];

const now = Date.now();
const daysAgo = (n) => new Date(now - n * 86400000).toISOString();

export const PREVIEW_LISTINGS = [
  { id: 'prev-l1', name: 'Sukuma Wiki (Kale)', category: 'produce', price: 20, unit: 'bunch', seller_name: 'Muchina Farm (Preview)', county: 'Kiambu', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-1', hidden: false, cover: '/sample/sukuma-wiki-real.png', video: null, photos: photo('/sample/sukuma-wiki-real.png'), created_at: daysAgo(1) },
  { id: 'prev-l2', name: 'Hass Avocado', category: 'produce', price: 15, unit: 'piece', seller_name: 'Muchina Farm (Preview)', county: 'Kiambu', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-1', hidden: false, cover: '/sample/avocado-hass-real.jpg', video: null, photos: photo('/sample/avocado-hass-real.jpg'), created_at: daysAgo(2) },
  { id: 'prev-l3', name: 'Green Maize (Dozen)', category: 'produce', price: 250, unit: 'dozen', seller_name: 'Kariuki Farm (Preview)', county: 'Nakuru', chem: false, seller_rider: true, buyer_rider: false, owner: 'prev-owner-2', hidden: false, cover: '/sample/maize-green-cob-real.png', video: null, photos: photo('/sample/maize-green-cob-real.png'), created_at: daysAgo(1) },
  { id: 'prev-l4', name: 'Irish Potatoes (Bag)', category: 'produce', price: 1800, unit: 'bag', seller_name: 'Kariuki Farm (Preview)', county: 'Nakuru', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-2', hidden: false, cover: '/sample/potatoes-irish-real.png', video: null, photos: photo('/sample/potatoes-irish-real.png'), created_at: daysAgo(3) },
  { id: 'prev-l5', name: 'Tilapia (Fresh)', category: 'produce', price: 450, unit: 'kg', seller_name: 'Davis Kiosk (Preview)', county: 'Kisumu', chem: false, seller_rider: false, buyer_rider: true, owner: 'prev-owner-3', hidden: false, cover: '/sample/fish-tilapia-real.jpg', video: null, photos: photo('/sample/fish-tilapia-real.jpg'), created_at: daysAgo(1) },
  { id: 'prev-l6', name: 'Tomatoes (Crate)', category: 'produce', price: 2200, unit: 'crate', seller_name: "Wa Penina Shop (Preview)", county: 'Nairobi', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-4', hidden: false, cover: '/sample/tomatoes-crate-real.png', video: null, photos: photo('/sample/tomatoes-crate-real.png'), created_at: daysAgo(2) },
  { id: 'prev-l7', name: 'Onions (Bag)', category: 'produce', price: 3200, unit: 'bag', seller_name: "Wa Penina Shop (Preview)", county: 'Nairobi', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-4', hidden: false, cover: '/sample/onions-red-real.png', video: null, photos: photo('/sample/onions-red-real.png'), created_at: daysAgo(4) },
  { id: 'prev-l8', name: 'Tomato Seedlings', category: 'seedling', price: 5, unit: 'seedling', seller_name: 'Green Nursery (Preview)', county: 'Meru', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-5', hidden: false, cover: '', video: null, photos: [], created_at: daysAgo(1) },
  { id: 'prev-l9', name: 'Kale Seedlings', category: 'seedling', price: 4, unit: 'seedling', seller_name: 'Green Nursery (Preview)', county: 'Meru', chem: false, seller_rider: true, buyer_rider: true, owner: 'prev-owner-5', hidden: false, cover: '/sample/kale-seedlings-real.png', video: null, photos: photo('/sample/kale-seedlings-real.png'), created_at: daysAgo(5) },
  { id: 'prev-l10', name: 'Avocado Seedlings (Grafted)', category: 'seedling', price: 150, unit: 'seedling', seller_name: 'Green Nursery (Preview)', county: 'Meru', chem: false, seller_rider: true, buyer_rider: false, owner: 'prev-owner-5', hidden: false, cover: '/sample/avocado-seedlings-real.jpg', video: null, photos: photo('/sample/avocado-seedlings-real.jpg'), created_at: daysAgo(6) },
  { id: 'prev-l11', name: 'NPK Fertiliser (50kg)', category: 'input', price: 4500, unit: 'bag', seller_name: 'Farm Inputs Depot (Preview)', county: 'Uasin Gishu', chem: true, seller_rider: true, buyer_rider: true, owner: 'prev-owner-6', hidden: false, cover: '', video: null, photos: [], created_at: daysAgo(2) },
  { id: 'prev-l12', name: 'Foliar Feed (1L)', category: 'input', price: 650, unit: 'bottle', seller_name: 'Farm Inputs Depot (Preview)', county: 'Uasin Gishu', chem: true, seller_rider: true, buyer_rider: true, owner: 'prev-owner-6', hidden: false, cover: '/sample/foliar-feed-real.png', video: null, photos: photo('/sample/foliar-feed-real.png'), created_at: daysAgo(3) },
];

// Keyed by email (demo sign-in shortcut) so loadProfile() finds a sensible row straight after sign-up.
export const PREVIEW_APP_SETTINGS = [
  { key: 'verification_fee', value: '500' },
  { key: 'verification_months', value: '12' },
  { key: 'verification_payment_info', value: 'Preview only — no real payment is collected.' },
];
