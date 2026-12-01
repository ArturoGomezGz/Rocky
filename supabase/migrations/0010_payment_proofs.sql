-- Rocky Walks · 0010 · Comprobante de transferencia (opcional) al marcar pagado
-- Bucket privado payment-proofs: {dog_id}/{uuid}/comprobante.ext
--   subir/borrar: dueño del perro. Leer: el dueño y el cuidador que realizó un paseo con ese comprobante.

alter table public.walks add column if not exists payment_proof_path text;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('payment-proofs', 'payment-proofs', false, 5242880,
        array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ¿Puede el usuario actual leer este comprobante? (dueño del perro, o paseador de un paseo que lo referencia)
create or replace function private.can_read_proof(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select private.is_dog_owner(private.storage_dog_id(p_name))
      or exists (select 1 from public.walks w
                  where w.payment_proof_path = p_name and w.walker_id = (select auth.uid()));
$$;
revoke execute on function private.can_read_proof(text) from public, anon;
grant  execute on function private.can_read_proof(text) to authenticated;

create policy payment_proofs_select on storage.objects for select to authenticated
  using (bucket_id = 'payment-proofs' and private.can_read_proof(name));
create policy payment_proofs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'payment-proofs' and private.is_dog_owner(private.storage_dog_id(name)));
create policy payment_proofs_delete on storage.objects for delete to authenticated
  using (bucket_id = 'payment-proofs' and private.is_dog_owner(private.storage_dog_id(name)));

-- Aviso al cuidador: una notificación por cuidador con el total ----------------
create or replace function private.notify_paid(p_walks uuid[], p_has_proof boolean)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select w.walker_id, sum(coalesce(w.amount_cents, 0))::int as total, count(*)::int as n,
           min(w.id::text)::uuid as first_id,
           string_agg(distinct d.name, ', ') as dogs
      from walks w join dogs d on d.id = w.dog_id
     where w.id = any (p_walks)
     group by w.walker_id
  loop
    perform private.send_push(array[r.walker_id],
      'Te pagaron ' || private.fmt_money(r.total) ||
        case when r.n = 1 then ' por pasear a ' || r.dogs
             else ' por ' || r.n || ' paseos (' || r.dogs || ')' end,
      case when p_has_proof then 'Incluye comprobante de transferencia.'
           else 'Revisa el detalle en tus ganancias.' end,
      case when r.n = 1 then '/paseos/' || r.first_id else '/ganancias' end,
      'paid-' || r.walker_id, true);
  end loop;
exception when others then
  raise warning 'push notify_paid: %', sqlerrm;
end $$;
revoke all on function private.notify_paid(uuid[], boolean) from public, anon, authenticated;

-- RPC: varios paseos de un mismo perro (o de perros propios sin comprobante) ----
create or replace function public.mark_walks_paid(p_walks uuid[], p_proof_path text default null)
returns int language plpgsql security definer set search_path = public as $$
declare v_n int; v_expected int; v_dogs int;
begin
  if auth.uid() is null then raise exception 'NOT_AUTHENTICATED'; end if;
  select count(distinct x) into v_expected from unnest(p_walks) x;
  if v_expected = 0 then raise exception 'CANNOT_MARK_PAID'; end if;

  if p_proof_path is not null then
    -- el comprobante debe vivir bajo el dog_id de TODOS los paseos y existir en storage
    select count(distinct dog_id) into v_dogs from walks where id = any (p_walks);
    if v_dogs <> 1
       or not exists (select 1 from walks where id = any (p_walks)
                       and dog_id = private.storage_dog_id(p_proof_path))
       or not exists (select 1 from storage.objects
                       where bucket_id = 'payment-proofs' and name = p_proof_path) then
      raise exception 'INVALID_PROOF_PATH';
    end if;
  end if;

  with upd as (
    update walks w set payment = 'paid', paid_at = now(), payment_proof_path = p_proof_path
     where w.id = any (p_walks) and w.payment = 'pending' and private.is_dog_owner(w.dog_id)
    returning w.id
  ) select count(*) into v_n from upd;
  if v_n <> v_expected then raise exception 'CANNOT_MARK_PAID'; end if;  -- revierte todo

  perform private.notify_paid(p_walks, p_proof_path is not null);
  return v_n;
end $$;

-- RPC: un paseo (compatible con la llamada anterior sin comprobante) --------------
drop function if exists public.mark_walk_paid(uuid);
create or replace function public.mark_walk_paid(p_walk uuid, p_proof_path text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.mark_walks_paid(array[p_walk], p_proof_path);
end $$;

revoke execute on function public.mark_walk_paid(uuid, text) from public, anon;
grant  execute on function public.mark_walk_paid(uuid, text) to authenticated;
revoke execute on function public.mark_walks_paid(uuid[], text) from public, anon;
grant  execute on function public.mark_walks_paid(uuid[], text) to authenticated;
