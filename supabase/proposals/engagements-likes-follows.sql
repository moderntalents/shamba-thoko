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
-- Purpose: backs the live Like/Follow counters added in this commit (see
-- visitorId()/engRows()/engCount()/engMine()/loadEngagements()/engToggle() and
-- A.mktlike/A.mktfollow/A.prodlike/A.prodfollow in src/main.js). Those
-- functions already call sb.from('engagements') -- until this migration is
-- reviewed, approved and run, those calls will simply error against the real
-- backend (handled gracefully: counts read as 0, a toggle reverts itself).
-- In Vercel Preview builds (VITE_PREVIEW_MODE=1) the same code already works
-- end-to-end against the in-memory preview client, which supports any table
-- name generically -- so the feature is fully testable in preview right now,
-- for the current browser tab/session, without this table existing anywhere.
-- ============================================================================

create table if not exists public.engagements (
  id bigint generated always as identity primary key,
  kind text not null check (kind in ('like', 'follow')),
  -- 'product'      -> target_id is a listing id (products.id), used for a product's ❤️ Love button
  -- 'market_price' -> target_id is a market-price row id, used for a market-price card's ❤️ Love button
  -- 'seller'       -> target_id is the seller's account id (or, for sellers without an account, their
  --                   listed business/name), used for "Follow" on a product card -- shared across every
  --                   one of that seller's cards
  -- 'market'       -> target_id is "<market>|<town>", used for "Follow" on a market-price card -- shared
  --                   across every price card from that same market
  target_type text not null check (target_type in ('product', 'market_price', 'seller', 'market')),
  target_id text not null,
  -- A logged-in user's own account id ("u_<uuid>"), or a generated anonymous id stored in that visitor's
  -- own browser ("v_<random>") for visitors without an account. Never a real name, phone number, or other
  -- personal detail -- just an opaque token the client already generated itself.
  visitor_id text not null,
  created_at timestamptz not null default now(),
  -- The actual duplicate-prevention mechanism: a second insert with the same four values is rejected by
  -- Postgres itself (unique_violation, SQLSTATE 23505), not merely by client-side checking -- so it holds
  -- even under a double-click race or two open tabs/devices for the same visitor.
  unique (kind, target_type, target_id, visitor_id)
);

create index if not exists engagements_target_idx on public.engagements (kind, target_type, target_id);
create index if not exists engagements_visitor_idx on public.engagements (visitor_id);

alter table public.engagements enable row level security;

-- Counts must be publicly readable (that's the whole feature), including for visitors who aren't logged in.
create policy "engagements_select_all" on public.engagements
  for select using (true);

-- Insert/delete are open to the anon key, same as the rest of this app's public-facing tables -- there is no
-- separate anonymous-auth session per visitor (the app doesn't use Supabase Anonymous Sign-ins), so, as with
-- any anon-key table, Postgres cannot itself verify that the visitor_id in a request actually belongs to the
-- browser sending it. The unique constraint above still fully prevents a *duplicate* like/follow from the
-- same visitor_id. What it does not fully prevent is a visitor_id being guessed by a third party well enough
-- to delete someone else's like/follow -- a low-value target (it only removes a +1, invents no data), and the
-- same trust model this app already uses elsewhere for its anon-key tables. Flagging this plainly rather than
-- overstating the guarantee; happy to harden it further (e.g. real anonymous auth sessions) if wanted.
create policy "engagements_insert_any" on public.engagements
  for insert with check (true);

create policy "engagements_delete_any" on public.engagements
  for delete using (true);
