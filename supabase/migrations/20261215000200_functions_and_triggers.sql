-- Triggers and helper functions for profile creation and column protection.

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists artworks_set_updated_at on public.artworks;
create trigger artworks_set_updated_at
  before update on public.artworks
  for each row execute function public.set_updated_at();

drop trigger if exists friendships_set_updated_at on public.friendships;
create trigger friendships_set_updated_at
  before update on public.friendships
  for each row execute function public.set_updated_at();

drop trigger if exists trades_set_updated_at on public.trades;
create trigger trades_set_updated_at
  before update on public.trades
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Friend codes
-- ---------------------------------------------------------------------------

create or replace function public.generate_friend_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  candidate text;
begin
  loop
    candidate :=
      upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 4)) ||
      '-' ||
      upper(substr(md5(random()::text || clock_timestamp()::text), 1, 4));

    exit when not exists (
      select 1 from public.profiles where friend_code = candidate
    );
  end loop;

  return candidate;
end;
$$;

-- ---------------------------------------------------------------------------
-- Profile bootstrap for every auth.users row (including anonymous auth)
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
  candidate text;
  suffix integer := 0;
begin
  base_username := lower(
    regexp_replace(
      coalesce(new.raw_user_meta_data ->> 'username', ''),
      '[^a-zA-Z0-9_.]',
      '',
      'g'
    )
  );

  if char_length(base_username) < 3 then
    base_username :=
      'collector_' || substr(replace(new.id::text, '-', ''), 1, 8);
  end if;

  base_username := left(base_username, 20);
  candidate := base_username;

  while exists (
    select 1 from public.profiles where lower(username) = candidate
  ) loop
    suffix := suffix + 1;
    candidate :=
      left(base_username, greatest(1, 20 - char_length('_' || suffix::text))) ||
      '_' ||
      suffix::text;
  end loop;

  insert into public.profiles (id, username, friend_code)
  values (new.id, candidate, public.generate_friend_code());

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Defence in depth: runtime guards for fields that clients must never mutate.
-- Column privileges in the RLS migration already block these; these triggers
-- keep the invariant even if a grant is accidentally widened later.
-- ---------------------------------------------------------------------------

create or replace function public.guard_profile_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if
      new.id is distinct from old.id
      or new.friend_code is distinct from old.friend_code
      or new.museum_tickets is distinct from old.museum_tickets
      or new.last_pack_opened_at is distinct from old.last_pack_opened_at
      or new.unlocked_cosmetics is distinct from old.unlocked_cosmetics
      or new.created_at is distinct from old.created_at
    then
      raise exception 'PROFILE_ECONOMY_FIELDS_ARE_SERVER_MANAGED'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_economy_columns on public.profiles;
create trigger profiles_guard_economy_columns
  before update on public.profiles
  for each row execute function public.guard_profile_columns();

create or replace function public.guard_user_card_columns()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if
      new.id is distinct from old.id
      or new.artwork_id is distinct from old.artwork_id
      or new.owner_id is distinct from old.owner_id
      or new.original_capturer_id is distinct from old.original_capturer_id
      or new.capture_type is distinct from old.capture_type
      or new.user_photo_url is distinct from old.user_photo_url
      or new.finish is distinct from old.finish
      or new.edition_number is distinct from old.edition_number
      or new.is_verified_visit is distinct from old.is_verified_visit
      or new.captured_at is distinct from old.captured_at
    then
      raise exception 'USER_CARD_GAME_FIELDS_ARE_SERVER_MANAGED'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists user_cards_guard_game_columns on public.user_cards;
create trigger user_cards_guard_game_columns
  before update on public.user_cards
  for each row execute function public.guard_user_card_columns();

-- Trigger/helper functions are not client-callable.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.generate_friend_code() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.guard_profile_columns() from public, anon, authenticated;
revoke all on function public.guard_user_card_columns() from public, anon, authenticated;
