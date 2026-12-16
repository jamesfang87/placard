-- First-run onboarding: anonymous auth users choose a public handle once.

alter table public.profiles
  add column if not exists onboarded_at timestamptz;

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
      or new.onboarded_at is distinct from old.onboarded_at
      or new.created_at is distinct from old.created_at
    then
      raise exception 'PROFILE_ECONOMY_FIELDS_ARE_SERVER_MANAGED'
        using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

create or replace function public.set_username(p_username text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_username text := lower(btrim(coalesce(p_username, '')));
  v_profile public.profiles%rowtype;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '42501';
  end if;

  if v_username !~ '^[a-z0-9_.]{3,24}$' then
    raise exception 'INVALID_USERNAME' using errcode = '22023';
  end if;

  if exists (
    select 1
    from public.profiles
    where lower(username) = v_username
      and id <> v_user_id
  ) then
    raise exception 'USERNAME_TAKEN' using errcode = '23505';
  end if;

  update public.profiles
  set
    username = v_username,
    onboarded_at = coalesce(onboarded_at, now())
  where id = v_user_id
  returning * into v_profile;

  if not found then
    raise exception 'PROFILE_NOT_FOUND' using errcode = 'P0002';
  end if;

  return to_jsonb(v_profile);
end;
$$;

revoke all on function public.set_username(text) from public, anon;
grant execute on function public.set_username(text) to authenticated, service_role;
