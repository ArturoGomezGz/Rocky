-- Rocky Walks · 0005 · Storage
-- walk-photos : {dog_id}/{walk_id}/start.jpg | end.jpg  (lectura e inserción: miembros del perro)
-- dog-photos  : {dog_id}/...                            (lectura: miembros, escritura: dueño)

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('walk-photos', 'walk-photos', false, 5242880, array['image/jpeg','image/png','image/webp']),
  ('dog-photos',  'dog-photos',  false, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Primer segmento de la ruta como uuid (null si no es uuid válido)
create or replace function private.storage_dog_id(p_name text)
returns uuid language sql immutable set search_path = public, storage as $$
  select case when (storage.foldername(p_name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              then (storage.foldername(p_name))[1]::uuid end;
$$;
revoke execute on function private.storage_dog_id(text) from public, anon;
grant  execute on function private.storage_dog_id(text) to authenticated;

create policy walk_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'walk-photos' and private.is_dog_member(private.storage_dog_id(name)));
create policy walk_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'walk-photos' and private.is_dog_member(private.storage_dog_id(name)));

create policy dog_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'dog-photos' and private.is_dog_member(private.storage_dog_id(name)));
create policy dog_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'dog-photos' and private.is_dog_owner(private.storage_dog_id(name)));
create policy dog_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'dog-photos' and private.is_dog_owner(private.storage_dog_id(name)))
  with check (bucket_id = 'dog-photos' and private.is_dog_owner(private.storage_dog_id(name)));
create policy dog_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'dog-photos' and private.is_dog_owner(private.storage_dog_id(name)));
