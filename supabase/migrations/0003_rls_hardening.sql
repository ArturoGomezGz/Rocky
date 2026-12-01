-- Rocky Walks · 0003 · endurece RLS, mueve helpers a schema private, índices y grants
-- Cambios respecto a 0001 (sin cambiar el diseño):
--  * helpers is_dog_member / is_dog_owner pasan a private.* (no expuestos como RPC).
--  * políticas solo para `authenticated`, con (select auth.uid()) para evitar re-evaluación por fila.
--  * profiles: el dueño ya no lee perfiles (CLABE) de cuidadores solo 'invited'; solo active/removed.
--  * se separan políticas "for all" para evitar múltiples políticas permisivas por acción.
--  * índices en FKs; anon sin privilegios; authenticated solo lectura directa de walks.

create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.is_dog_member(p_dog uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dogs d
                 where d.id = p_dog and d.owner_id = (select auth.uid()))
      or exists (select 1 from public.dog_caretakers c
                 where c.dog_id = p_dog and c.user_id = (select auth.uid()) and c.status = 'active');
$$;

create or replace function private.is_dog_owner(p_dog uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.dogs d
                 where d.id = p_dog and d.owner_id = (select auth.uid()));
$$;

revoke execute on function private.is_dog_member(uuid), private.is_dog_owner(uuid) from public, anon;
grant  execute on function private.is_dog_member(uuid), private.is_dog_owner(uuid) to authenticated;

-- Quitar políticas originales
drop policy profiles_self on public.profiles;
drop policy profiles_owner_reads_caretakers on public.profiles;
drop policy profiles_caretaker_reads_owner on public.profiles;
drop policy dogs_read on public.dogs;
drop policy dogs_owner on public.dogs;
drop policy caretakers_read on public.dog_caretakers;
drop policy caretakers_owner on public.dog_caretakers;
drop policy invitations_owner on public.invitations;
drop policy walks_read on public.walks;
drop policy points_read on public.walk_points;
drop policy points_insert on public.walk_points;

drop function public.is_dog_member(uuid);
drop function public.is_dog_owner(uuid);

-- mark_walk_paid usa el helper nuevo
create or replace function public.mark_walk_paid(p_walk uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  update public.walks w set payment = 'paid', paid_at = now()
  where w.id = p_walk and w.payment = 'pending' and private.is_dog_owner(w.dog_id);
  if not found then raise exception 'CANNOT_MARK_PAID'; end if;
end $$;

-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or exists (  -- dueño ve a sus cuidadores (no a los solo 'invited')
      select 1 from public.dog_caretakers c join public.dogs d on d.id = c.dog_id
      where c.user_id = profiles.id and c.status <> 'invited' and d.owner_id = (select auth.uid()))
    or exists (  -- cuidador activo ve al dueño
      select 1 from public.dogs d join public.dog_caretakers c on c.dog_id = d.id
      where d.owner_id = profiles.id and c.user_id = (select auth.uid()) and c.status = 'active')
  );
create policy profiles_insert on public.profiles for insert to authenticated
  with check (id = (select auth.uid()));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy profiles_delete on public.profiles for delete to authenticated
  using (id = (select auth.uid()));

-- dogs
create policy dogs_select on public.dogs for select to authenticated
  using (private.is_dog_member(id));
create policy dogs_insert on public.dogs for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy dogs_update on public.dogs for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy dogs_delete on public.dogs for delete to authenticated
  using (owner_id = (select auth.uid()));

-- dog_caretakers
create policy caretakers_select on public.dog_caretakers for select to authenticated
  using (private.is_dog_member(dog_id) or user_id = (select auth.uid()));
create policy caretakers_insert on public.dog_caretakers for insert to authenticated
  with check (private.is_dog_owner(dog_id));
create policy caretakers_update on public.dog_caretakers for update to authenticated
  using (private.is_dog_owner(dog_id)) with check (private.is_dog_owner(dog_id));
create policy caretakers_delete on public.dog_caretakers for delete to authenticated
  using (private.is_dog_owner(dog_id));

-- invitations (el dueño las crea/ve/borra directo; aceptar es vía accept_invitation)
create policy invitations_owner on public.invitations for all to authenticated
  using (private.is_dog_owner(dog_id)) with check (private.is_dog_owner(dog_id));

-- walks / walk_points
create policy walks_select on public.walks for select to authenticated
  using (private.is_dog_member(dog_id));

create policy points_select on public.walk_points for select to authenticated
  using (exists (select 1 from public.walks w
                 where w.id = walk_id and private.is_dog_member(w.dog_id)));
create policy points_insert on public.walk_points for insert to authenticated
  with check (exists (select 1 from public.walks w
                      where w.id = walk_id and w.walker_id = (select auth.uid())
                        and w.status = 'in_progress'));

-- Índices en claves foráneas
create index if not exists dogs_owner_idx             on public.dogs (owner_id);
create index if not exists dog_caretakers_user_idx    on public.dog_caretakers (user_id);
create index if not exists invitations_dog_idx        on public.invitations (dog_id);
create index if not exists invitations_used_by_idx    on public.invitations (used_by);

-- Privilegios de tabla: anon nada; authenticated lectura directa de walks
revoke all on all tables in schema public from anon;
revoke insert, update, delete, truncate on public.walks from authenticated;
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on functions from anon;
alter default privileges in schema public revoke all on sequences from anon;
