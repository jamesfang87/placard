-- Focused pack shop: purchase a collection pack with Museum Tickets and mint
-- all three archive cards atomically in a single transaction.

create or replace function public.purchase_focus_pack(
  p_user_id uuid,
  p_collection_id uuid,
  p_artwork_ids uuid[],
  p_finishes text[],
  p_cost integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_profile public.profiles%rowtype;
  v_card public.user_cards%rowtype;
  v_cards jsonb := '[]'::jsonb;
  v_artwork_id uuid;
  v_finish text;
  v_index integer;
  v_distinct integer;
  v_matched integer;
  v_edition integer;
begin
  if p_user_id is null or p_collection_id is null then
    raise exception 'ACTOR_REQUIRED' using errcode = '22023';
  end if;

  if p_cost is null or p_cost < 1 then
    raise exception 'INVALID_COST' using errcode = '22023';
  end if;

  if
    p_artwork_ids is null
    or p_finishes is null
    or coalesce(array_length(p_artwork_ids, 1), 0) <> 3
    or coalesce(array_length(p_finishes, 1), 0) <> 3
  then
    raise exception 'INVALID_PACK_SIZE' using errcode = '22023';
  end if;

  select count(distinct work_id)
  into v_distinct
  from unnest(p_artwork_ids) as work_id;

  if v_distinct <> 3 then
    raise exception 'DUPLICATE_ARTWORK' using errcode = '22023';
  end if;

  -- Lock the buyer's profile so ticket spending cannot race.
  select *
  into v_profile
  from public.profiles
  where id = p_user_id
  for update;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_profile.museum_tickets < p_cost then
    raise exception 'INSUFFICIENT_TICKETS' using errcode = 'P0001';
  end if;

  if not exists (
    select 1 from public.collections where id = p_collection_id
  ) then
    raise exception 'COLLECTION_NOT_FOUND' using errcode = 'P0002';
  end if;

  select count(*)
  into v_matched
  from public.collection_artworks ca
  join public.artworks a on a.id = ca.artwork_id
  where ca.collection_id = p_collection_id
    and ca.artwork_id = any(p_artwork_ids)
    and a.license_code = 'CC0';

  if v_matched <> 3 then
    raise exception 'INVALID_PACK_WORK' using errcode = '22023';
  end if;

  -- Lock involved artworks in deterministic order to serialize edition numbers.
  perform 1
  from public.artworks
  where id = any(p_artwork_ids)
  order by id
  for update;

  update public.profiles
  set museum_tickets = museum_tickets - p_cost
  where id = p_user_id;

  for v_index in 1..3 loop
    v_artwork_id := p_artwork_ids[v_index];
    v_finish := p_finishes[v_index];

    if v_finish not in ('standard', 'textured', 'gilded', 'holo') then
      raise exception 'INVALID_FINISH' using errcode = '22023';
    end if;

    select coalesce(max(edition_number), 0) + 1
    into v_edition
    from public.user_cards
    where artwork_id = v_artwork_id
      and capture_type = 'archive_draw';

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
      v_artwork_id,
      p_user_id,
      p_user_id,
      'archive_draw',
      null,
      v_finish,
      v_edition,
      false
    )
    returning * into v_card;

    v_cards := v_cards || jsonb_build_array(to_jsonb(v_card));
  end loop;

  return jsonb_build_object(
    'museum_tickets', v_profile.museum_tickets - p_cost,
    'cards', v_cards
  );
end;
$$;

revoke all on function public.purchase_focus_pack(uuid, uuid, uuid[], text[], integer)
  from public, anon, authenticated;
grant execute on function public.purchase_focus_pack(uuid, uuid, uuid[], text[], integer)
  to service_role;

comment on function public.purchase_focus_pack(uuid, uuid, uuid[], text[], integer) is
  'Atomically spends tickets and mints three archive cards from one collection. Service role only.';
