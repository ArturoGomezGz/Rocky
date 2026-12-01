-- Rocky Walks · 0009 · Horario nocturno configurable para avisos "listo"/recordatorio
-- Claves opcionales en private.app_config: quiet_start (default 22) y quiet_end (default 7),
-- horas en America/Mexico_City. Entre quiet_start y quiet_end no se envían avisos.
create or replace function private.in_quiet_hours()
returns boolean language plpgsql stable security definer set search_path = public as $$
declare
  v_start int := coalesce((select value::int from private.app_config where key = 'quiet_start'), 22);
  v_end   int := coalesce((select value::int from private.app_config where key = 'quiet_end'), 7);
  v_hour  int := extract(hour from now() at time zone 'America/Mexico_City');
begin
  if v_start > v_end then return v_hour >= v_start or v_hour < v_end; end if;
  return v_hour >= v_start and v_hour < v_end;
end $$;
revoke all on function private.in_quiet_hours() from public, anon, authenticated;

create or replace function private.process_ready_notices()
returns int language plpgsql security definer set search_path = public as $$
declare
  r record; i record; st private.dog_notice_state; v_users uuid[];
  v_sent int := 0;
begin
  -- Horario nocturno: se difiere (el cron lo retoma al terminar)
  if private.in_quiet_hours() then return 0; end if;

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
