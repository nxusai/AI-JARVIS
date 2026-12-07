-- Sistema de crédito y cobranza · Lote 4 (peticiones P-024 a P-047) (NXUS AI)
--
-- Se corre DESPUÉS de 17_peticiones_lote2.sql. Se puede volver a correr sin perder nada.
-- Documentos obligatorios, fecha fija en tesorería, ubicación de los pagos, comisiones por normalidad,
-- diario sin fines de semana, cancelar autorizada, tiempos de mesa, retiro de utilidad autorizado por el dueño
-- y marca las peticiones del Lote 4 como «Lista» con su respuesta.

-- ---------------------------------------------------------------------------
-- P-037 · Foto del cliente, comprobante, carta de ingresos y fotos de mercancía también son obligatorios
-- (en renovación, la foto, la INE y el comprobante reciente se toman solos del crédito anterior)
-- ---------------------------------------------------------------------------
create or replace function public.documentos_obligatorios() returns text[]
language sql immutable as $$
  select array['INE (frente)', 'INE (reverso)', 'Foto del cliente', 'Comprobante de domicilio', 'Carta de declaración de ingresos', 'Fotos de mercancía',
               'Domicilio (frente)', 'Domicilio (lado derecho)', 'Domicilio (lado izquierdo)',
               'Negocio (frente)', 'Negocio (lado derecho)', 'Negocio (lado izquierdo)', 'Negocio interior 1', 'Negocio interior 2',
               'Video del negocio (15 s)', 'Solicitud firmada'];
$$;

-- ---------------------------------------------------------------------------
-- P-044 · La fecha de un movimiento de tesorería es la del día en que se registra (no se puede cambiar);
-- la bitácora guarda fecha y hora exactas
-- ---------------------------------------------------------------------------
create or replace function public.fecha_movimiento_hoy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.fecha := (now() at time zone 'America/Mexico_City')::date; end if;
  return new;
end $$;
drop trigger if exists fecha_movimiento_hoy on public.movimientos_tesoreria;
create trigger fecha_movimiento_hoy before insert on public.movimientos_tesoreria
  for each row execute function public.fecha_movimiento_hoy();

-- ---------------------------------------------------------------------------
-- P-046 · Cada pago guarda dónde se registró (para el mapa de cobros) y la hora
-- ---------------------------------------------------------------------------
alter table public.pagos add column if not exists lat numeric(9, 6);
alter table public.pagos add column if not exists lng numeric(9, 6);
alter table public.pagos add column if not exists precision_m integer;
create or replace view public.v_pagos with (security_invoker = true) as
select p.id, p.credito_id, p.fecha, p.monto, p.tipo, p.observacion, p.creado, p.lat, p.lng, p.precision_m
from public.pagos p
where p.fecha >= current_date - 800;
grant select on public.v_pagos to authenticated;

-- ---------------------------------------------------------------------------
-- P-029 · Comisiones por normalidad, configurables por el dueño
-- (asesor y gerente, diario y semanal: tramos de normalidad → % de lo cobrado, garantía semanal,
--  monto por cliente nuevo y % de lo entregado en renovaciones)
-- ---------------------------------------------------------------------------
create table if not exists public.comision_esquemas (
  clave text primary key check (clave in ('asesor_diario', 'asesor_semanal', 'gerente_diario', 'gerente_semanal')),
  config jsonb not null,
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
alter table public.comision_esquemas enable row level security;
drop policy if exists leer on public.comision_esquemas;
create policy leer on public.comision_esquemas for select to authenticated using (public.usuario_activo());
drop policy if exists editar on public.comision_esquemas;
create policy editar on public.comision_esquemas for all to authenticated using (public.es_administrador()) with check (public.es_administrador());
grant select, insert, update, delete on public.comision_esquemas to authenticated;
revoke all on public.comision_esquemas from anon;
-- Lo que mandó el dueño para el asesor del diario (producto 30 días). Los demás los configura él.
insert into public.comision_esquemas (clave, config) values
  ('asesor_diario', '{"tramos": [[95, 7], [90, 5], [85, 3]], "garantia": 2000, "nuevo": null, "ren": 0}')
on conflict (clave) do nothing;

-- ---------------------------------------------------------------------------
-- P-026 · Modalidad diaria: se paga de lunes a viernes (no cuentan sábados ni domingos).
-- El atraso y los pagos que tocan se calculan con ese calendario.
-- ---------------------------------------------------------------------------
-- Días hábiles (lun–vie) desde una fecha fija hasta f (incluida)
create or replace function public.habiles_hasta(f date) returns integer
language sql immutable as $$
  select 5 * ((f - date '2000-01-03') / 7) + least((f - date '2000-01-03') % 7 + 1, 5);
$$;
-- Cuántos pagos ya debió hacer un crédito a la fecha f
create or replace function public.pagos_vencidos(ini date, frec text, n integer, f date) returns integer
language sql immutable as $$
  select case when f <= ini then 0 else least(n, greatest(0,
    case when frec = 'diario' then public.habiles_hasta(f) - public.habiles_hasta(ini)
         else floor((f - ini) / (case frec when 'semanal' then 7 when 'quincenal' then 15 else 30 end)::numeric)::integer end)) end;
$$;
-- Fecha del pago número k
create or replace function public.fecha_pago(ini date, frec text, k integer) returns date
language sql immutable as $$
  select case when frec = 'diario'
    then date '2000-01-03' + ((public.habiles_hasta(ini) + k - 1) / 5) * 7 + ((public.habiles_hasta(ini) + k - 1) % 5)
    else ini + k * (case frec when 'semanal' then 7 when 'quincenal' then 15 else 30 end) end;
$$;
drop view if exists public.v_cartera;
create view public.v_cartera with (security_invoker = true) as
with b as (
  select c.*,
         case c.frecuencia when 'diario' then 1 when 'semanal' then 7 when 'quincenal' then 15 else 30 end as per,
         least(c.num_cuotas, floor((c.total_pagar - c.saldo) / c.cuota + 0.0001))::int as pagadas_calc
  from public.creditos c
), d as (
  select b.*,
         case when b.saldo = 0 then 0
              when b.pagadas_calc >= public.pagos_vencidos(b.fecha_inicio, b.frecuencia, b.num_cuotas, current_date) then 0
              else greatest(1, current_date - public.fecha_pago(b.fecha_inicio, b.frecuencia, b.pagadas_calc + 1)) end as atraso
  from b
)
select d.id as credito_id, d.monto, d.total_pagar, d.cuota, d.frecuencia, d.num_cuotas,
       d.fecha_inicio, d.pagadas_calc as cuotas_pagadas, d.saldo, d.atraso as dias_atraso, d.ultimo_pago,
       case when d.saldo = 0 then 'liquidado'
            when d.atraso = 0 then 'al_dia'
            when d.atraso <= 7 then 'atrasado'
            when d.atraso <= 30 then 'alto_riesgo'
            else 'vencido' end as estado,
       d.es_demo, d.tipo, d.credito_anterior_id, d.descuento_renovacion,
       coalesce(d.entregado, d.monto - d.descuento_renovacion) as entregado, d.seguro,
       cl.id as cliente_id, cl.codigo, cl.nombre as cliente, cl.colonia, cl.curp, cl.telefono, cl.direccion, cl.fecha_nacimiento,
       cl.celular, cl.observaciones, cl.lat, cl.lng, cl.direccion_negocio, cl.lat_negocio, cl.lng_negocio, cl.orden_ruta,
       cl.sexo, cl.correo, cl.telefono2, cl.referencias, cl.ingresos,
       vr.*
from d
join public.clientes cl on cl.id = d.cliente_id
join public.v_rutas vr on vr.ruta_id = cl.ruta_id;
grant select on public.v_cartera to authenticated;
revoke all on public.v_cartera from anon;

-- ---------------------------------------------------------------------------
-- P-035 · Si el cliente ya no quiso un crédito autorizado (antes de desembolsar), el asesor lo cancela con motivo.
-- No se entregó dinero, así que en renovaciones el crédito anterior queda exactamente como estaba.
-- ---------------------------------------------------------------------------
create or replace function public.cancelar_autorizada(p_id integer, p_motivo text) returns text
language plpgsql security definer set search_path = public as $$
declare s public.solicitudes;
begin
  select * into s from public.solicitudes where id = p_id for update;
  if s.id is null then raise exception 'La solicitud no existe.'; end if;
  if s.estado <> 'autorizada' then raise exception 'Sólo se puede cancelar una solicitud autorizada que todavía no se desembolsa.'; end if;
  if not ((public.tiene_permiso('desembolsar') and s.ruta_id in (select public.mis_rutas())) or public.tiene_permiso('resolver_solicitudes')) then
    raise exception 'Tu cargo no puede cancelar esta solicitud.';
  end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo.'; end if;
  update public.solicitudes set estado = 'cancelada', motivo = 'El cliente ya no lo quiso: ' || trim(p_motivo), revisado = now(), revisado_por = auth.uid() where id = p_id;
  return 'cancelada';
end $$;
revoke all on function public.cancelar_autorizada(integer, text) from public, anon;
grant execute on function public.cancelar_autorizada(integer, text) to authenticated;

-- ---------------------------------------------------------------------------
-- P-041 · Tiempos máximos en mesa de control y lo que pasa al vencer
--   Pendientes mesa 24 h → rechazo por vencimiento · Excepción 12 h → rechazo por vencimiento (y necesita nota del zonal)
--   Autorizadas sin desembolsar 36 h → vencidas · Corrección solicitada 24 h → rechazo por falta de corrección
--   Borradores 48 h → archivadas. El reloj empieza cuando la solicitud entra a cada estado.
-- ---------------------------------------------------------------------------
alter table public.solicitudes add column if not exists estado_desde timestamptz;
-- Las que ya están abiertas empiezan a contar desde hoy (para no vencer de golpe lo que ya existía)
update public.solicitudes set estado_desde = now() where estado_desde is null;
alter table public.solicitudes drop constraint if exists solicitudes_estado_check;
alter table public.solicitudes add constraint solicitudes_estado_check
  check (estado in ('borrador', 'revision', 'observada', 'excepcion', 'autorizada', 'desembolsada', 'aprobada', 'rechazada', 'cancelada', 'vencida', 'archivada'));
create or replace function public.marcar_estado_desde() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then new.estado_desde := now(); end if;
  return new;
end $$;
drop trigger if exists marcar_estado_desde on public.solicitudes;
create trigger marcar_estado_desde before insert or update of estado on public.solicitudes
  for each row execute function public.marcar_estado_desde();

-- Una renovación con excepción sólo se autoriza si el gerente zonal (o alguien arriba de él) dejó su nota en la conversación
create or replace function public.nota_zonal_excepcion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.estado = 'excepcion' and new.estado = 'autorizada' and not exists (
       select 1 from public.solicitud_mensajes m join public.perfiles p on p.id = m.autor
        where m.solicitud_id = new.id and p.rol in ('zonal', 'regional', 'direccion', 'dueno')) then
    raise exception 'Falta la nota del gerente zonal: debe escribirla en la conversación de la solicitud antes de autorizar.';
  end if;
  return new;
end $$;
drop trigger if exists nota_zonal_excepcion on public.solicitudes;
create trigger nota_zonal_excepcion before update of estado on public.solicitudes
  for each row execute function public.nota_zonal_excepcion();

-- Aplica los vencimientos. La página la llama sola al abrir; se puede llamar las veces que sea.
create or replace function public.vencer_solicitudes() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; k integer;
begin
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: más de 24 horas en mesa sin resolver', revisado = now()
   where estado = 'revision' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: renovación con excepción sin resolver en 12 horas', revisado = now()
   where estado = 'excepcion' and estado_desde < now() - interval '12 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'vencida', motivo = 'Vencida: no se desembolsó en 36 horas después de autorizada'
   where estado = 'autorizada' and estado_desde < now() - interval '36 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por falta de corrección: pasaron 24 horas', revisado = now()
   where estado = 'observada' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'archivada', motivo = 'Archivada: borrador sin enviar en 48 horas'
   where estado = 'borrador' and estado_desde < now() - interval '48 hours'; get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke all on function public.vencer_solicitudes() from public, anon;
grant execute on function public.vencer_solicitudes() to authenticated;

-- ---------------------------------------------------------------------------
-- P-045 · Retiro de utilidad: tesorería lo solicita y sólo sale con la autorización del dueño
-- ---------------------------------------------------------------------------
create table if not exists public.retiros_utilidad (
  id bigint generated always as identity primary key,
  origen text not null check (origen like 'banco:%'),
  categoria text not null default 'Utilidades',
  monto numeric(12, 2) not null check (monto > 0),
  concepto text,
  solicitado_por uuid not null default auth.uid(),
  solicitado timestamptz not null default now(),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'autorizado', 'rechazado')),
  resuelto_por uuid,
  resuelto timestamptz,
  motivo text
);
alter table public.retiros_utilidad enable row level security;
drop policy if exists leer on public.retiros_utilidad;
create policy leer on public.retiros_utilidad for select to authenticated
  using (public.mi_rol() in ('dueno', 'direccion', 'tesoreria', 'soporte'));
drop policy if exists solicitar on public.retiros_utilidad;
create policy solicitar on public.retiros_utilidad for insert to authenticated
  with check (public.mi_rol() in ('dueno', 'direccion', 'tesoreria', 'soporte') and solicitado_por = auth.uid() and estado = 'pendiente');
grant select, insert on public.retiros_utilidad to authenticated;
revoke all on public.retiros_utilidad from anon;

-- Nadie más que el dueño saca dinero de la empresa hacia fuera (retiros a «externo»)
create or replace function public.retiro_solo_dueno() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'retiro' and new.caja_destino = 'externo' and auth.uid() is not null and coalesce(public.mi_rol(), '') not in ('dueno', 'soporte') then
    raise exception 'Un retiro de utilidad necesita la autorización del dueño: solicítalo desde Tesorería.';
  end if;
  return new;
end $$;
drop trigger if exists retiro_solo_dueno on public.movimientos_tesoreria;
create trigger retiro_solo_dueno before insert on public.movimientos_tesoreria
  for each row execute function public.retiro_solo_dueno();

create or replace function public.resolver_retiro(p_id bigint, p_ok boolean, p_motivo text default null) returns text
language plpgsql security definer set search_path = public as $$
declare x public.retiros_utilidad;
begin
  if coalesce(public.mi_rol(), '') not in ('dueno', 'soporte') then raise exception 'Sólo el dueño autoriza retiros de utilidad.'; end if;
  select * into x from public.retiros_utilidad where id = p_id for update;
  if x.id is null or x.estado <> 'pendiente' then raise exception 'Ese retiro ya no está pendiente.'; end if;
  if not p_ok then
    if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo.'; end if;
    update public.retiros_utilidad set estado = 'rechazado', resuelto_por = auth.uid(), resuelto = now(), motivo = trim(p_motivo) where id = p_id;
    return 'rechazado';
  end if;
  insert into public.movimientos_tesoreria (fecha, tipo, caja_origen, caja_destino, categoria, concepto, monto, creado_por)
  values ((now() at time zone 'America/Mexico_City')::date, 'retiro', x.origen, 'externo', x.categoria, coalesce(x.concepto, 'Retiro de utilidad') || ' (autorizado)', x.monto, auth.uid());
  update public.retiros_utilidad set estado = 'autorizado', resuelto_por = auth.uid(), resuelto = now() where id = p_id;
  return 'autorizado';
end $$;
revoke all on function public.resolver_retiro(bigint, boolean, text) from public, anon;
grant execute on function public.resolver_retiro(bigint, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Peticiones P-024 a P-047: quedan como «Lista» con la respuesta de lo que se hizo (Lote 4 – 7 dic)
-- ---------------------------------------------------------------------------
drop table if exists _resp4;
create temp table _resp4 (patron text, respuesta text);
insert into _resp4 values
('%reporte de cobranza en donde pueda verlo por semana mes y%', 'Reportes → «Cobranza y colocación»: botones Esta semana, Semana pasada, Este mes y Este año, o el rango de fechas que quieras. Por asesor: cobrado, nuevos, renovaciones (lo renovado en total y el dinero entregado) y recompras. «Ver cliente por cliente» y botones de Excel para cobros y colocación.'),
('%exportar la cartera ya sea por regi%', 'Reportes → «A la medida»: un renglón por crédito con ruta, cliente, teléfono, dirección y las 4 referencias con su celular. Filtro «Atraso» (al corriente, con atraso o por tramo de 7 días) y Excel. Cada quien ve sólo lo de su ámbito.'),
('%interés a 30 pagos%', 'La modalidad diaria ya no cuenta sábados ni domingos: los pagos son de lunes a viernes, y el atraso, la normalidad y la fecha de vencimiento se calculan así.'),
('%Cuando le doy en estructura%', 'Administración → Estructura: tocas la región y se despliegan sus zonas, tocas la zona y salen sus gerencias, y en la gerencia sus rutas. Cada nivel tiene «Editar» para cambiarle nombre, responsable o a qué zona o gerencia pertenece. Botones «Abrir todo» y «Cerrar todo».'),
('%inactivar y reactivar%', 'Administración → Usuarios: cada usuario tiene el botón «Inactivar» (ya no entra, se conserva todo su historial) y «Reactivar». Queda en la bitácora.'),
('%el sistema calcula las comiciones%', 'Reportes → Comisiones: la comisión de cobranza depende de la normalidad (95 % → 7 %, 90 % → 5 %, 85 % → 3 %; abajo, 0 % y garantía de $2,000 por semana; nunca se suman), más clientes nuevos y renovaciones (0 % en el diario). Con «Configurar comisiones» pones tus reglas para asesor y gerente, diario y semanal. Ya quedó tu regla del asesor del diario; las del semanal y los gerentes salen «Falta configurar» hasta que las pongas.'),
('%donde veo los rechazos que hizo mesa%', 'En «Crear crédito» aparece «Rechazadas o canceladas por mesa» (últimos 30 días) con el motivo que escribió mesa.'),
('%Cuando quiero cambiar direcciones aparece%', 'El aviso ahora dice «Sólo quien autorice el administrador puede cambiarlo».'),
('%no debe de aparecerle el repote de gastos%', 'El asesor ya no ve el reporte ni la tarjeta de gastos administrativos.'),
('%reporte por año al asesor%', 'El asesor ya no ve la opción «Año» (tablero, colocación ni normalidad).'),
('%cuanto cobre del 28 al 30%', 'Reportes → «Cobranza y colocación»: eliges las fechas (por ejemplo del 28 al 30) y ves cuánto cobraste y colocaste; con «Ver cliente por cliente» salen qué clientes pagaron y cuánto, y a quién colocaste. También en Excel.'),
('%desembolsos pendientes y el cliente ya no lo quiso%', 'En «Desembolsos pendientes» (y en la solicitud) está «Ya no lo quiso»: pide el motivo y la solicitud queda cancelada. Como no se entregó dinero, si era renovación el crédito anterior queda exactamente como estaba.'),
('%Cuando le doy renovación has que todos los datos se llenen%', 'La renovación y la recompra se llenan con lo último del cliente: referencias, ingresos y gastos, monto y domicilio. Se pueden corregir antes de mandar a mesa (teléfono y dirección sólo los cambia quien autorice el administrador).'),
('%carta de declaracion de ingresos , foto de mercancia%', 'Foto del cliente, comprobante de domicilio, carta de declaración de ingresos y fotos de mercancía ya son obligatorios para mandar a mesa. En renovación, la foto, la INE y el comprobante reciente se toman solos del crédito anterior.'),
('%En antigüedad el saldo agrupado por fecha%', 'El reporte ahora se llama «Monitor de atrasos», en tramos de 7 días: 1-7, 8-14, 15-21, 22-28, 29-35 y más de 35.'),
('%La bitácora requiero que tenga un filtro%', 'Administración → Bitácora tiene «Desde» y «Hasta» además del buscador.'),
('%le da en ver un archivo entra normal%', 'Al cerrar un archivo, mesa regresa a la solicitud (botón «← Regresar a la solicitud»). El «Expediente PDF» ahora es un archivo PDF de verdad: en el teléfono se descarga o se comparte directo a ChatGPT o WhatsApp.'),
('%Tiempo máximo Acción al vencer%', 'Mesa de control: cada tarjeta muestra cuánto le queda (⏱). Pendientes 24 h → rechazo por vencimiento; excepción 12 h → rechazo (y no se autoriza sin la nota del zonal en la conversación); autorizadas 36 h → pasan a «Vencidas»; corrección 24 h → rechazo por falta de corrección; borradores 48 h → «Archivados»; desembolsadas de hoy y videos 7 días, luego al historial.'),
('%Efectivo asesores cámbialo%', 'Tesorería: las tarjetas dicen «Saldo asesores», «Saldo gerentes» y «Valor cartera total», y los movimientos se descargan en Excel.'),
('%El flujo de tesorería es el siguiente%', 'Tesorería: el flujo ahora es Nexus Capital MX → Tesorería → Gerentes → Asesores → Clientes; donde decía «Bancos» dice «Nexus Capital MX».'),
('%se puede ajustar la fecha%', 'La fecha de cada movimiento de tesorería es la del día en que se registra y no se puede cambiar; la bitácora guarda fecha y hora.'),
('%Invercion a socios%', 'Se quitó «Inversión de capital». Tesorería ya no puede sacar utilidad sola: usa «Solicitar retiro de utilidad» y el dinero sólo sale cuando tú lo autorizas en Tesorería («Retiros de utilidad por autorizar»).'),
('%reporte de ubicaciones de el asesor%', 'Reportes → «Mapa de cobros»: eliges día y asesor y ves en el mapa, numerados en orden, los lugares donde registró cada pago; tocas un punto y ves el cliente. Desde hoy cada pago guarda su ubicación (el celular del asesor debe dar permiso).'),
('%En reportes de el diario solo aparecen totales%', 'Reporte del día: al tocar un asesor aparece abajo, cliente por cliente, quién pagó, quién renovó y quién es nuevo, y cómo empezó y terminó su caja; botón «Excel: cliente por cliente» para mandarlo por WhatsApp.');
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 4 – 7 dic'
  from _resp4 r
 where p.creado >= '2026-11-28 00:00:00+00' and p.texto ilike r.patron and p.respuesta is null;
drop table if exists _resp4;

-- Verificación: debe dar peticiones_lote4 24 · pagos_con_ubicacion 3 · reglas_mesa 1 · retiros 1 · comisiones 1 · diario_habiles 1
select (select count(*) from public.peticiones where entrega = 'Lote 4 – 7 dic') as peticiones_lote4,
       (select count(*) from information_schema.columns where table_name = 'pagos' and column_name in ('lat', 'lng', 'precision_m')) as pagos_con_ubicacion,
       (select count(*) from pg_proc where proname = 'vencer_solicitudes') as reglas_mesa,
       (select count(*) from pg_proc where proname = 'resolver_retiro') as retiros,
       (select count(*) from information_schema.tables where table_name = 'comision_esquemas') as comisiones,
       (select count(*) from pg_proc where proname = 'pagos_vencidos') as diario_habiles;
