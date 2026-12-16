-- Row-Level Security and column-level privileges.
--
-- Clients can:
--   * read public profiles, artworks, cards, and collections
--   * update only profiles.username / profiles.active_wallpaper_id on their row
--   * update only user_cards.is_for_trade / user_cards.gallery_slot on their cards
--   * manage their own wishlists, friendships, and reports
-- Clients cannot mint cards, change ownership, roll finishes, set Verified Visit,
-- change tickets/cosmetics, or write trades directly.

alter table public.profiles enable row level security;
alter table public.artworks enable row level security;
alter table public.user_cards enable row level security;
alter table public.collections enable row level security;
alter table public.collection_artworks enable row level security;
alter table public.wishlists enable row level security;
alter table public.friendships enable row level security;
alter table public.trades enable row level security;
alter table public.trade_items enable row level security;
alter table public.reports enable row level security;

-- ---------------------------------------------------------------------------
-- Profiles
-- ---------------------------------------------------------------------------

drop policy if exists "Profiles are publicly readable" on public.profiles;
create policy "Profiles are publicly readable"
  on public.profiles for select
  to anon, authenticated
  using (true);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- Artworks and collections (public read-only catalog)
-- ---------------------------------------------------------------------------

drop policy if exists "Artworks are publicly readable" on public.artworks;
create policy "Artworks are publicly readable"
  on public.artworks for select
  to anon, authenticated
  using (true);

drop policy if exists "Collections are publicly readable" on public.collections;
create policy "Collections are publicly readable"
  on public.collections for select
  to anon, authenticated
  using (true);

drop policy if exists "Collection artworks are publicly readable"
  on public.collection_artworks;
create policy "Collection artworks are publicly readable"
  on public.collection_artworks for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- User cards (public read; owner may only toggle trade flag and wall slot)
-- ---------------------------------------------------------------------------

drop policy if exists "Cards are publicly readable" on public.user_cards;
create policy "Cards are publicly readable"
  on public.user_cards for select
  to anon, authenticated
  using (true);

drop policy if exists "Owners can update their card display flags" on public.user_cards;
create policy "Owners can update their card display flags"
  on public.user_cards for update
  to authenticated
  using (auth.uid() = owner_id)
  with check (auth.uid() = owner_id);

-- ---------------------------------------------------------------------------
-- Wishlists
-- ---------------------------------------------------------------------------

drop policy if exists "Users can read their own wishlist" on public.wishlists;
create policy "Users can read their own wishlist"
  on public.wishlists for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Users can add to their own wishlist" on public.wishlists;
create policy "Users can add to their own wishlist"
  on public.wishlists for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "Users can remove from their own wishlist" on public.wishlists;
create policy "Users can remove from their own wishlist"
  on public.wishlists for delete
  to authenticated
  using (auth.uid() = user_id);

-- ---------------------------------------------------------------------------
-- Friendships and blocks
-- ---------------------------------------------------------------------------

drop policy if exists "Users can read their own friendships" on public.friendships;
create policy "Users can read their own friendships"
  on public.friendships for select
  to authenticated
  using (auth.uid() in (user_id, friend_id));

drop policy if exists "Users can request or block friendships" on public.friendships;
create policy "Users can request or block friendships"
  on public.friendships for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and user_id <> friend_id
    and status in ('pending', 'blocked')
  );

drop policy if exists "Participants can update friendship status" on public.friendships;
create policy "Participants can update friendship status"
  on public.friendships for update
  to authenticated
  using (auth.uid() in (user_id, friend_id))
  with check (auth.uid() in (user_id, friend_id));

drop policy if exists "Participants can remove a friendship" on public.friendships;
create policy "Participants can remove a friendship"
  on public.friendships for delete
  to authenticated
  using (auth.uid() in (user_id, friend_id));

-- ---------------------------------------------------------------------------
-- Trades (read-only for participants; writes and swaps are server-side)
-- ---------------------------------------------------------------------------

drop policy if exists "Participants can read their trades" on public.trades;
create policy "Participants can read their trades"
  on public.trades for select
  to authenticated
  using (auth.uid() in (sender_id, receiver_id));

drop policy if exists "Participants can read trade items" on public.trade_items;
create policy "Participants can read trade items"
  on public.trade_items for select
  to authenticated
  using (
    exists (
      select 1
      from public.trades t
      where t.id = trade_items.trade_id
        and auth.uid() in (t.sender_id, t.receiver_id)
    )
  );

-- ---------------------------------------------------------------------------
-- Reports (users see their own submissions; moderators use service role)
-- ---------------------------------------------------------------------------

drop policy if exists "Users can read their own reports" on public.reports;
create policy "Users can read their own reports"
  on public.reports for select
  to authenticated
  using (auth.uid() = reporter_id);

drop policy if exists "Users can submit reports" on public.reports;
create policy "Users can submit reports"
  on public.reports for insert
  to authenticated
  with check (auth.uid() = reporter_id);

-- ---------------------------------------------------------------------------
-- Explicit privileges (revoke broad Supabase defaults, grant the minimum)
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;

revoke all on table
  public.profiles,
  public.artworks,
  public.user_cards,
  public.collections,
  public.collection_artworks,
  public.wishlists,
  public.friendships,
  public.trades,
  public.trade_items,
  public.reports
from anon, authenticated;

-- Public catalog reads.
grant select on table
  public.profiles,
  public.artworks,
  public.user_cards,
  public.collections,
  public.collection_artworks
to anon, authenticated;

-- Owner-controlled presentation fields only.
grant update (username, active_wallpaper_id) on table public.profiles to authenticated;
grant update (is_for_trade, gallery_slot) on table public.user_cards to authenticated;

-- Wishlists.
grant select, delete on table public.wishlists to authenticated;
grant insert (user_id, artwork_id) on table public.wishlists to authenticated;

-- Friendships (participants cannot rewrite either side of the pair).
grant select on table public.friendships to authenticated;
grant insert (user_id, friend_id, status) on table public.friendships to authenticated;
grant update (status) on table public.friendships to authenticated;
grant delete on table public.friendships to authenticated;

-- Trades are readable by participants; creation/acceptance is server-side.
grant select on table public.trades, public.trade_items to authenticated;

-- Reports.
grant select on table public.reports to authenticated;
grant insert (reporter_id, target_card_id, target_user_id, reason)
  on table public.reports to authenticated;

-- Service-role clients (used only in server services) retain full access.
grant all on table
  public.profiles,
  public.artworks,
  public.user_cards,
  public.collections,
  public.collection_artworks,
  public.wishlists,
  public.friendships,
  public.trades,
  public.trade_items,
  public.reports
to service_role;
