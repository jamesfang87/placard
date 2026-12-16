-- Fuzzy artwork matching and the atomic trade RPC.

-- ---------------------------------------------------------------------------
-- match_artworks: pg_trgm search over title + artist/culture.
-- Used by the server capture service (Phase 3) after Vision identification.
-- ---------------------------------------------------------------------------

create or replace function public.match_artworks(
  p_title text,
  p_artist text default null,
  p_limit integer default 5
)
returns table (
  artwork_id uuid,
  title text,
  artist text,
  culture text,
  title_score real,
  artist_score real,
  combined_score real
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  with input as (
    select
      lower(btrim(coalesce(p_title, ''))) as query_title,
      lower(btrim(coalesce(p_artist, ''))) as query_artist
  )
  select
    a.id as artwork_id,
    a.title as title,
    a.artist as artist,
    a.culture as culture,
    similarity(i.query_title, lower(a.title))::real as title_score,
    case
      when i.query_artist = '' then 0::real
      else greatest(
        similarity(i.query_artist, lower(coalesce(a.artist, ''))),
        similarity(i.query_artist, lower(coalesce(a.culture, '')))
      )::real
    end as artist_score,
    (
      0.65 * similarity(i.query_title, lower(a.title))
      + 0.35 * case
        when i.query_artist = '' then 0
        else greatest(
          similarity(i.query_artist, lower(coalesce(a.artist, ''))),
          similarity(i.query_artist, lower(coalesce(a.culture, '')))
        )
      end
    )::real as combined_score
  from public.artworks a
  cross join input i
  where
    (
      i.query_title <> ''
      and similarity(i.query_title, lower(a.title)) > 0.15
    )
    or (
      i.query_artist <> ''
      and (
        similarity(i.query_artist, lower(coalesce(a.artist, ''))) > 0.2
        or similarity(i.query_artist, lower(coalesce(a.culture, ''))) > 0.2
      )
    )
  order by combined_score desc, a.total_captures desc, a.title asc
  limit least(greatest(coalesce(p_limit, 5), 1), 20);
$$;

revoke all on function public.match_artworks(text, text, integer)
  from public, anon, authenticated;
grant execute on function public.match_artworks(text, text, integer)
  to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- execute_trade: atomic acceptance.
--
-- Only callable by service_role. The API route authenticates the caller with
-- the user-scoped server client, then invokes this RPC with p_actor_id set to
-- that verified user id. The function checks the actor is the receiver.
--
-- Why this shape:
--   * SELECT ... FOR UPDATE on the trade and every referenced card serializes
--     concurrent accepts of the same trade or the same card.
--   * Ownership is re-checked after locking, so a card already moved by
--     another trade rejects the whole acceptance.
--   * original_capturer_id is never touched: provenance follows the card.
-- ---------------------------------------------------------------------------

create or replace function public.execute_trade(
  p_trade_id uuid,
  p_actor_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_trade public.trades%rowtype;
  v_sender_count integer;
  v_receiver_count integer;
  v_item_count integer;
begin
  if p_actor_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  select *
  into v_trade
  from public.trades
  where id = p_trade_id
  for update;

  if not found then
    raise exception 'TRADE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_trade.status <> 'pending' then
    raise exception 'TRADE_NOT_PENDING' using errcode = 'P0001';
  end if;

  if v_trade.receiver_id <> p_actor_id then
    raise exception 'NOT_TRADE_RECEIVER' using errcode = '42501';
  end if;

  select
    count(*) filter (where ti.from_user_id = v_trade.sender_id),
    count(*) filter (where ti.from_user_id = v_trade.receiver_id),
    count(*)
  into v_sender_count, v_receiver_count, v_item_count
  from public.trade_items ti
  where ti.trade_id = p_trade_id;

  if v_item_count <> v_sender_count + v_receiver_count then
    raise exception 'INVALID_TRADE_ITEM' using errcode = 'P0001';
  end if;

  if
    v_sender_count < 1
    or v_receiver_count < 1
    or v_sender_count <> v_receiver_count
    or v_sender_count > 3
  then
    raise exception 'INVALID_TRADE_SIZE' using errcode = 'P0001';
  end if;

  -- Lock every referenced card in a deterministic order to reduce deadlocks.
  perform uc.id
  from public.user_cards uc
  join public.trade_items ti on ti.user_card_id = uc.id
  where ti.trade_id = p_trade_id
  order by uc.id
  for update of uc;

  if (
    select count(*)
    from public.user_cards uc
    join public.trade_items ti on ti.user_card_id = uc.id
    where ti.trade_id = p_trade_id
  ) <> v_item_count then
    raise exception 'CARD_MISSING' using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from public.user_cards uc
    join public.trade_items ti on ti.user_card_id = uc.id
    where ti.trade_id = p_trade_id
      and uc.owner_id <> ti.from_user_id
  ) then
    raise exception 'CARD_OWNERSHIP_CHANGED' using errcode = 'P0001';
  end if;

  update public.user_cards uc
  set
    owner_id = case
      when ti.from_user_id = v_trade.sender_id then v_trade.receiver_id
      else v_trade.sender_id
    end,
    is_for_trade = false,
    gallery_slot = null
  from public.trade_items ti
  where ti.trade_id = p_trade_id
    and ti.user_card_id = uc.id;

  update public.trades
  set status = 'accepted', updated_at = now()
  where id = p_trade_id;

  return jsonb_build_object(
    'trade_id', p_trade_id,
    'status', 'accepted',
    'cards_swapped', v_item_count
  );
end;
$$;

comment on function public.execute_trade(uuid, uuid) is
  'Atomically accepts a 1-for-1 to 3-for-3 trade. Service role only; p_actor_id must be the authenticated receiver.';

revoke all on function public.execute_trade(uuid, uuid)
  from public, anon, authenticated;
grant execute on function public.execute_trade(uuid, uuid)
  to service_role;
