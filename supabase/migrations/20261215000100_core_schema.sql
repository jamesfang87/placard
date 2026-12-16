-- Placard core schema.
-- Artwork records are global and cross-cultural: artist may be null for works
-- attributed to a culture, and movement is optional alongside culture/period.

create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------------
-- Profiles (minimal data: anonymous auth user + chosen handle)
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null,
  friend_code text not null,
  museum_tickets integer not null default 0,
  last_pack_opened_at timestamptz,
  active_wallpaper_id text,
  unlocked_cosmetics text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_username_format
    check (username ~ '^[a-z0-9_.]{3,24}$'),
  constraint profiles_friend_code_format
    check (friend_code ~ '^[A-Z0-9]{4}-[A-Z0-9]{4}$'),
  constraint profiles_museum_tickets_nonnegative
    check (museum_tickets >= 0)
);

create unique index if not exists profiles_username_lower_key
  on public.profiles (lower(username));
create unique index if not exists profiles_friend_code_key
  on public.profiles (friend_code);

-- ---------------------------------------------------------------------------
-- Artworks (CC0 public-domain catalog only)
-- ---------------------------------------------------------------------------

create table if not exists public.artworks (
  id uuid primary key default gen_random_uuid(),
  external_source_id text not null unique,
  title text not null,
  artist text,
  culture text,
  period text,
  region text,
  object_type text,
  year_created integer,
  date_label text not null,
  medium text not null,
  movement text,
  museum_name text not null,
  museum_lat double precision,
  museum_lng double precision,
  official_image_url text not null,
  fun_fact text not null,
  total_captures integer not null default 0,
  license_code text not null default 'CC0',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_text text generated always as (
    lower(
      coalesce(title, '') || ' ' ||
      coalesce(artist, '') || ' ' ||
      coalesce(culture, '')
    )
  ) stored,
  constraint artworks_total_captures_nonnegative
    check (total_captures >= 0),
  constraint artworks_license_cc0
    check (license_code = 'CC0'),
  constraint artworks_fun_fact_not_blank
    check (char_length(btrim(fun_fact)) > 0),
  constraint artworks_museum_coordinates
    check (
      (museum_lat is null and museum_lng is null)
      or (
        museum_lat between -90 and 90
        and museum_lng between -180 and 180
      )
    ),
  constraint artworks_year_range
    check (year_created is null or year_created between -5000 and 2100)
);

create index if not exists artworks_search_text_trgm_idx
  on public.artworks using gin (search_text extensions.gin_trgm_ops);
create index if not exists artworks_museum_name_idx
  on public.artworks (museum_name);

-- ---------------------------------------------------------------------------
-- User cards (owned copies; finish/edition/provenance are server-minted)
-- ---------------------------------------------------------------------------

create table if not exists public.user_cards (
  id uuid primary key default gen_random_uuid(),
  artwork_id uuid not null references public.artworks (id) on delete restrict,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  original_capturer_id uuid not null references public.profiles (id) on delete restrict,
  capture_type text not null
    check (capture_type in ('field_capture', 'archive_draw')),
  user_photo_url text,
  finish text not null
    check (finish in ('standard', 'textured', 'gilded', 'holo')),
  edition_number integer not null check (edition_number > 0),
  is_verified_visit boolean not null default false,
  captured_at timestamptz not null default now(),
  is_for_trade boolean not null default false,
  gallery_slot smallint check (gallery_slot between 0 and 5),
  constraint user_cards_field_capture_requires_photo
    check (capture_type <> 'field_capture' or user_photo_url is not null)
);

create unique index if not exists user_cards_owner_gallery_slot_key
  on public.user_cards (owner_id, gallery_slot)
  where gallery_slot is not null;
create unique index if not exists user_cards_artwork_edition_key
  on public.user_cards (artwork_id, capture_type, edition_number);
create index if not exists user_cards_artwork_id_idx
  on public.user_cards (artwork_id);
create index if not exists user_cards_owner_id_idx
  on public.user_cards (owner_id);
create index if not exists user_cards_original_capturer_id_idx
  on public.user_cards (original_capturer_id);
create index if not exists user_cards_for_trade_idx
  on public.user_cards (owner_id, artwork_id)
  where is_for_trade;

-- ---------------------------------------------------------------------------
-- Collections
-- ---------------------------------------------------------------------------

create table if not exists public.collections (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text not null
    check (category in ('museum', 'movement', 'culture', 'theme')),
  description text not null default '',
  reward_cosmetic_id text,
  created_at timestamptz not null default now(),
  unique (name, category)
);

create table if not exists public.collection_artworks (
  collection_id uuid not null references public.collections (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  primary key (collection_id, artwork_id)
);

create index if not exists collection_artworks_artwork_id_idx
  on public.collection_artworks (artwork_id);

-- ---------------------------------------------------------------------------
-- Wishlists
-- ---------------------------------------------------------------------------

create table if not exists public.wishlists (
  user_id uuid not null references public.profiles (id) on delete cascade,
  artwork_id uuid not null references public.artworks (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, artwork_id)
);

create index if not exists wishlists_artwork_id_idx
  on public.wishlists (artwork_id);

-- ---------------------------------------------------------------------------
-- Friendships and blocking
-- ---------------------------------------------------------------------------

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  friend_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint friendships_no_self check (user_id <> friend_id)
);

create unique index if not exists friendships_pair_unique
  on public.friendships (
    least(user_id, friend_id),
    greatest(user_id, friend_id)
  );
create index if not exists friendships_friend_id_idx
  on public.friendships (friend_id);

-- ---------------------------------------------------------------------------
-- Trades
-- ---------------------------------------------------------------------------

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trades_no_self check (sender_id <> receiver_id)
);

create index if not exists trades_sender_status_idx
  on public.trades (sender_id, status);
create index if not exists trades_receiver_status_idx
  on public.trades (receiver_id, status);

create table if not exists public.trade_items (
  trade_id uuid not null references public.trades (id) on delete cascade,
  user_card_id uuid not null references public.user_cards (id) on delete cascade,
  from_user_id uuid not null references public.profiles (id) on delete cascade,
  primary key (trade_id, user_card_id)
);

create index if not exists trade_items_user_card_id_idx
  on public.trade_items (user_card_id);
create index if not exists trade_items_trade_from_idx
  on public.trade_items (trade_id, from_user_id);

-- ---------------------------------------------------------------------------
-- Reports / moderation
-- ---------------------------------------------------------------------------

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_card_id uuid references public.user_cards (id) on delete cascade,
  target_user_id uuid references public.profiles (id) on delete cascade,
  reason text not null
    check (char_length(btrim(reason)) between 1 and 1000),
  created_at timestamptz not null default now(),
  constraint reports_has_target
    check (target_card_id is not null or target_user_id is not null)
);

create index if not exists reports_target_card_id_idx
  on public.reports (target_card_id);
create index if not exists reports_target_user_id_idx
  on public.reports (target_user_id);
create index if not exists reports_reporter_id_idx
  on public.reports (reporter_id);
