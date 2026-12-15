
-- ============================================================================
-- Etiquetas desde el Inventario Mi Semago (15 dic 2026).
--
-- El encargado de las etiquetas entra desde el Inventario (botón "Etiquetas
-- Zebra") y cae aquí, SOLO en las etiquetas. Su cuenta la crea el sistema la
-- primera vez (rol "etiquetero", función pase-etiquetas) y va ligada a su
-- persona del Inventario (inv_id). No ve tareas, leads, fiesta, personas ni
-- nada más: igual que la vendedora, pero con las etiquetas.
-- Se puede correr varias veces.
-- ============================================================================
alter table public.perfiles add column if not exists inv_id uuid;
create unique index if not exists perfiles_inv_id on public.perfiles (inv_id) where inv_id is not null;
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin', 'equipo', 'cliente', 'vendedora', 'etiquetero'));

-- Los accesos de la puerta. El etiquetero solo puede tener los de etiquetas.
create or replace function public.tengo_acceso(que text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol <> 'vendedora'
      and (p.rol = 'admin' or (que = any (p.accesos) and (p.rol <> 'etiquetero' or que in ('etiquetas', 'etiquetas_editar'))))
  )
$$;

-- Las secciones de siempre: ni la vendedora ni el etiquetero ven ninguna.
create or replace function public.veo(seccion text, empresa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol not in ('vendedora', 'etiquetero')
      and (
        p.rol = 'admin'
        or (
          (p.empresas is null or empresa = any (p.empresas))
          and case seccion
            when 'tareas' then p.ve_tareas
            when 'biblioteca' then p.ve_biblioteca
            when 'catalogos' then p.ve_catalogos
            when 'parrilla' then p.ve_parrilla
            else false
          end
        )
      )
  )
$$;

-- No ven la lista de personas (solo a sí mismos) ni hablan con Ultron.
create or replace function public.personas() returns table (id uuid, nombre text, rol text, activo boolean, creador boolean)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.nombre, ''), split_part(coalesce(p.correo, ''), '@', 1), 'Sin nombre'), p.rol, p.activo, coalesce(p.dueno, false)
  from perfiles p
  where auth.uid() is not null and not coalesce(p.eliminado, false)
    and (coalesce(yo_rol(), '') not in ('vendedora', 'etiquetero') or p.id = auth.uid())
$$;
create or replace function public.hablo_con_ultron() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and rol not in ('vendedora', 'etiquetero') and (ultron or rol = 'admin'))
$$;

-- Los accesos, y quién es vendedora o etiquetero, no se cambian a mano.
create or replace function public.cuidar_accesos() returns trigger
language plpgsql as $$
begin
  if es_consola() or es_sistema() then return new; end if;
  if (new.accesos is distinct from old.accesos or new.ag_usuario is distinct from old.ag_usuario
      or new.inv_correo is distinct from old.inv_correo or new.ag_id is distinct from old.ag_id
      or new.inv_id is distinct from old.inv_id)
     and not es_dueno() then
    raise exception 'Los accesos solo los cambia el administrador principal';
  end if;
  if new.rol = 'vendedora' and old.rol <> 'vendedora' and not es_dueno() then
    raise exception 'Las vendedoras las crea el sistema al entrar desde Abuelito GO';
  end if;
  if new.rol = 'etiquetero' and old.rol <> 'etiquetero' and not es_dueno() then
    raise exception 'El encargado de etiquetas lo crea el sistema al entrar desde el Inventario';
  end if;
  return new;
end $$;
