// "Recommended for you" — vegetable market-price board.
//
// Per explicit product direction (2026-12-02): this section is being narrowed, for now, to show
// VEGETABLES ONLY, as market-price reference cards (a vegetable + which market/town it was priced
// at + price/unit + a prominent "MARKET PRICE" label + when it was last updated) rather than
// individual seller listings. It is intentionally NOT a product you can add to cart or contact a
// seller about -- it is a price reference, kept separate from the real per-seller listings shown
// everywhere else in the app (cardHtml()/mediaOf()).
//
// Data source, by build:
//   - Live app (production): must show real, verified market prices. No such data source exists
//     in the backend yet -- wiring this up needs a new, admin-maintained price table (or a vetted
//     external feed) and is a separate proposal requiring its own explicit approval before any SQL
//     is written, per standing project rules. Until that exists, getMarketPrices() returns an empty
//     list in production builds, so the app never shows an invented or unverified price as if it
//     were real. The section simply doesn't render (see recommendedHtml() in main.js) rather than
//     guess.
//   - Development preview (VITE_PREVIEW_MODE=1): uses the illustrative sample rows below so the
//     card design and layout can be reviewed. Every row here is a made-up example price for UI
//     testing only -- not a real quote from any of the named markets -- and the UI marks each card
//     with an "Illustrative sample price" label in addition to the always-shown "MARKET PRICE" tag,
//     exactly mirroring the disclosure already used for the existing SAMPLE_STORES preview content.
//
// `category` is included on every row (currently always 'vegetable') so this can be widened later
// to fruits, grains and farm inputs -- per direction, explicitly out of scope for now -- without
// changing the row shape, the card renderer, or this module's exports.

const now = Date.now();
const daysAgo = (n) => new Date(now - n * 86400000).toISOString();

export const PREVIEW_VEGETABLE_MARKET_PRICES = [
  { id: 'mkt-1', category: 'vegetable', vegetable: 'Sukuma Wiki (Kale)', photo: '/sample/sukuma-wiki-real.png', emoji: '🥬', market: 'Wakulima Market', town: 'Nairobi', price: 25, unit: 'kg', updated_at: daysAgo(0) },
  { id: 'mkt-2', category: 'vegetable', vegetable: 'Sukuma Wiki (Kale)', photo: '/sample/sukuma-wiki-real.png', emoji: '🥬', market: 'Kongowea Market', town: 'Mombasa', price: 35, unit: 'kg', updated_at: daysAgo(1) },
  { id: 'mkt-3', category: 'vegetable', vegetable: 'Tomatoes', photo: '/sample/tomatoes-crate-real.png', emoji: '🍅', market: 'Marikiti Market', town: 'Nairobi', price: 90, unit: 'kg', updated_at: daysAgo(0) },
  { id: 'mkt-4', category: 'vegetable', vegetable: 'Tomatoes', photo: '/sample/tomatoes-crate-real.png', emoji: '🍅', market: 'Kibuye Market', town: 'Kisumu', price: 75, unit: 'kg', updated_at: daysAgo(2) },
  { id: 'mkt-5', category: 'vegetable', vegetable: 'Onions', photo: '/sample/onions-red-real.png', emoji: '🧅', market: 'Wakulima Market', town: 'Nakuru', price: 95, unit: 'kg', updated_at: daysAgo(1) },
  { id: 'mkt-6', category: 'vegetable', vegetable: 'Irish Potatoes', photo: '/sample/potatoes-irish-real.png', emoji: '🥔', market: 'Karatina Market', town: 'Nyeri', price: 55, unit: 'kg', updated_at: daysAgo(3) },
  { id: 'mkt-7', category: 'vegetable', vegetable: 'Cabbage', photo: '', emoji: '🥬', market: 'Eldoret Main Market', town: 'Eldoret', price: 30, unit: 'kg', updated_at: daysAgo(2) },
  { id: 'mkt-8', category: 'vegetable', vegetable: 'Carrots', photo: '', emoji: '🥕', market: 'City Market', town: 'Nairobi', price: 70, unit: 'kg', updated_at: daysAgo(1) },
];

// getMarketPrices(previewMode) -- single entry point used by main.js so the "no real data yet in
// production" decision lives in one place.
export const getMarketPrices = (previewMode) => (previewMode ? PREVIEW_VEGETABLE_MARKET_PRICES : []);
