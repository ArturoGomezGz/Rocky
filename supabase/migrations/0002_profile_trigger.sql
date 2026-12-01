-- Rocky Walks · 0002 · crea el perfil automáticamente al registrarse en auth.users

create or replace function public.handle_new_user()
returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    coalesce(
      nullif(btrim(new.raw_user_meta_data->>'full_name'), ''),
      nullif(btrim(new.email), ''),
      nullif(btrim(new.phone), ''),
      'Usuario'
    )
  )
  on conflict (id) do nothing;
  return new;
end $$;

revoke execute on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Backfill por si ya existían usuarios
insert into public.profiles (id, full_name)
select u.id, coalesce(nullif(btrim(u.raw_user_meta_data->>'full_name'), ''), nullif(btrim(u.email), ''), nullif(btrim(u.phone), ''), 'Usuario')
from auth.users u
on conflict (id) do nothing;
