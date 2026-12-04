-- Fiesta (5 dic 2026): permisos que Eduardo da en Usuarios → 🔓 Accesos.
--   mesas           acomodar a la gente en las mesas (ya existía)
--   fiesta_editar   corregir nombre, teléfono y empresa de los invitados
--   fiesta_agregar  agregar invitados y empresas a la lista
-- Borrar sigue siendo solo del administrador. Se puede correr varias veces.

drop policy if exists fiesta_editar on public.fiesta_asistentes;
create policy fiesta_editar on public.fiesta_asistentes for update to authenticated
  using (es_admin() or tengo_acceso('fiesta_editar')) with check (es_admin() or tengo_acceso('fiesta_editar'));
drop policy if exists fiesta_agregar on public.fiesta_asistentes;
create policy fiesta_agregar on public.fiesta_asistentes for insert to authenticated
  with check (es_admin() or tengo_acceso('fiesta_agregar'));
drop policy if exists fiesta_empresas_agregar on public.fiesta_empresas;
create policy fiesta_empresas_agregar on public.fiesta_empresas for insert to authenticated
  with check (es_admin() or tengo_acceso('fiesta_agregar'));

-- Quien ya organizaba las mesas (Senen y Marisol) sigue pudiendo corregir la lista.
update public.perfiles set accesos = array_append(accesos, 'fiesta_editar')
where 'mesas' = any (accesos) and not ('fiesta_editar' = any (accesos));

select nombre, accesos from public.perfiles where accesos && array['mesas', 'fiesta_editar', 'fiesta_agregar'] order by nombre;
