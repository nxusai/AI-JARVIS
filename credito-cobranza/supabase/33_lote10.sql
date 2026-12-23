-- Sistema de crédito y cobranza · Lote 10: contador, utilidad, documentos de la empresa y mensajes (NXUS AI)
-- Se corre DESPUÉS de 32_solicitudes_y_tiempos.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
--   1. Cargo nuevo «Contador»: sólo consulta y descarga sus reportes (no puede modificar ni eliminar nada).
--   2. Permisos nuevos: «Reporte de utilidad» (apagado para todos; el administrador lo enciende a quien decida)
--      y «Reportes para el contador».
--   3. Las correcciones y cancelaciones (pagos cancelados, desembolsos revertidos) las puede consultar el contador.
--   4. Una vez autorizada la solicitud por mesa de control ya no se pueden enviar mensajes en su expediente.
--   5. Documentos de la empresa: sólo el administrador los sube y los quita; todos los pueden ver.
--   6. Marca como listas las peticiones de esta entrega, con su respuesta.

-- 1 · Cargo «Contador»
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check
  check (rol in ('dueno', 'direccion', 'regional', 'zonal', 'gerente', 'asesor', 'mesa', 'tesoreria', 'consulta', 'contador', 'soporte'));

-- 2 · Permisos: los dos nuevos para todos los cargos, y todos los permisos para el cargo nuevo
insert into public.permisos (rol, permiso, permitido)
select r, p, (r = 'contador' and p = 'ver_contabilidad')
  from unnest(array['direccion', 'regional', 'zonal', 'gerente', 'asesor', 'mesa', 'tesoreria', 'consulta', 'contador']) r,
       unnest(array['ver_utilidad', 'ver_contabilidad']) p
on conflict (rol, permiso) do nothing;

insert into public.permisos (rol, permiso, permitido)
select 'contador', x.permiso, x.permiso in ('ver_reportes', 'descargar_excel')
  from (select distinct permiso from public.permisos where rol <> 'contador') x
on conflict (rol, permiso) do nothing;

-- 3 · Correcciones y cancelaciones: también las consulta quien tiene los reportes del contador
drop policy if exists leer on public.reversos;
create policy leer on public.reversos for select to authenticated
  using (public.mi_rol() in ('dueno', 'direccion', 'soporte') or public.tiene_permiso('ver_contabilidad'));

-- 4 · Mensajes del expediente: se cierran cuando mesa de control autoriza
drop policy if exists escribir on public.solicitud_mensajes;
create policy escribir on public.solicitud_mensajes for insert to authenticated
  with check (public.usuario_activo() and autor = auth.uid()
    and exists (select 1 from public.solicitudes s where s.id = solicitud_id
                   and s.estado not in ('autorizada', 'desembolsada', 'vencida', 'cancelada')));

-- 5 · Documentos de la empresa (tipo «empresa», expediente 0)
alter table public.documentos drop constraint if exists documentos_tipo_check;
alter table public.documentos add constraint documentos_tipo_check
  check (tipo in ('cliente', 'solicitud', 'credito', 'personal', 'empresa'));

create or replace function public.ve_expediente(p_tipo text, p_id integer) returns boolean
language sql stable set search_path = public as $$
  select case p_tipo
    when 'personal' then public.es_administrador()
    when 'empresa' then p_id = 0 and public.usuario_activo()
    when 'cliente' then exists (select 1 from public.clientes where id = p_id)
    when 'solicitud' then exists (select 1 from public.solicitudes where id = p_id)
    when 'credito' then exists (select 1 from public.creditos where id = p_id)
    else false end;
$$;

create or replace function public.puede_subir(p_tipo text, p_id integer) returns boolean
language sql stable set search_path = public as $$
  select case when p_tipo = 'empresa' then p_id = 0 and coalesce(public.mi_rol(), '') in ('dueno', 'soporte')
              else public.ve_expediente(p_tipo, p_id) and (p_tipo = 'personal' or public.tiene_permiso('subir_documentos')) end;
$$;

create or replace function public.puede_subir_archivo(p_name text) returns boolean
language sql stable set search_path = public as $$
  select case when p_name ~ '^(cliente|solicitud|credito|personal|empresa)/[0-9]{1,9}/[^/]+$'
              then public.puede_subir(split_part(p_name, '/', 1), split_part(p_name, '/', 2)::integer)
              else false end;
$$;

-- Un documento de la empresa que el administrador quitó ya no lo ven los demás (ni su archivo)
drop policy if exists leer on public.documentos;
create policy leer on public.documentos for select to authenticated
  using (public.usuario_activo() and public.ve_expediente(tipo, entidad_id)
    and (tipo <> 'empresa' or reemplazado is null or coalesce(public.mi_rol(), '') in ('dueno', 'soporte')));

-- Quitar un documento de la empresa: deja de verse, pero el archivo y su registro se conservan
create or replace function public.quitar_documento_empresa(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
declare d public.documentos;
begin
  if coalesce(public.mi_rol(), '') not in ('dueno', 'soporte') then raise exception 'Sólo el administrador puede quitar documentos de la empresa.'; end if;
  select * into d from public.documentos where id = p_id for update;
  if d.id is null or d.tipo <> 'empresa' then raise exception 'Ese documento no es de los documentos de la empresa.'; end if;
  if d.reemplazado is not null then return true; end if;
  update public.documentos set reemplazado = now(), reemplazado_por = auth.uid() where id = p_id;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Documento de la empresa quitado', 'documentos', p_id::text, left(d.categoria || ' · ' || d.nombre, 500));
  return true;
end $$;

revoke all on function public.quitar_documento_empresa(bigint) from public, anon;
grant execute on function public.quitar_documento_empresa(bigint) to authenticated;
revoke all on function public.ve_expediente(text, integer), public.puede_subir(text, integer), public.puede_subir_archivo(text) from public, anon;
grant execute on function public.ve_expediente(text, integer), public.puede_subir(text, integer), public.puede_subir_archivo(text) to authenticated;

-- 6 · Peticiones atendidas en esta entrega
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 10 – 23 dic'
  from (values
    (71, 'Listo: en Reportes hay una pestaña «Contabilidad» con cinco reportes: colocación de créditos, ingresos por cobranza (capital, intereses y otros ingresos), egresos (sueldos y comisiones, gastos, retiros de socios y otros), control de cartera (capital e intereses pendientes) y correcciones y cancelaciones. Se filtran por fechas, modalidad y región, zona, sucursal o ruta, y bajan a Excel y PDF. Para el contador hay un cargo nuevo «Contador» (Administración → Usuarios): sólo ve esos reportes, no puede modificar ni eliminar nada. El sistema no cobra recargos y todo pago es en efectivo, así viene en el reporte.'),
    (72, 'Listo: en gastos administrativos el asesor y el gerente sólo ven lo del día; el zonal consulta un día a la vez; del regional hacia arriba, por rangos de fechas.'),
    (73, 'Listo: el asesor consulta sólo el mes en curso; gerente y zonal, hasta 3 meses atrás; regional, hasta 6 meses; administrador, todo. Vale para todas las fechas de consulta del sistema.'),
    (74, 'Listo: en «Comparar periodos» el gerente llega hasta mes contra mes; del zonal hacia arriba también pueden comparar año contra año.'),
    (75, 'Listo: el gerente ya no ve los reportes «Por zona» ni «Por gerente»; ve los de sus rutas. En el reporte del día sólo le sale «Por asesor».'),
    (76, 'Listo: en comisiones el producto de cada asesora salía «semanal» mientras no tuviera créditos. Ahora, sin créditos, toma la modalidad que encendiste para su gerencia (con la diaria encendida es diario); con créditos, la de la mayoría de sus créditos activos.'),
    (77, 'Listo: en «Modalidades y %» cada modalidad encendida trae un interruptor verde y la apagada uno gris. La columna «Trabaja con» dice con qué modalidad trabaja cada gerencia y cuántos créditos activos lleva en cada una.'),
    (78, 'Listo: es lo mismo que la petición anterior de comisiones: ya toma la modalidad diaria de la gerencia. En «Modalidades y %», columna «Trabaja con», se ve el producto que usa para comisiones.'),
    (79, 'Listo: el traslado de clientes ya no está en el círculo de normalidad. Está en Administración → «Traslado de clientes».'),
    (80, 'Listo: hay una sección «Documentos» en el menú. Sólo tú subes, descargas y quitas documentos (PDF o fotos, por carpetas); los demás los ven y los imprimen.'),
    (82, 'Listo: lo que se va escribiendo al capturar un cliente se guarda en el teléfono. Si se sale o refresca, al volver a entrar aparece lo que ya había escrito (se guarda 48 horas). Las fotos se suben después de guardar la solicitud, como siempre.'),
    (83, 'Listo: en cuanto mesa de control autoriza el crédito, la conversación del expediente se cierra y ya no deja enviar mensajes.'),
    (87, 'Listo: en Cobranza está la tarjeta «Clientes cobrados hoy 70 / 120»: de los clientes que hoy les toca pagar (o traen pagos atrasados), cuántos ya dieron su pago completo. Varios abonos del mismo cliente cuentan una vez; si le falta para completar, no cuenta. Sale también por ruta. Es sólo informativa.'),
    (88, 'Listo: Administración → «Traslado de clientes». Eliges la ruta de donde salen, marcas los clientes y la ruta a la que pasan. Ya no está en el círculo de normalidad. Cada traslado queda en la bitácora.'),
    (89, 'Listo: en todos los mensajes y pantallas ahora dice «administrador» en lugar de «dueño».'),
    (90, 'Listo: la utilidad salió de Tesorería y ahora es un reporte en Reportes → «Utilidad», por rangos de fechas y por región, zona, gerencia o ruta. Sólo lo ves tú; para dárselo a alguien más, enciéndele «Reporte de utilidad» en Administración → Permisos.'),
    (91, 'Listo: sí eran lo mismo. Al gerente ya no le aparecen los reportes por zona ni por gerencia.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from pg_constraint where conname = 'perfiles_rol_check' and pg_get_constraintdef(oid) like '%contador%') as cargo_contador,
       (select count(*) from public.permisos where rol = 'contador') as permisos_del_contador,
       (select count(*) from public.permisos where rol = 'contador' and permitido) as encendidos_al_contador,
       (select count(*) from public.permisos where permiso = 'ver_utilidad' and permitido) as utilidad_encendida_a,
       (select count(*) from pg_policies where tablename = 'solicitud_mensajes' and policyname = 'escribir' and with_check like '%autorizada%') as mensajes_se_cierran,
       (select count(*) from pg_constraint where conname = 'documentos_tipo_check' and pg_get_constraintdef(oid) like '%empresa%') as documentos_empresa,
       (select count(*) from pg_proc where proname = 'quitar_documento_empresa') as quitar_documento,
       (select count(*) from pg_policies where tablename = 'documentos' and policyname = 'leer' and qual like '%empresa%') as quitados_no_se_ven,
       (select count(*) from public.peticiones where estado = 'lista' and entrega = 'Lote 10 – 23 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes;
