-- Rocky Walks · 0006 · INSERT ... RETURNING en dogs
-- is_dog_member() (STABLE) no ve la fila recién insertada, así que el dueño no podía hacer
-- insert().select(). Se agrega la comprobación directa owner_id a la política de lectura.
drop policy dogs_select on public.dogs;
create policy dogs_select on public.dogs for select to authenticated
  using (owner_id = (select auth.uid()) or private.is_dog_member(id));
