-- Fiesta (4 dic 2026): corregir la lista de invitados (nombre, teléfono y empresa).
-- Pueden el admin y quien organiza las mesas (acceso "mesas": Senen y Marisol).
-- Agregar invitados y borrar siguen siendo solo del admin. Se puede correr varias veces.
drop policy if exists fiesta_editar on public.fiesta_asistentes;
create policy fiesta_editar on public.fiesta_asistentes for update to authenticated
  using (es_admin() or edito_mesas()) with check (es_admin() or edito_mesas());
