-- Rocky Walks · 0008 · Web Push: lógica de avisos (triggers + pg_cron + pg_net)
-- Los avisos se arman aquí y se envían a POST {app_base_url}/api/push/dispatch
-- (autenticado con el secreto del Vault, cabecera x-push-secret). pg_net es asíncrono:
-- si el endpoint falla o no existe, start_walk/end_walk no se afectan.

-- Utilidades de formato ---------------------------------------------------
create or replace function private.fmt_money(p_cents int)
returns text language sql immutable set search_path = '' as $$
  select '$' || to_char(coalesce(p_cents, 0) / 100.0, 'FM999,999,990.00') || ' MXN';
$$;

create or replace function private.fmt_distance(p_m int)
returns text language sql immutable set search_path = '' as $$
  select case when coalesce(p_m, 0) >= 1000
              then to_char(p_m / 1000.0, 'FM990.00') || ' km'
              else coalesce(p_m, 0)::text || ' m' end;
$$;

create or replace function private.fmt_elapsed(p_interval interval)
returns text language sql immutable set search_path = '' as $$
  select case
    when m < 60 then m || ' min'
    when m < 1440 then (m / 60) || ' h' || case when m % 60 > 0 then ' ' || (m % 60) || ' min' else '' end
    else (m / 1440) || case when m / 1440 = 1 then ' día' else ' días' end
  end
  from (select greatest(0, floor(extract(epoch from p_interval) / 60))::int as m) t;
$$;

-- Envío ------------------------------------------------------------------
create or replace function private.send_push(
  p_users uuid[], p_title text, p_body text, p_url text, p_tag text,
  p_renotify boolean default false)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_subs   jsonb;
  v_base   text;
  v_secret text;
begin
  if p_users is null or cardinality(p_users) = 0 then return; end if;
  select jsonb_agg(jsonb_build_object('endpoint', endpoint, 'p256dh', p256dh, 'auth', auth))
    into v_subs from push_subscriptions where user_id = any (p_users);
  if v_subs is null then return; end if;

  select value into v_base from private.app_config where key = 'app_base_url';
  v_secret := private.push_secret();
  if v_base is null or v_secret is null then
    raise warning 'push: falta app_base_url o secreto';
    return;
  end if;

  perform net.http_post(
    url := rtrim(v_base, '/') || '/api/push/dispatch',
    body := jsonb_build_object(
      'subscriptions', v_subs,
      'notification', jsonb_build_object(
        'title', p_title, 'body', p_body, 'url', p_url, 'tag', p_tag, 'renotify', p_renotify)),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    timeout_milliseconds := 15000);
exception when others then
  raise warning 'push: no se pudo encolar el aviso (%)', sqlerrm;
end $$;
revoke all on function private.send_push(uuid[],text,text,text,text,boolean) from public, anon, authenticated;

-- Estado de disponibilidad de un perro (sin auth.uid(); uso interno) --------
create or replace function private.dog_ready_info(p_dog uuid)
returns table (ready boolean, ready_at timestamptz, last_walk_id uuid,
               last_ended timestamptz, remaining int)
language plpgsql stable security definer set search_path = public as $$
declare
  v_dog dogs; v_last walks; v_used int; v_active boolean;
begin
  select * into v_dog from dogs where id = p_dog;
  if not found then return; end if;
  select * into v_last from walks where dog_id = p_dog and status = 'completed'
   order by ended_at desc limit 1;
  select exists (select 1 from walks where dog_id = p_dog and status = 'in_progress') into v_active;
  select coalesce(sum(billable_minutes), 0) into v_used from walks
   where dog_id = p_dog and status = 'completed'
     and (started_at at time zone 'America/Mexico_City')::date
       = (now() at time zone 'America/Mexico_City')::date;

  ready_at := case when v_last.id is null then null
                   else v_last.ended_at + make_interval(mins => v_dog.cooldown_minutes) end;
  remaining := greatest(0, v_dog.max_minutes_per_day - v_used);
  ready := v_dog.active and not v_active and remaining > 0
           and (ready_at is null or ready_at <= now());
  last_walk_id := v_last.id;
  last_ended := v_last.ended_at;
  return next;
end $$;
revoke all on function private.dog_ready_info(uuid) from public, anon, authenticated;

-- Triggers de paseo --------------------------------------------------------
create or replace function private.on_walk_started()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_dog dogs; v_walker text; v_users uuid[];
begin
  if new.status <> 'in_progress' then return new; end if;
  select * into v_dog from dogs where id = new.dog_id;
  select full_name into v_walker from profiles where id = new.walker_id;
  select array_agg(u) into v_users from (
    select v_dog.owner_id as u
    union select user_id from dog_caretakers where dog_id = new.dog_id and status = 'active'
  ) s where u <> new.walker_id;
  perform private.send_push(v_users,
    v_walker || ' salió a pasear a ' || v_dog.name,
    'Paseo en curso. No hace falta que salga alguien más.',
    '/perros/' || new.dog_id, 'walk-' || new.dog_id, true);
  return new;
exception when others then
  raise warning 'push on_walk_started: %', sqlerrm;
  return new;
end $$;

create or replace function private.on_walk_status_changed()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_dog dogs; v_walker text; v_users uuid[]; v_info record; v_mins int; v_body text;
begin
  if old.status <> 'in_progress' or new.status = 'in_progress' then return new; end if;
  select * into v_dog from dogs where id = new.dog_id;
  select full_name into v_walker from profiles where id = new.walker_id;

  if new.status = 'completed' then
    v_mins := floor(coalesce(new.duration_seconds, 0) / 60.0);
    -- Dueño
    if new.payment = 'pending' then
      v_body := v_walker || ' · ' || v_mins || ' min · ' || private.fmt_distance(new.distance_m)
                || ' · ' || private.fmt_money(new.amount_cents) || ' por pagar';
    else
      v_body := v_walker || ' · ' || v_mins || ' min · ' || private.fmt_distance(new.distance_m)
                || ' · Sin cobro (menos del mínimo)';
    end if;
    perform private.send_push(array[v_dog.owner_id],
      v_dog.name || ' terminó su paseo', v_body,
      case when new.payment = 'pending' then '/pagar/' || new.id else '/paseos/' || new.id end,
      'walk-' || new.dog_id, true);
    -- Demás cuidadores
    select array_agg(user_id) into v_users from dog_caretakers
     where dog_id = new.dog_id and status = 'active' and user_id <> new.walker_id;
    perform private.send_push(v_users,
      v_dog.name || ' ya fue paseado',
      v_walker || ' lo sacó ' || v_mins || ' min.',
      '/perros/' || new.dog_id, 'walk-' || new.dog_id, true);

  elsif new.status = 'cancelled' then
    -- A criterio: avisar a los cuidadores solo si el perro vuelve a estar disponible.
    select * into v_info from private.dog_ready_info(new.dog_id);
    if v_info.ready then
      select array_agg(c.user_id) into v_users
        from dog_caretakers c join profiles p on p.id = c.user_id
       where c.dog_id = new.dog_id and c.status = 'active'
         and c.user_id <> new.walker_id and p.notify_ready;
      perform private.send_push(v_users,
        v_dog.name || ' vuelve a estar disponible',
        v_walker || ' canceló el paseo. Ya pueden salir a pasearlo.',
        '/perros/' || new.dog_id, 'walk-' || new.dog_id, true);
    end if;
  end if;
  return new;
exception when others then
  raise warning 'push on_walk_status_changed: %', sqlerrm;
  return new;
end $$;

revoke all on function private.on_walk_started() from public, anon, authenticated;
revoke all on function private.on_walk_status_changed() from public, anon, authenticated;

create trigger walks_push_started after insert on public.walks
  for each row execute function private.on_walk_started();
create trigger walks_push_status after update of status on public.walks
  for each row when (old.status is distinct from new.status)
  execute function private.on_walk_status_changed();

-- Avisos "listo" y recordatorio (cron cada 5 min) -----------------------------
create or replace function private.process_ready_notices()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record; i record; st private.dog_notice_state; v_users uuid[];
  v_hour int; v_sent int := 0;
begin
  -- Horario nocturno CDMX (22:00-07:00): se difiere (el cron lo retoma a las 07:00)
  v_hour := extract(hour from now() at time zone 'America/Mexico_City');
  if v_hour >= 22 or v_hour < 7 then return 0; end if;

  for r in select id, name, ready_reminder_minutes from dogs where active loop
    select * into i from private.dog_ready_info(r.id);
    -- 'ready' ya excluye paseo activo, límite diario alcanzado y cooldown vigente
    if not coalesce(i.ready, false) or i.last_walk_id is null then continue; end if;

    select * into st from private.dog_notice_state
     where dog_id = r.id and walk_id = i.last_walk_id;

    select array_agg(c.user_id) into v_users
      from dog_caretakers c join profiles p on p.id = c.user_id
     where c.dog_id = r.id and c.status = 'active' and p.notify_ready;

    if st.walk_id is null then
      if now() - i.ready_at > interval '36 hours' then continue; end if;
      perform private.send_push(v_users,
        r.name || ' ya puede salir a pasear',
        'Último paseo hace ' || private.fmt_elapsed(now() - i.last_ended) || '.',
        '/perros/' || r.id, 'ready-' || r.id, false);
      insert into private.dog_notice_state (dog_id, walk_id, ready_sent_at)
      values (r.id, i.last_walk_id, now());
      v_sent := v_sent + 1;
    elsif st.reminder_sent_at is null and r.ready_reminder_minutes is not null
          and now() >= st.ready_sent_at + make_interval(mins => r.ready_reminder_minutes) then
      perform private.send_push(v_users,
        r.name || ' sigue esperando su paseo',
        'Lleva ' || private.fmt_elapsed(now() - i.last_ended) || ' sin salir. ¿Alguien puede pasearlo?',
        '/perros/' || r.id, 'ready-' || r.id, true);
      update private.dog_notice_state set reminder_sent_at = now()
       where dog_id = r.id and walk_id = i.last_walk_id;
      v_sent := v_sent + 1;
    end if;
  end loop;

  delete from private.dog_notice_state where ready_sent_at < now() - interval '30 days';
  return v_sent;
end $$;
revoke all on function private.process_ready_notices() from public, anon, authenticated;

-- Los paseos anteriores a esta migración no deben disparar avisos
insert into private.dog_notice_state (dog_id, walk_id, ready_sent_at, reminder_sent_at)
select distinct on (dog_id) dog_id, id, now(), now()
  from public.walks where status = 'completed' order by dog_id, ended_at desc
on conflict do nothing;

select cron.schedule('push-ready-notices', '*/5 * * * *', $$select private.process_ready_notices()$$);
