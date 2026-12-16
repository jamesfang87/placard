-- Economy and social RPCs used by server services (service_role only).
-- All game-state mutations remain off-limits to browser clients.

-- Local Discovery artworks are user-recorded, not museum CC0 records.
alter table public.artworks
  drop constraint if exists artworks_license_cc0;
alter table public.artworks
  add constraint artworks_license_code
  check (license_code in ('CC0', 'LOCAL'));

-- ---------------------------------------------------------------------------
-- Rate limiting: one row per capture attempt (sliding 24h window)
-- ---------------------------------------------------------------------------

create table if not exists public.capture_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  attempted_at timestamptz not null default now()
);

create index if not exists capture_attempts_user_time_idx
  on public.capture_attempts (user_id, attempted_at desc);

alter table public.capture_attempts enable row level security;

revoke all on table public.capture_attempts from anon, authenticated;
grant all on table public.capture_attempts to service_role;
grant usage, select on sequence public.capture_attempts_id_seq to service_role;

create or replace function public.consume_capture_attempt(
  p_user_id uuid,
  p_limit integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_used integer;
begin
  if p_user_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  if p_limit is null or p_limit < 1 then
    raise exception 'INVALID_LIMIT' using errcode = '22023';
  end if;

  -- Lock the profile row so concurrent requests cannot both slip under the cap.
  perform 1 from public.profiles where id = p_user_id for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  select count(*)
  into v_used
  from public.capture_attempts
  where user_id = p_user_id
    and attempted_at > now() - interval '24 hours';

  if v_used >= p_limit then
    return jsonb_build_object(
      'allowed', false,
      'used', v_used,
      'limit', p_limit
    );
  end if;

  insert into public.capture_attempts (user_id)
  values (p_user_id);

  return jsonb_build_object(
    'allowed', true,
    'used', v_used + 1,
    'limit', p_limit
  );
end;
$$;

revoke all on function public.consume_capture_attempt(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.consume_capture_attempt(uuid, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- Daily pack cooldown claim
-- ---------------------------------------------------------------------------

create or replace function public.claim_daily_pack(
  p_user_id uuid,
  p_cooldown_hours integer default 24
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_opened_at timestamptz;
  v_next_at timestamptz;
begin
  if p_user_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  if p_cooldown_hours is null or p_cooldown_hours < 0 then
    raise exception 'INVALID_COOLDOWN' using errcode = '22023';
  end if;

  select *
  into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if
    v_profile.last_pack_opened_at is not null
    and v_profile.last_pack_opened_at
      + make_interval(hours => p_cooldown_hours) > now()
  then
    return jsonb_build_object(
      'allowed', false,
      'last_pack_opened_at', v_profile.last_pack_opened_at,
      'next_available_at',
        v_profile.last_pack_opened_at
          + make_interval(hours => p_cooldown_hours)
    );
  end if;

  update public.profiles
  set last_pack_opened_at = now()
  where id = p_user_id
  returning last_pack_opened_at into v_opened_at;

  v_next_at := v_opened_at + make_interval(hours => p_cooldown_hours);

  return jsonb_build_object(
    'allowed', true,
    'last_pack_opened_at', v_opened_at,
    'next_available_at', v_next_at
  );
end;
$$;

revoke all on function public.claim_daily_pack(uuid, integer)
  from public, anon, authenticated;
grant execute on function public.claim_daily_pack(uuid, integer)
  to service_role;

-- ---------------------------------------------------------------------------
-- Atomic card mint: assigns next edition number and increments total_captures
-- ---------------------------------------------------------------------------

create or replace function public.mint_user_card(
  p_artwork_id uuid,
  p_owner_id uuid,
  p_original_capturer_id uuid,
  p_capture_type text,
  p_user_photo_url text,
  p_finish text,
  p_is_verified_visit boolean default false,
  p_increment_captures boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_artwork public.artworks%rowtype;
  v_card public.user_cards%rowtype;
  v_edition integer;
begin
  if p_capture_type not in ('field_capture', 'archive_draw') then
    raise exception 'INVALID_CAPTURE_TYPE' using errcode = '22023';
  end if;

  if p_finish not in ('standard', 'textured', 'gilded', 'holo') then
    raise exception 'INVALID_FINISH' using errcode = '22023';
  end if;

  if
    p_capture_type = 'field_capture'
    and coalesce(btrim(p_user_photo_url), '') = ''
  then
    raise exception 'PHOTO_REQUIRED' using errcode = '22023';
  end if;

  if p_owner_id is null or p_original_capturer_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  -- Locking the artwork serializes edition numbering for this artwork.
  select *
  into v_artwork
  from public.artworks
  where id = p_artwork_id
  for update;

  if not found then
    raise exception 'ARTWORK_NOT_FOUND' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.profiles where id = p_owner_id) then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_original_capturer_id
  ) then
    raise exception 'CAPTURER_NOT_FOUND' using errcode = 'P0002';
  end if;

  select coalesce(max(edition_number), 0) + 1
  into v_edition
  from public.user_cards
  where artwork_id = p_artwork_id
    and capture_type = p_capture_type;

  insert into public.user_cards (
    artwork_id,
    owner_id,
    original_capturer_id,
    capture_type,
    user_photo_url,
    finish,
    edition_number,
    is_verified_visit
  )
  values (
    p_artwork_id,
    p_owner_id,
    p_original_capturer_id,
    p_capture_type,
    case when p_capture_type = 'field_capture' then p_user_photo_url else null end,
    p_finish,
    v_edition,
    coalesce(p_is_verified_visit, false)
  )
  returning * into v_card;

  if coalesce(p_increment_captures, true) then
    update public.artworks
    set total_captures = total_captures + 1
    where id = p_artwork_id;
  end if;

  return to_jsonb(v_card);
end;
$$;

revoke all on function public.mint_user_card(
  uuid, uuid, uuid, text, text, text, boolean, boolean
) from public, anon, authenticated;
grant execute on function public.mint_user_card(
  uuid, uuid, uuid, text, text, text, boolean, boolean
) to service_role;

-- ---------------------------------------------------------------------------
-- Duplicate recycling -> Museum Tickets
-- Payouts mirror RECYCLE_TICKET_PAYOUTS in src/lib/constants.ts.
-- ---------------------------------------------------------------------------

create or replace function public.recycle_user_card(
  p_user_id uuid,
  p_card_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card public.user_cards%rowtype;
  v_other_copies integer;
  v_payout integer;
  v_tickets integer;
begin
  if p_user_id is null or p_card_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  select *
  into v_card
  from public.user_cards
  where id = p_card_id
  for update;

  if not found then
    raise exception 'CARD_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_card.owner_id <> p_user_id then
    raise exception 'CARD_NOT_OWNED' using errcode = '42501';
  end if;

  select count(*)
  into v_other_copies
  from public.user_cards
  where owner_id = p_user_id
    and artwork_id = v_card.artwork_id
    and id <> p_card_id;

  if v_other_copies < 1 then
    raise exception 'NOT_DUPLICATE' using errcode = 'P0001';
  end if;

  v_payout := case v_card.finish
    when 'standard' then 2
    when 'textured' then 3
    when 'gilded' then 6
    when 'holo' then 12
    else null
  end;

  if v_payout is null then
    raise exception 'INVALID_FINISH' using errcode = 'P0001';
  end if;

  delete from public.user_cards where id = p_card_id;

  update public.profiles
  set museum_tickets = museum_tickets + v_payout
  where id = p_user_id
  returning museum_tickets into v_tickets;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  return jsonb_build_object(
    'card_id', p_card_id,
    'payout', v_payout,
    'museum_tickets', v_tickets
  );
end;
$$;

revoke all on function public.recycle_user_card(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.recycle_user_card(uuid, uuid)
  to service_role;

-- ---------------------------------------------------------------------------
-- Create a pending 1-for-1 to 3-for-3 trade
-- ---------------------------------------------------------------------------

create or replace function public.create_trade(
  p_sender_id uuid,
  p_receiver_id uuid,
  p_offered_card_ids uuid[],
  p_requested_card_ids uuid[]
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trade_id uuid;
  v_count integer;
begin
  if
    p_sender_id is null
    or p_receiver_id is null
    or p_sender_id = p_receiver_id
  then
    raise exception 'INVALID_TRADE_PARTIES' using errcode = '22023';
  end if;

  v_count := coalesce(array_length(p_offered_card_ids, 1), 0);

  if
    v_count < 1
    or v_count > 3
    or coalesce(array_length(p_requested_card_ids, 1), 0) <> v_count
  then
    raise exception 'INVALID_TRADE_SIZE' using errcode = '22023';
  end if;

  if exists (
    select 1
    from unnest(p_offered_card_ids || p_requested_card_ids) as item(card_id)
    where item.card_id is null
  ) then
    raise exception 'INVALID_TRADE_ITEM' using errcode = '22023';
  end if;

  if (
    select count(distinct item.card_id)
    from unnest(p_offered_card_ids || p_requested_card_ids) as item(card_id)
  ) <> v_count * 2 then
    raise exception 'DUPLICATE_TRADE_ITEM' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles where id = p_receiver_id
  ) then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if exists (
    select 1
    from public.friendships f
    where f.status = 'blocked'
      and (
        (f.user_id = p_sender_id and f.friend_id = p_receiver_id)
        or (f.user_id = p_receiver_id and f.friend_id = p_sender_id)
      )
  ) then
    raise exception 'TRADE_BLOCKED' using errcode = '42501';
  end if;

  if (
    select count(*)
    from public.user_cards uc
    where uc.id = any(p_offered_card_ids)
      and uc.owner_id = p_sender_id
      and uc.is_for_trade
  ) <> v_count then
    raise exception 'OFFERED_CARD_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if (
    select count(*)
    from public.user_cards uc
    where uc.id = any(p_requested_card_ids)
      and uc.owner_id = p_receiver_id
      and uc.is_for_trade
  ) <> v_count then
    raise exception 'REQUESTED_CARD_UNAVAILABLE' using errcode = 'P0001';
  end if;

  insert into public.trades (sender_id, receiver_id)
  values (p_sender_id, p_receiver_id)
  returning id into v_trade_id;

  insert into public.trade_items (trade_id, user_card_id, from_user_id)
  select v_trade_id, item.card_id, p_sender_id
  from unnest(p_offered_card_ids) as item(card_id);

  insert into public.trade_items (trade_id, user_card_id, from_user_id)
  select v_trade_id, item.card_id, p_receiver_id
  from unnest(p_requested_card_ids) as item(card_id);

  return jsonb_build_object(
    'trade_id', v_trade_id,
    'status', 'pending',
    'cards_per_side', v_count
  );
end;
$$;

revoke all on function public.create_trade(uuid, uuid, uuid[], uuid[])
  from public, anon, authenticated;
grant execute on function public.create_trade(uuid, uuid, uuid[], uuid[])
  to service_role;

-- ---------------------------------------------------------------------------
-- Block a collector (also cancels pending trades between both users)
-- ---------------------------------------------------------------------------

create or replace function public.block_user(
  p_blocker_id uuid,
  p_blocked_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_friendship_id uuid;
begin
  if p_blocker_id is null or p_blocked_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  if p_blocker_id = p_blocked_id then
    raise exception 'CANNOT_BLOCK_SELF' using errcode = '22023';
  end if;

  if not exists (select 1 from public.profiles where id = p_blocked_id) then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  delete from public.friendships
  where (user_id = p_blocker_id and friend_id = p_blocked_id)
     or (user_id = p_blocked_id and friend_id = p_blocker_id);

  insert into public.friendships (user_id, friend_id, status)
  values (p_blocker_id, p_blocked_id, 'blocked')
  returning id into v_friendship_id;

  update public.trades
  set status = 'cancelled', updated_at = now()
  where status = 'pending'
    and (
      (sender_id = p_blocker_id and receiver_id = p_blocked_id)
      or (sender_id = p_blocked_id and receiver_id = p_blocker_id)
    );

  return jsonb_build_object(
    'friendship_id', v_friendship_id,
    'blocked_user_id', p_blocked_id
  );
end;
$$;

revoke all on function public.block_user(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.block_user(uuid, uuid)
  to service_role;

-- ---------------------------------------------------------------------------
-- Send (or accept) a friend request by username or friend code
-- ---------------------------------------------------------------------------

create or replace function public.send_friend_request(
  p_user_id uuid,
  p_query text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_query text;
  v_target public.profiles%rowtype;
  v_existing public.friendships%rowtype;
  v_friendship_id uuid;
  v_status text;
begin
  if p_user_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  v_query := btrim(coalesce(p_query, ''));

  if char_length(v_query) < 3 then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  select *
  into v_target
  from public.profiles
  where lower(username) = lower(v_query)
     or upper(friend_code) = upper(v_query)
  limit 1;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_target.id = p_user_id then
    raise exception 'CANNOT_FRIEND_SELF' using errcode = '22023';
  end if;

  select *
  into v_existing
  from public.friendships
  where (user_id = p_user_id and friend_id = v_target.id)
     or (user_id = v_target.id and friend_id = p_user_id)
  for update;

  if found then
    if v_existing.status = 'blocked' then
      raise exception 'FRIEND_REQUEST_BLOCKED' using errcode = '42501';
    end if;

    if v_existing.status = 'accepted' then
      return jsonb_build_object(
        'friendship_id', v_existing.id,
        'status', 'accepted',
        'friend', jsonb_build_object(
          'id', v_target.id,
          'username', v_target.username,
          'friend_code', v_target.friend_code
        )
      );
    end if;

    if v_existing.user_id = p_user_id then
      return jsonb_build_object(
        'friendship_id', v_existing.id,
        'status', 'pending',
        'friend', jsonb_build_object(
          'id', v_target.id,
          'username', v_target.username,
          'friend_code', v_target.friend_code
        )
      );
    end if;

    -- The other user already asked us; accept it.
    update public.friendships
    set status = 'accepted'
    where id = v_existing.id
    returning id, status into v_friendship_id, v_status;

    return jsonb_build_object(
      'friendship_id', v_friendship_id,
      'status', v_status,
      'friend', jsonb_build_object(
        'id', v_target.id,
        'username', v_target.username,
        'friend_code', v_target.friend_code
      )
    );
  end if;

  insert into public.friendships (user_id, friend_id, status)
  values (p_user_id, v_target.id, 'pending')
  returning id, status into v_friendship_id, v_status;

  return jsonb_build_object(
    'friendship_id', v_friendship_id,
    'status', v_status,
    'friend', jsonb_build_object(
      'id', v_target.id,
      'username', v_target.username,
      'friend_code', v_target.friend_code
    )
  );
end;
$$;

revoke all on function public.send_friend_request(uuid, text)
  from public, anon, authenticated;
grant execute on function public.send_friend_request(uuid, text)
  to service_role;
