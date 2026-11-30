-- Sistema de crédito y cobranza · candado a los datos del cliente (NXUS AI)
--
-- Se corre DESPUÉS de 14_solo_mesa.sql. Se puede volver a correr sin perder nada.
-- Petición del dueño (30 nov): cuando el crédito ya está desembolsado, el teléfono y la dirección del
-- cliente sólo los puede cambiar quien el dueño designe (por ejemplo mesa de control o el regional).
-- Así un asesor no puede cambiar teléfonos o direcciones antes de irse.
--  · Permiso nuevo «editar_datos_cliente» (apagado para todos; el dueño lo da a quien quiera).
--  · Función para cambiar teléfono y dirección, con motivo y en la bitácora.
--  · Guardar la ubicación GPS sólo se permite si el cliente no la tenía; cambiarla pide el permiso.
--  · En renovaciones y recompras, el teléfono y la dirección se toman del expediente del cliente
--    (sólo quien tiene el permiso puede capturar otros).

insert into public.permisos (rol, permiso, permitido)
select r, 'editar_datos_cliente', false
from unnest(array['direccion','regional','zonal','gerente','asesor','mesa','tesoreria','consulta']) r
on conflict do nothing;

-- Cambiar teléfono y dirección de un cliente (sólo con el permiso)
create or replace function public.actualizar_contacto_cliente(p_cliente integer, p_telefono text, p_celular text,
  p_direccion text, p_colonia text, p_direccion_negocio text, p_motivo text) returns integer
language plpgsql security definer set search_path = public as $$
declare k public.clientes; cambios text[] := '{}';
begin
  if not public.tiene_permiso('editar_datos_cliente') then
    raise exception 'Sólo quien autorice el dueño puede cambiar el teléfono o la dirección de un cliente.';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo del cambio.'; end if;
  select * into k from public.clientes where id = p_cliente for update;
  if k.id is null then raise exception 'El cliente no existe.'; end if;
  if not (k.ruta_id in (select public.mis_rutas()) or public.mi_rol() in ('dueno', 'direccion', 'mesa', 'soporte')) then
    raise exception 'Ese cliente no es de tu ámbito.';
  end if;
  if coalesce(trim(p_telefono), '') is distinct from coalesce(k.telefono, '') then cambios := cambios || ('teléfono: ' || coalesce(k.telefono, '—') || ' → ' || coalesce(trim(p_telefono), '—')); end if;
  if coalesce(trim(p_celular), '') is distinct from coalesce(k.celular, '') then cambios := cambios || ('celular: ' || coalesce(k.celular, '—') || ' → ' || coalesce(trim(p_celular), '—')); end if;
  if coalesce(trim(p_direccion), '') is distinct from coalesce(k.direccion, '') then cambios := cambios || ('dirección: ' || coalesce(k.direccion, '—') || ' → ' || coalesce(trim(p_direccion), '—')); end if;
  if coalesce(trim(p_colonia), '') is distinct from coalesce(k.colonia, '') then cambios := cambios || ('colonia: ' || coalesce(k.colonia, '—') || ' → ' || coalesce(trim(p_colonia), '—')); end if;
  if coalesce(trim(p_direccion_negocio), '') is distinct from coalesce(k.direccion_negocio, '') then cambios := cambios || ('negocio: ' || coalesce(k.direccion_negocio, '—') || ' → ' || coalesce(trim(p_direccion_negocio), '—')); end if;
  if array_length(cambios, 1) is null then raise exception 'No cambiaste ningún dato.'; end if;
  update public.clientes
     set telefono = nullif(trim(p_telefono), ''), celular = nullif(trim(p_celular), ''), direccion = nullif(trim(p_direccion), ''),
         colonia = nullif(trim(p_colonia), ''), direccion_negocio = nullif(trim(p_direccion_negocio), '')
   where id = p_cliente;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Datos del cliente cambiados', 'clientes', k.id::text, k.nombre || ' · ' || array_to_string(cambios, ' · ') || ' · motivo: ' || trim(p_motivo));
  return k.id;
end $$;
revoke all on function public.actualizar_contacto_cliente(integer, text, text, text, text, text, text) from public, anon;
grant execute on function public.actualizar_contacto_cliente(integer, text, text, text, text, text, text) to authenticated;

-- Ubicación GPS: la primera vez la guarda el asesor; cambiarla pide el permiso
do $$
declare d text;
begin
  select pg_get_functiondef('public.guardar_ubicacion(integer, text, numeric, numeric, text)'::regprocedure) into d;
  if position('editar_datos_cliente' in d) = 0 then
    d := replace(d, $q$  if p_tipo not in ('cobro', 'negocio') then raise exception 'Tipo de ubicación no válido.'; end if;$q$,
      $q$  if p_tipo not in ('cobro', 'negocio') then raise exception 'Tipo de ubicación no válido.'; end if;
  if not public.tiene_permiso('editar_datos_cliente') and exists (select 1 from public.clientes where id = p_cliente
       and case when p_tipo = 'cobro' then lat is not null else lat_negocio is not null end) then
    raise exception 'Este cliente ya tiene su ubicación guardada. Sólo quien autorice el dueño la puede cambiar.';
  end if;$q$);
    if position('editar_datos_cliente' in d) = 0 then raise exception 'No se encontró dónde agregar la regla de ubicación.'; end if;
    execute d;
  end if;
end $$;

-- Renovaciones y recompras: teléfono y dirección salen del expediente del cliente
create or replace function public.proteger_contacto_cliente() returns trigger
language plpgsql security definer set search_path = public as $$
declare k public.clientes;
begin
  if auth.uid() is null or new.credito_anterior_id is null or public.tiene_permiso('editar_datos_cliente') then return new; end if;
  select cl.* into k from public.creditos c join public.clientes cl on cl.id = c.cliente_id where c.id = new.credito_anterior_id;
  if k.id is null then return new; end if;
  new.telefono := coalesce(k.telefono, new.telefono);
  new.celular := coalesce(k.celular, new.celular);
  new.direccion := coalesce(k.direccion, new.direccion);
  new.colonia := coalesce(k.colonia, new.colonia);
  new.direccion_negocio := coalesce(k.direccion_negocio, new.direccion_negocio);
  new.lat := coalesce(k.lat, new.lat); new.lng := coalesce(k.lng, new.lng);
  new.lat_negocio := coalesce(k.lat_negocio, new.lat_negocio); new.lng_negocio := coalesce(k.lng_negocio, new.lng_negocio);
  return new;
end $$;
drop trigger if exists proteger_contacto_cliente on public.solicitudes;
create trigger proteger_contacto_cliente before insert or update on public.solicitudes
  for each row execute function public.proteger_contacto_cliente();

-- Verificación: debe dar 8 · 1 · 1 · 1
select (select count(*) from public.permisos where permiso = 'editar_datos_cliente') as permiso_nuevo,
       (select count(*) from pg_proc where proname = 'actualizar_contacto_cliente') as funcion_cambio,
       (select count(*) from pg_proc where proname = 'guardar_ubicacion' and prosrc like '%editar_datos_cliente%') as candado_ubicacion,
       (select count(*) from pg_trigger where tgname = 'proteger_contacto_cliente') as candado_renovacion;
