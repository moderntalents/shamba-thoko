// Market Store Profile — per-market VEGETABLES/CEREALS product catalogue.
//
// Scope (approved 2026-12-04): vegetables and cereals/grains only. Fruits, livestock and farm
// equipment are explicitly excluded from this feature for now.
//
// Data source, by build — same split already used by marketPrices.js, for the same reason:
//   - Live app (production): there is currently NO database table backing per-market products or
//     prices (see supabase/proposals/market-products-catalogue.sql for the inspection and the
//     proposed, unapplied schema). Until that proposal is reviewed, approved and applied, and real
//     per-market product data is entered, getMarketProducts() returns an EMPTY list for every
//     market in production, so the app never shows an invented product, price or stock level as if
//     it were real — a market's page simply shows "No products listed yet for this market."
//   - Development preview (VITE_PREVIEW_MODE=1): a small illustrative sample for TWO markets only
//     (one row set each), so the page layout, category tabs, in-market search and the "Price
//     unavailable" state can be reviewed before any real data exists. Every row is a made-up
//     example for UI review only — not a real quote from either named market — and is visibly
//     labelled with the same "Illustrative sample price" disclosure already used for the Market
//     Prices board. Prices are deliberately NOT shared between the two sample markets (per "must
//     not be copied from one market to another"), and one sample row has no price at all, to show
//     the required "Price unavailable" state rather than ever guessing a number.
//
// Every row is keyed to one market via `marketKey` ("<county>|<market name>", matching the key
// fillMarkets()/marketRow() use to open a Market Store Profile) so products never leak across
// markets. `price` is nullable — null means "price unavailable", never defaulted or estimated.

const marketKey = (county, name) => `${county}|${name}`;

export const PREVIEW_MARKET_PRODUCTS = [
  // Wakulima Market (Marikiti), Nairobi — sample set A
  { id: 'mp-1', marketKey: marketKey('Nairobi', 'Wakulima Market (Marikiti)'), category: 'vegetable', name: 'Sukuma Wiki (Kale)', photo: '/sample/sukuma-wiki-real.png', price: 25, unit: 'kg' },
  { id: 'mp-2', marketKey: marketKey('Nairobi', 'Wakulima Market (Marikiti)'), category: 'vegetable', name: 'Tomatoes', photo: '/sample/tomatoes-crate-real.png', price: 90, unit: 'kg' },
  { id: 'mp-3', marketKey: marketKey('Nairobi', 'Wakulima Market (Marikiti)'), category: 'vegetable', name: 'Cabbage', photo: '', price: 30, unit: 'kg' },
  { id: 'mp-4', marketKey: marketKey('Nairobi', 'Wakulima Market (Marikiti)'), category: 'cereal', name: 'Dry Maize Grain', photo: '', price: 55, unit: 'kg' },
  { id: 'mp-5', marketKey: marketKey('Nairobi', 'Wakulima Market (Marikiti)'), category: 'cereal', name: 'Beans (Rosecoco)', photo: '', price: null, unit: null },
  // Kongowea Market, Mombasa — sample set B (independent prices, different items, not copied from set A)
  { id: 'mp-6', marketKey: marketKey('Mombasa', 'Kongowea Market'), category: 'vegetable', name: 'Sukuma Wiki (Kale)', photo: '/sample/sukuma-wiki-real.png', price: 35, unit: 'kg' },
  { id: 'mp-7', marketKey: marketKey('Mombasa', 'Kongowea Market'), category: 'vegetable', name: 'Onions', photo: '/sample/onions-red-real.png', price: 100, unit: 'kg' },
  { id: 'mp-8', marketKey: marketKey('Mombasa', 'Kongowea Market'), category: 'cereal', name: 'Rice', photo: '', price: 140, unit: 'kg' },
  { id: 'mp-9', marketKey: marketKey('Mombasa', 'Kongowea Market'), category: 'cereal', name: 'Green Grams', photo: '', price: null, unit: null },
];

// getMarketProducts(previewMode, marketKey) -- single entry point used by main.js, so the
// "no real data yet in production" decision lives in one place, same pattern as getMarketPrices().
export const getMarketProducts = (previewMode, key) => (previewMode ? PREVIEW_MARKET_PRODUCTS.filter((p) => p.marketKey == key) : []);
