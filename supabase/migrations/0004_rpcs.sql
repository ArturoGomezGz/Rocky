-- Rocky Walks · 0004 · RPCs de negocio
-- Errores: se lanzan como `raise exception 'CODIGO'` (el cliente lee error.message).
-- Solo cuidadores ACTIVOS pasean (el dueño no pasea a su perro), como en 0001.
-- Crear invitaciones: el dueño puede insertar directo en public.invitations (RLS lo permite)
-- o usar create_invitation(p_dog).

-- start_walk: igual que 0001 + NOT_AUTHENTICATED, PHOTO_REQUIRED, WALK_IN_PROGRESS limpio
create or replace function public.start_walk(p_dog uuid, p_photo_path text)
returns public.walks
language plpgsql security definer set search_path = public as $$
declare
  v_dog  dogs;
  v_last timestamptz;
  v_used int;
  v_walk walks;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_photo_path is null or btrim(p_photo_path) = '' then raise exception 'PHOTO_REQUIRED'; end if;

  select * into v_dog from dogs where id = p_dog and active;
  if not found then raise exception 'DOG_NOT_FOUND'; end if;

  if not exists (select 1 from dog_caretakers
                 where dog_id = p_dog and user_id = auth.uid() and status = 'active') then
    raise exception 'NOT_A_CARETAKER';
  end if;

  if exists (select 1 from walks where dog_id = p_dog and status = 'in_progress') then
    raise exception 'WALK_IN_PROGRESS';
  end if;

  select max(ended_at) into v_last from walks where dog_id = p_dog and status = 'completed';
  if v_last is not null and now() < v_last + make_interval(mins => v_dog.cooldown_minutes) then
    raise exception 'COOLDOWN_ACTIVE until %', v_last + make_interval(mins => v_dog.cooldown_minutes);
  end if;

  select coalesce(sum(billable_minutes), 0) into v_used
  from walks
  where dog_id = p_dog and status = 'completed'
    and (started_at at time zone 'America/Mexico_City')::date
      = (now() at time zone 'America/Mexico_City')::date;
  if v_used >= v_dog.max_minutes_per_day then
    raise exception 'DAILY_LIMIT_REACHED';
  end if;

  begin
    insert into walks (dog_id, walker_id, start_photo_path, rate_snapshot)
    values (p_dog, auth.uid(), p_photo_path, v_dog.rate_cents_per_minute)
    returning * into v_walk;
  exception when unique_violation then
    raise exception 'WALK_IN_PROGRESS';
  end;

  return v_walk;
end $$;

create or replace function public.end_walk(p_walk uuid, p_photo_path text, p_distance_m int)
returns public.walks
language plpgsql security definer set search_path = public as $$
declare
  v_walk     walks;
  v_dog      dogs;
  v_minutes  int;
  v_used     int;
  v_billable int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if p_photo_path is null or btrim(p_photo_path) = '' then raise exception 'PHOTO_REQUIRED'; end if;

  select * into v_walk from walks
  where id = p_walk and walker_id = auth.uid() and status = 'in_progress'
  for update;
  if not found then raise exception 'WALK_NOT_FOUND'; end if;

  select * into v_dog from dogs where id = v_walk.dog_id;

  v_minutes := floor(extract(epoch from now() - v_walk.started_at) / 60);

  select coalesce(sum(billable_minutes), 0) into v_used
  from walks
  where dog_id = v_walk.dog_id and status = 'completed'
    and (started_at at time zone 'America/Mexico_City')::date
      = (v_walk.started_at at time zone 'America/Mexico_City')::date;

  if v_minutes < v_dog.min_minutes then
    v_billable := 0;
  else
    v_billable := greatest(0, least(v_minutes,
                                    v_dog.max_minutes_per_walk,
                                    v_dog.max_minutes_per_day - v_used));
  end if;

  update walks set
    status           = 'completed',
    ended_at         = now(),
    end_photo_path   = p_photo_path,
    duration_seconds = extract(epoch from now() - started_at)::int,
    distance_m       = greatest(0, coalesce(p_distance_m, 0)),
    billable_minutes = v_billable,
    amount_cents     = v_billable * rate_snapshot,
    payment          = case when v_billable > 0 then 'pending'::payment_status
                            else 'not_billable'::payment_status end
  where id = p_walk
  returning * into v_walk;

  return v_walk;
end $$;

-- cancel_walk: el paseador cancela su paseo en curso
create or replace function public.cancel_walk(p_walk uuid)
returns public.walks
language plpgsql security definer set search_path = public as $$
declare v_walk walks;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  update walks set
    status = 'cancelled', ended_at = now(),
    duration_seconds = extract(epoch from now() - started_at)::int,
    billable_minutes = 0, amount_cents = 0,
    payment = 'not_billable'
  where id = p_walk and walker_id = auth.uid() and status = 'in_progress'
  returning * into v_walk;
  if not found then raise exception 'WALK_NOT_FOUND'; end if;
  return v_walk;
end $$;

-- create_invitation: solo dueño
create or replace function public.create_invitation(p_dog uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare v_token uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not private.is_dog_owner(p_dog) then raise exception 'NOT_OWNER'; end if;
  insert into invitations (dog_id) values (p_dog) returning token into v_token;
  return v_token;
end $$;

-- accept_invitation: un solo uso, no expirada, no el dueño
create or replace function public.accept_invitation(p_token uuid)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_inv invitations;
  v_owner uuid;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;

  select * into v_inv from invitations where token = p_token for update;
  if not found then raise exception 'INVITATION_NOT_FOUND'; end if;
  if v_inv.used_at is not null then raise exception 'INVITATION_USED'; end if;
  if v_inv.expires_at <= now() then raise exception 'INVITATION_EXPIRED'; end if;

  select owner_id into v_owner from dogs where id = v_inv.dog_id;
  if v_owner = auth.uid() then raise exception 'OWNER_CANNOT_ACCEPT'; end if;

  insert into dog_caretakers (dog_id, user_id, status)
  values (v_inv.dog_id, auth.uid(), 'active')
  on conflict (dog_id, user_id) do update set status = 'active';

  update invitations set used_by = auth.uid(), used_at = now() where token = p_token;
  return v_inv.dog_id;
end $$;

-- get_dog_status: solo miembros
create or replace function public.get_dog_status(p_dog uuid)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_dog   dogs;
  v_last  walks;
  v_act   walks;
  v_used  int;
  v_remaining int;
  v_next  timestamptz;
  v_cooldown_over boolean;
  v_last_name text;
  v_act_name  text;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not private.is_dog_member(p_dog) then raise exception 'NOT_A_MEMBER'; end if;

  select * into v_dog from dogs where id = p_dog;
  if not found then raise exception 'DOG_NOT_FOUND'; end if;

  select * into v_last from walks
   where dog_id = p_dog and status = 'completed'
   order by ended_at desc limit 1;
  select * into v_act from walks where dog_id = p_dog and status = 'in_progress';

  select coalesce(sum(billable_minutes), 0) into v_used
  from walks
  where dog_id = p_dog and status = 'completed'
    and (started_at at time zone 'America/Mexico_City')::date
      = (now() at time zone 'America/Mexico_City')::date;
  v_remaining := greatest(0, v_dog.max_minutes_per_day - v_used);

  if v_last.id is not null then
    v_next := v_last.ended_at + make_interval(mins => v_dog.cooldown_minutes);
  end if;
  v_cooldown_over := v_next is null or v_next <= now();

  select full_name into v_last_name from profiles where id = v_last.walker_id;
  select full_name into v_act_name  from profiles where id = v_act.walker_id;

  return jsonb_build_object(
    'dog_id', p_dog,
    'dog_active', v_dog.active,
    'last_walk', case when v_last.id is null then null else jsonb_build_object(
        'id', v_last.id, 'ended_at', v_last.ended_at, 'walker_id', v_last.walker_id,
        'walker_name', v_last_name, 'amount_cents', v_last.amount_cents,
        'billable_minutes', v_last.billable_minutes) end,
    'active_walk', case when v_act.id is null then null else jsonb_build_object(
        'id', v_act.id, 'started_at', v_act.started_at, 'walker_id', v_act.walker_id,
        'walker_name', v_act_name, 'is_mine', v_act.walker_id = auth.uid()) end,
    'next_allowed_at', v_next,
    'cooldown_active', not v_cooldown_over,
    'used_minutes_today', v_used,
    'remaining_minutes_today', v_remaining,
    'can_walk', v_dog.active and v_act.id is null and v_cooldown_over and v_remaining > 0
  );
end $$;

-- get_dog_members: nombres sin CLABE/teléfono (el dueño ve todos los estados)
create or replace function public.get_dog_members(p_dog uuid)
returns table (user_id uuid, full_name text, role text, status caretaker_status)
language plpgsql stable security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  if not private.is_dog_member(p_dog) then raise exception 'NOT_A_MEMBER'; end if;
  return query
    select p.id, p.full_name, 'owner'::text, 'active'::caretaker_status
      from dogs d join profiles p on p.id = d.owner_id where d.id = p_dog
    union all
    select p.id, p.full_name, 'caretaker'::text, c.status
      from dog_caretakers c join profiles p on p.id = c.user_id
     where c.dog_id = p_dog
       and (c.status = 'active' or private.is_dog_owner(p_dog));
end $$;

-- Permisos: nada para anon/public, ejecutar solo authenticated
do $$
declare f text;
begin
  foreach f in array array[
    'start_walk(uuid,text)', 'end_walk(uuid,text,int)', 'cancel_walk(uuid)',
    'mark_walk_paid(uuid)', 'create_invitation(uuid)', 'accept_invitation(uuid)',
    'get_dog_status(uuid)', 'get_dog_members(uuid)'
  ] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
