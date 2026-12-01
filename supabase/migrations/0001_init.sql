-- Rocky Walks · esquema inicial
-- Ubicación sugerida: supabase/migrations/0001_init.sql

create extension if not exists pgcrypto;

-- Perfiles ------------------------------------------------------------
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null,
  phone       text,
  clabe       text check (clabe ~ '^[0-9]{18}$'),
  created_at  timestamptz not null default now()
);

-- Perros y reglas -----------------------------------------------------
create table public.dogs (
  id                     uuid primary key default gen_random_uuid(),
  owner_id               uuid not null references public.profiles(id) on delete cascade,
  name                   text not null,
  photo_path             text,
  notes                  text,
  rate_cents_per_minute  int  not null default 200 check (rate_cents_per_minute >= 0),
  min_minutes            int  not null default 10  check (min_minutes >= 0),
  max_minutes_per_walk   int  not null default 30  check (max_minutes_per_walk > 0),
  max_minutes_per_day    int  not null default 60  check (max_minutes_per_day > 0),
  cooldown_minutes       int  not null default 180 check (cooldown_minutes >= 0),
  monthly_budget_cents   int,
  active                 boolean not null default true,
  created_at             timestamptz not null default now()
);

-- Cuidadores del perro ------------------------------------------------
create type caretaker_status as enum ('invited', 'active', 'removed');

create table public.dog_caretakers (
  dog_id      uuid not null references public.dogs(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  status      caretaker_status not null default 'invited',
  created_at  timestamptz not null default now(),
  primary key (dog_id, user_id)
);

create table public.invitations (
  token       uuid primary key default gen_random_uuid(),
  dog_id      uuid not null references public.dogs(id) on delete cascade,
  expires_at  timestamptz not null default now() + interval '7 days',
  used_by     uuid references public.profiles(id),
  used_at     timestamptz
);

-- Paseos --------------------------------------------------------------
create type walk_status    as enum ('in_progress', 'completed', 'cancelled');
create type payment_status as enum ('not_billable', 'pending', 'paid');

create table public.walks (
  id                uuid primary key default gen_random_uuid(),
  dog_id            uuid not null references public.dogs(id) on delete cascade,
  walker_id         uuid not null references public.profiles(id),
  status            walk_status not null default 'in_progress',
  started_at        timestamptz not null default now(),
  ended_at          timestamptz,
  start_photo_path  text not null,
  end_photo_path    text,
  duration_seconds  int,
  distance_m        int,
  billable_minutes  int,
  amount_cents      int,
  rate_snapshot     int,          -- tarifa vigente al iniciar
  payment           payment_status,
  paid_at           timestamptz
);

-- Un solo paseo activo por perro
create unique index walks_one_active_per_dog
  on public.walks (dog_id) where status = 'in_progress';
create index walks_dog_started on public.walks (dog_id, started_at desc);
create index walks_walker on public.walks (walker_id, started_at desc);

create table public.walk_points (
  walk_id      uuid not null references public.walks(id) on delete cascade,
  recorded_at  timestamptz not null,
  lat          double precision not null,
  lng          double precision not null,
  accuracy_m   real,
  primary key (walk_id, recorded_at)
);

-- Helpers de acceso ---------------------------------------------------
create or replace function public.is_dog_member(p_dog uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dogs d where d.id = p_dog and d.owner_id = auth.uid())
      or exists (select 1 from dog_caretakers c
                 where c.dog_id = p_dog and c.user_id = auth.uid() and c.status = 'active');
$$;

create or replace function public.is_dog_owner(p_dog uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from dogs d where d.id = p_dog and d.owner_id = auth.uid());
$$;

-- Lógica de negocio ---------------------------------------------------
create or replace function public.start_walk(p_dog uuid, p_photo_path text)
returns public.walks
language plpgsql security definer set search_path = public as $$
declare
  v_dog  dogs;
  v_last timestamptz;
  v_used int;
  v_walk walks;
begin
  select * into v_dog from dogs where id = p_dog and active;
  if not found then raise exception 'DOG_NOT_FOUND'; end if;

  if not exists (select 1 from dog_caretakers
                 where dog_id = p_dog and user_id = auth.uid() and status = 'active') then
    raise exception 'NOT_A_CARETAKER';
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

  insert into walks (dog_id, walker_id, start_photo_path, rate_snapshot)
  values (p_dog, auth.uid(), p_photo_path, v_dog.rate_cents_per_minute)
  returning * into v_walk;   -- el índice único impide dos paseos activos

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
    distance_m       = p_distance_m,
    billable_minutes = v_billable,
    amount_cents     = v_billable * rate_snapshot,
    payment          = case when v_billable > 0 then 'pending'::payment_status
                            else 'not_billable'::payment_status end
  where id = p_walk
  returning * into v_walk;

  return v_walk;
end $$;

create or replace function public.mark_walk_paid(p_walk uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update walks w set payment = 'paid', paid_at = now()
  where w.id = p_walk and w.payment = 'pending' and is_dog_owner(w.dog_id);
  if not found then raise exception 'CANNOT_MARK_PAID'; end if;
end $$;

-- Saldos por cuidador
create or replace view public.walker_balances
with (security_invoker = true) as
select dog_id, walker_id,
       coalesce(sum(amount_cents) filter (where payment = 'pending'), 0) as pending_cents,
       coalesce(sum(amount_cents) filter (where payment = 'paid'), 0)    as paid_cents,
       count(*) filter (where status = 'completed')                      as walks_count
from public.walks
group by dog_id, walker_id;

-- RLS -----------------------------------------------------------------
alter table public.profiles       enable row level security;
alter table public.dogs           enable row level security;
alter table public.dog_caretakers enable row level security;
alter table public.invitations    enable row level security;
alter table public.walks          enable row level security;
alter table public.walk_points    enable row level security;

-- Perfil: cada quien el suyo; el dueño puede ver perfiles (y CLABE) de sus cuidadores
create policy profiles_self on public.profiles
  for all using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_owner_reads_caretakers on public.profiles
  for select using (exists (
    select 1 from dog_caretakers c join dogs d on d.id = c.dog_id
    where c.user_id = profiles.id and d.owner_id = auth.uid()));
create policy profiles_caretaker_reads_owner on public.profiles
  for select using (exists (
    select 1 from dogs d join dog_caretakers c on c.dog_id = d.id
    where d.owner_id = profiles.id and c.user_id = auth.uid() and c.status = 'active'));

create policy dogs_read  on public.dogs for select using (is_dog_member(id));
create policy dogs_owner on public.dogs for all
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy caretakers_read  on public.dog_caretakers for select
  using (is_dog_member(dog_id) or user_id = auth.uid());
create policy caretakers_owner on public.dog_caretakers for all
  using (is_dog_owner(dog_id)) with check (is_dog_owner(dog_id));

create policy invitations_owner on public.invitations for all
  using (is_dog_owner(dog_id)) with check (is_dog_owner(dog_id));

-- Paseos: lectura para miembros; escritura solo vía funciones start/end/mark_paid
create policy walks_read on public.walks for select using (is_dog_member(dog_id));

create policy points_read on public.walk_points for select
  using (exists (select 1 from walks w where w.id = walk_id and is_dog_member(w.dog_id)));
create policy points_insert on public.walk_points for insert
  with check (exists (select 1 from walks w
                      where w.id = walk_id and w.walker_id = auth.uid()
                        and w.status = 'in_progress'));

-- Storage: crear bucket privado 'walk-photos' con rutas {dog_id}/{walk_id}/start.jpg|end.jpg
-- y políticas basadas en is_dog_member((storage.foldername(name))[1]::uuid).
