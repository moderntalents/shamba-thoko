-- ============================================================================
-- PROPOSAL ONLY -- NOT APPLIED TO ANY SUPABASE PROJECT.
--
-- This file is deliberately kept outside supabase/migrations/ (and out of its
-- YYYYMMDDHHMMSS_ naming convention) so it is never picked up automatically by
-- `supabase db push`, migration tooling, or mistaken for an already-applied
-- migration. It must not be applied -- to this project's production Supabase
-- project (nskbksmguplcdchbbxje) or any other -- without a separate, explicit
-- approval message from the project owner, per standing project rules.
--
-- ----------------------------------------------------------------------------
-- WHY THIS IS NEEDED (the inspection the owner asked for, 2026-12-04)
-- ----------------------------------------------------------------------------
-- The owner asked for every Market Store Profile to show that market's own,
-- independent catalogue of Vegetables/Cereals with market-specific prices and
-- units, and asked first whether the existing database supports this.
--
-- It does not. Confirmed by inspecting the real schema (supabase/migrations/)
-- and the app's own existing market-price code:
--   - public.listings (20261121120000_init.sql) is seller-owned per-product
--     inventory (owner uuid, category in produce/seedling/input) -- it has no
--     concept of "market", and is not the right table to extend for this (it
--     would conflate real seller listings with an admin-maintained reference
--     catalogue).
--   - There is no public.markets table at all today -- src/marketsDirectory.js
--     (added for the Stores "Markets" view) is a static, in-app list of
--     county -> market names only; it is not a database table and carries no
--     id a product row could reference.
--   - src/marketPrices.js's PREVIEW_VEGETABLE_MARKET_PRICES is explicitly
--     documented in its own file header as illustrative sample data for UI
--     review only, keyed loosely by a market/town text pair, covering ~7
--     towns with made-up example prices -- not real per-market inventory, and
--     getMarketPrices() already returns an empty list in every production
--     build, because "No such data source exists in the backend yet."
--
-- So: no table today can hold "this market, this product, this market's own
-- price, independent of every other market's price for the same product."
-- This proposal adds exactly that, and nothing else.
--
-- ----------------------------------------------------------------------------
-- WHAT THIS ADDS
-- ----------------------------------------------------------------------------
-- 1. public.markets -- one row per real market, seeded verbatim from the
--    owner-supplied directory already in src/marketsDirectory.js (83 markets
--    across the 25 counties the owner gave market names for; the other 22 of
--    Kenya's 47 counties are left with no market rows, not fabricated ones,
--    exactly like the frontend directory already does).
-- 2. public.market_products -- one row per (market, product): category
--    ('vegetable'/'cereal' only, per the owner's current scope), name, price
--    (nullable -- a null price is exactly "price unavailable", never a
--    guessed number), unit, an optional photo, and an availability flag, so a
--    market can carry a product in its catalogue while marking it currently
--    out of stock without deleting the row. Every row belongs to exactly one
--    market_id -- no two markets can ever share a price by construction; a
--    product must be added to each market separately with that market's own,
--    verified figures.
--
-- This is an admin-maintained reference catalogue (like public.counties),
-- not seller-submitted content -- writes are restricted to admins; everyone
-- can read it, same as the rest of this app's public marketplace data.
-- ============================================================================

create table public.markets (
  id bigint generated always as identity primary key,
  county text not null references public.counties (name),
  name text not null check (char_length(name) between 2 and 60),
  unique (county, name)
);
alter table public.markets enable row level security;
create policy "markets are public" on public.markets for select to anon, authenticated using (true);

-- Seed: the 83 markets the owner supplied, verbatim (county, market name) -- see src/marketsDirectory.js for
-- the same list as it ships in the app today. No market name here was added, reworded or guessed.
insert into public.markets (county, name) values
('Nairobi', 'Wakulima Market (Marikiti)'),
('Nairobi', 'Gikomba Market'),
('Nairobi', 'City Market'),
('Nairobi', 'Muthurwa Market'),
('Nairobi', 'Dagoretti Market'),
('Nairobi', 'Githurai Market'),
('Nairobi', 'Kangemi Market'),
('Kiambu', 'Ruiru Market'),
('Kiambu', 'Thika Market'),
('Kiambu', 'Juja Market'),
('Kiambu', 'Wangige Market'),
('Kiambu', 'Githunguri Market'),
('Kiambu', 'Limuru Market'),
('Kiambu', 'Karuri Market'),
('Nakuru', 'Nakuru Wakulima Market'),
('Nakuru', 'Nakuru Top Market'),
('Nakuru', 'Molo Market'),
('Nakuru', 'Naivasha Market'),
('Mombasa', 'Kongowea Market'),
('Mombasa', 'Mackinnon Market'),
('Mombasa', 'Mwembe Tayari Market'),
('Kisumu', 'Kibuye Market'),
('Kisumu', 'Jubilee Market'),
('Kisumu', 'Ahero Market'),
('Kisii', 'Daraja Mbili Market'),
('Kisii', 'Kisii Main Market'),
('Kirinyaga', 'Kagio Market'),
('Kirinyaga', 'Kerugoya Market'),
('Kirinyaga', 'Wang''uru Market'),
('Kirinyaga', 'Kutus Market'),
('Kirinyaga', 'Kagumo Market'),
('Nyeri', 'Karatina Market'),
('Nyeri', 'Nyeri Open Air Market'),
('Nyeri', 'Othaya Market'),
('Meru', 'Gakoromone Market'),
('Meru', 'Makutano Market'),
('Meru', 'Nkubu Market'),
('Laikipia', 'Nanyuki Market'),
('Laikipia', 'Nyahururu Market'),
('Laikipia', 'Rumuruti Market'),
('Uasin Gishu', 'Eldoret Municipal Market'),
('Uasin Gishu', 'Huruma Market'),
('Uasin Gishu', 'Kesses Market'),
('Trans-Nzoia', 'Kitale Market'),
('Trans-Nzoia', 'Kiminini Market'),
('Kakamega', 'Kakamega Municipal Market'),
('Kakamega', 'Mumias Market'),
('Bungoma', 'Bungoma Municipal Market'),
('Bungoma', 'Chwele Market'),
('Bungoma', 'Webuye Market'),
('Busia', 'Busia Market'),
('Busia', 'Malaba Market'),
('Busia', 'Nambale Market'),
('Kajiado', 'Kiserian Market'),
('Kajiado', 'Ngong Market'),
('Kajiado', 'Namanga Market'),
('Kajiado', 'Il Bissil Market'),
('Machakos', 'Machakos Market'),
('Machakos', 'Matuu Market'),
('Machakos', 'Athi River Market'),
('Kitui', 'Kalundu Market'),
('Kitui', 'Kitui Main Market'),
('Kitui', 'Mwingi Market'),
('Siaya', 'Siaya Market'),
('Siaya', 'Bondo Market'),
('Siaya', 'Aram Market'),
('Kilifi', 'Kilifi Market'),
('Kilifi', 'Mtwapa Market'),
('Kilifi', 'Malindi Market'),
('Taita-Taveta', 'Voi Market'),
('Taita-Taveta', 'Taveta Market'),
('Taita-Taveta', 'Mwatate Market'),
('Lamu', 'Lamu Market'),
('Lamu', 'Mpeketoni Market'),
('Embu', 'Embu Market'),
('Embu', 'Runyenjes Market'),
('Embu', 'Siakago Market'),
('Kericho', 'Kericho Main Market'),
('Kericho', 'Litein Market'),
('Kericho', 'Londiani Market'),
('Baringo', 'Kabarnet Market'),
('Baringo', 'Eldama Ravine Market'),
('Baringo', 'Marigat Market');

create table public.market_products (
  id bigint generated always as identity primary key,
  market_id bigint not null references public.markets (id) on delete cascade,
  category text not null check (category in ('vegetable', 'cereal')),
  name text not null check (char_length(name) between 2 and 40),
  -- Null price means exactly "price unavailable" -- shown that way in the app, never defaulted or guessed.
  price integer check (price is null or price between 1 and 1000000),
  -- Null unit is allowed for the same reason (an unverified unit is not invented as "kg" by default).
  unit text check (unit is null or char_length(unit) between 1 and 15),
  photo text,
  -- A market can carry a product in its catalogue (so its name/history isn't lost) while marking it
  -- currently out of stock, without deleting the row -- the app only ever shows available = true rows.
  available boolean not null default true,
  updated_at timestamptz not null default now()
);
create index market_products_market_idx on public.market_products (market_id) where available;
alter table public.market_products enable row level security;

create policy "available market products are public" on public.market_products for select to anon, authenticated
  using (available or (select public.is_admin()));
create policy "admins manage market products" on public.market_products for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));

-- No product rows are seeded here -- the owner was explicit that no product, price or stock level should be
-- invented. Once this is approved and applied, real vegetable/cereal entries (name, price, unit, availability)
-- need to be added per market, from verified information, before any market shows anything beyond "no
-- products listed yet" in the app.
