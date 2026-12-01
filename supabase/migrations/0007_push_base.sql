-- Rocky Walks · 0007 · Web Push: base (extensiones, suscripciones, preferencias, config)
-- Los SECRETOS no van aquí: el secreto compartido se crea en Supabase Vault con execute_sql
-- (ver supabase/README.md) y la URL de la app en private.app_config.

create extension if not exists pg_net;
create extension if not exists pg_cron;

-- Preferencias ----------------------------------------------------------
alter table public.profiles
  add column if not exists notify_ready boolean not null default true;

-- null = sin recordatorio
alter table public.dogs
  add column if not exists ready_reminder_minutes int default 60
  check (ready_reminder_minutes is null or ready_reminder_minutes > 0);

-- Suscripciones push -----------------------------------------------------
create table public.push_subscriptions (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.profiles(id) on delete cascade,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  user_agent  text,
  created_at  timestamptz not null default now()
);
create index push_subscriptions_user on public.push_subscriptions (user_id);
alter table public.push_subscriptions enable row level security;

create policy push_subs_select on public.push_subscriptions
  for select to authenticated using (user_id = (select auth.uid()));
create policy push_subs_delete on public.push_subscriptions
  for delete to authenticated using (user_id = (select auth.uid()));
-- Altas/cambios solo vía register_push_subscription (un endpoint puede cambiar de usuario)

-- Config privada (schema private no está expuesto por PostgREST) ----------
create table private.app_config (
  key   text primary key,
  value text not null
);
alter table private.app_config enable row level security;
insert into private.app_config (key, value)
values ('app_base_url', 'https://web-production-8844b627.up.railway.app')
on conflict (key) do nothing;

-- Estado de avisos "listo / recordatorio" por ventana (= último paseo completado)
create table private.dog_notice_state (
  dog_id            uuid not null references public.dogs(id) on delete cascade,
  walk_id           uuid not null references public.walks(id) on delete cascade,
  ready_sent_at     timestamptz,
  reminder_sent_at  timestamptz,
  primary key (dog_id, walk_id)
);
alter table private.dog_notice_state enable row level security;

-- Secreto compartido (Vault) ---------------------------------------------
create or replace function private.push_secret()
returns text language sql stable security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where name = 'push_dispatch_secret' limit 1;
$$;
revoke all on function private.push_secret() from public, anon, authenticated;

-- RPCs -------------------------------------------------------------------
create or replace function public.register_push_subscription(
  p_endpoint text, p_p256dh text, p_auth text, p_user_agent text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  insert into push_subscriptions (user_id, endpoint, p256dh, auth, user_agent)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth, left(p_user_agent, 300))
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh,
        auth = excluded.auth, user_agent = excluded.user_agent;
end $$;
revoke execute on function public.register_push_subscription(text,text,text,text) from public, anon;
grant  execute on function public.register_push_subscription(text,text,text,text) to authenticated;

-- Llamada por el endpoint de la app (sin sesión de usuario) con el secreto compartido.
create or replace function public.prune_push_subscriptions(p_secret text, p_endpoints text[])
returns int language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if p_secret is null or private.push_secret() is null or p_secret <> private.push_secret() then
    raise exception 'FORBIDDEN';
  end if;
  delete from push_subscriptions where endpoint = any (p_endpoints);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.prune_push_subscriptions(text,text[]) from public;
grant  execute on function public.prune_push_subscriptions(text,text[]) to anon, authenticated;
