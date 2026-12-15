-- Sistema de crédito y cobranza · Lote 5 (peticiones P-048 a P-070 y las regresadas P-013, P-037, P-040, P-043) (NXUS AI)
-- Se corre DESPUÉS de 18_lote4.sql. Se puede volver a correr sin perder nada.

-- ---------------------------------------------------------------------------
-- P-043, P-054, P-057, P-058, P-065 · Tesorería con caja propia
--   El dinero va: Nexus Capital MX → Tesorería → Gerentes → Asesores → Clientes.
--   «empresa» es Nexus Capital MX (ya no hay que dar de alta cuentas de banco) y «tesoreria» es la caja de Tesorería.
-- ---------------------------------------------------------------------------
do $$
declare k record;
begin
  for k in select conname from pg_constraint where conrelid = 'public.movimientos_tesoreria'::regclass and contype = 'c'
              and (pg_get_constraintdef(oid) like '%caja_origen ~%' or pg_get_constraintdef(oid) like '%caja_destino ~%') loop
    execute format('alter table public.movimientos_tesoreria drop constraint %I', k.conname);
  end loop;
  for k in select conname from pg_constraint where conrelid = 'public.retiros_utilidad'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%origen%' loop
    execute format('alter table public.retiros_utilidad drop constraint %I', k.conname);
  end loop;
end $$;

-- Lo que estuviera registrado en una «cuenta de banco» pasa a Nexus Capital MX
delete from public.movimientos_tesoreria where caja_origen like 'banco:%' and caja_destino like 'banco:%';
update public.movimientos_tesoreria set caja_origen = 'empresa' where caja_origen like 'banco:%';
update public.movimientos_tesoreria set caja_destino = 'empresa' where caja_destino like 'banco:%';
update public.retiros_utilidad set origen = 'empresa' where origen like 'banco:%';

alter table public.movimientos_tesoreria add constraint mov_caja_origen_ok
  check (caja_origen ~ '^(ruta|gerencia|oficina):[0-9]+$|^(externo|empresa|tesoreria)$');
alter table public.movimientos_tesoreria add constraint mov_caja_destino_ok
  check (caja_destino ~ '^(ruta|gerencia|oficina):[0-9]+$|^(externo|empresa|tesoreria)$');
alter table public.retiros_utilidad add constraint retiros_origen_ok check (origen = 'empresa');
alter table public.retiros_utilidad alter column origen set default 'empresa';

create or replace function public.mis_cajas() returns setof text
language sql stable security definer set search_path = public as $$
  with a as (select unnest(string_to_array(public.mi_ambito(), ',')) as amb)
  select 'ruta:' || r.id from public.rutas r
    join public.oficinas o on o.id = r.oficina_id join public.gerencias g on g.id = o.gerencia_id join public.zonas z on z.id = g.zona_id, a
    where a.amb in ('empresa', 'region:' || z.region_id, 'zona:' || z.id, 'gerencia:' || g.id, 'oficina:' || o.id, 'ruta:' || r.id)
  union
  select 'oficina:' || o.id from public.oficinas o
    join public.gerencias g on g.id = o.gerencia_id join public.zonas z on z.id = g.zona_id, a
    where a.amb in ('empresa', 'region:' || z.region_id, 'zona:' || z.id, 'gerencia:' || g.id, 'oficina:' || o.id)
  union
  select 'gerencia:' || g.id from public.gerencias g join public.zonas z on z.id = g.zona_id, a
    where a.amb in ('empresa', 'region:' || z.region_id, 'zona:' || z.id, 'gerencia:' || g.id)
  union
  select x from a, unnest(array['empresa', 'tesoreria']) x where a.amb = 'empresa';
$$;

-- Quién registra qué:
--  · Administradores: cualquier movimiento; sacar dinero de Nexus Capital MX hacia fuera, sólo el dueño.
--  · Tesorería: recibe el excedente de los gerentes, les manda dinero y regresa dinero a Nexus Capital MX.
--  · Gastos: salen de la caja de un gerente o de la caja de Tesorería.
drop policy if exists alta_admin on public.movimientos_tesoreria;
create policy alta_admin on public.movimientos_tesoreria for insert to authenticated
  with check (public.es_administrador()
    and (not (caja_origen = 'empresa' and caja_destino = 'externo') or public.mi_rol() in ('dueno', 'soporte')));
drop policy if exists alta_tesoreria on public.movimientos_tesoreria;
create policy alta_tesoreria on public.movimientos_tesoreria for insert to authenticated
  with check (public.tiene_permiso('tesoreria_excedente') and tipo = 'traslado'
    and ((caja_origen like 'gerencia:%' and caja_destino = 'tesoreria')
      or (caja_origen = 'tesoreria' and caja_destino like 'gerencia:%')
      or (caja_origen = 'tesoreria' and caja_destino = 'empresa')));
drop policy if exists alta_gastos_ruta on public.movimientos_tesoreria;
create policy alta_gastos_ruta on public.movimientos_tesoreria for insert to authenticated
  with check (public.tiene_permiso('registrar_gastos') and tipo = 'egreso' and caja_destino = 'externo'
    and (caja_origen like 'gerencia:%' or caja_origen = 'tesoreria') and caja_origen in (select public.mis_cajas()));

-- El retiro de utilidad sale de Nexus Capital MX y sólo con la autorización del dueño (igual que antes)
create or replace function public.retiro_solo_dueno() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and coalesce(public.mi_rol(), '') not in ('dueno', 'soporte')
     and ((new.tipo = 'retiro' and new.caja_destino = 'externo') or (new.caja_origen = 'empresa' and new.caja_destino = 'externo')) then
    raise exception 'Un retiro de utilidad necesita la autorización del dueño: solicítalo desde Tesorería.';
  end if;
  return new;
end $$;

-- ---------------------------------------------------------------------------
-- P-060 · Lo que se captura hoy se entrega a partir de mañana (créditos nuevos y renovaciones)
-- ---------------------------------------------------------------------------
insert into public.parametros (clave, valor, descripcion) values
  ('entrega_dias', 1, 'Días que deben pasar entre capturar una solicitud y entregar el crédito (1 = se entrega a partir de mañana; 0 = el mismo día)')
on conflict (clave) do nothing;

-- Momento exacto en que se capturó la solicitud (la fecha «creada» no trae hora). Lo pone la base, no la pantalla.
alter table public.solicitudes add column if not exists capturada timestamptz;
update public.solicitudes set capturada = (creada::timestamp + interval '12 hours') at time zone 'America/Mexico_City' where capturada is null;
alter table public.solicitudes alter column capturada set default now();
create or replace function public.solicitud_capturada() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null or new.capturada is null then new.capturada := now(); end if;
  return new;
end $$;
drop trigger if exists solicitud_capturada on public.solicitudes;
create trigger solicitud_capturada before insert on public.solicitudes
  for each row execute function public.solicitud_capturada();

create or replace function public.entrega_dia_siguiente() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_dias integer := coalesce(public.param('entrega_dias'), 1)::int;
        v_cap date := coalesce((new.capturada at time zone 'America/Mexico_City')::date, new.creada);
        v_desde date := v_cap + v_dias;
begin
  if new.estado = 'desembolsada' and old.estado is distinct from 'desembolsada' and auth.uid() is not null and v_dias > 0
     and (now() at time zone 'America/Mexico_City')::date < v_desde then
    raise exception 'Esta solicitud se capturó el %: el crédito se entrega a partir del %.', to_char(v_cap, 'DD/MM'), to_char(v_desde, 'DD/MM');
  end if;
  return new;
end $$;
drop trigger if exists entrega_dia_siguiente on public.solicitudes;
create trigger entrega_dia_siguiente before update of estado on public.solicitudes
  for each row execute function public.entrega_dia_siguiente();

-- Horas transcurridas sin contar sábado ni domingo (hora de México)
create or replace function public.horas_habiles(p_desde timestamptz, p_hasta timestamptz) returns numeric
language sql stable as $$
  select coalesce(sum(extract(epoch from least(d + interval '1 day', h) - greatest(d, i)) / 3600.0), 0)::numeric
    from (select p_desde at time zone 'America/Mexico_City' as i, p_hasta at time zone 'America/Mexico_City' as h) x,
         generate_series(date_trunc('day', x.i), date_trunc('day', x.h), interval '1 day') d
   where x.h > x.i and extract(isodow from d) < 6;
$$;

-- Como la entrega es al día siguiente, las 36 horas de una solicitud autorizada no cuentan sábado ni domingo
create or replace function public.vencer_solicitudes() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; k integer;
begin
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: más de 24 horas en mesa sin resolver', revisado = now()
   where estado = 'revision' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: renovación con excepción sin resolver en 12 horas', revisado = now()
   where estado = 'excepcion' and estado_desde < now() - interval '12 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'vencida', motivo = 'Vencida: no se desembolsó en 36 horas después de autorizada'
   where estado = 'autorizada' and estado_desde < now() - interval '36 hours' and public.horas_habiles(estado_desde, now()) > 36; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por falta de corrección: pasaron 24 horas', revisado = now()
   where estado = 'observada' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'archivada', motivo = 'Archivada: borrador sin enviar en 48 horas'
   where estado = 'borrador' and estado_desde < now() - interval '48 hours'; get diagnostics k = row_count; n := n + k;
  return n;
end $$;

-- ---------------------------------------------------------------------------
-- P-061 · Aviso a mesa de control: pagos adelantados para llegar al porcentaje de renovación
--   Si en los 3 días antes de mandar la renovación (o ese mismo día) el crédito recibió más de un pago
--   en un mismo día, la solicitud lleva un aviso con el monto y cuánto llevaría pagado sin ese adelanto.
-- ---------------------------------------------------------------------------
alter table public.solicitudes add column if not exists aviso_pagos text;

create or replace function public.aviso_pagos_adelantados() returns trigger
language plpgsql security definer set search_path = public as $$
declare c public.creditos; v_hoy date := public.fecha_operativa(); v_extra numeric := 0; v_dias text; v_sin numeric;
        v_pct numeric := coalesce(public.param('renovacion_pct'), 80);
begin
  if new.estado <> 'revision' or (tg_op = 'UPDATE' and old.estado = 'revision') then return new; end if;
  new.aviso_pagos := null;
  if new.tipo <> 'renovacion' or new.credito_anterior_id is null then return new; end if;
  select * into c from public.creditos where id = new.credito_anterior_id;
  if c.id is null or coalesce(c.cuota, 0) <= 0 then return new; end if;
  select coalesce(sum(greatest(0, d.total - c.cuota)), 0),
         string_agg(to_char(d.fecha, 'DD/MM') || ': ' || to_char(d.total, 'FM$999,999,990') || ' (' || d.n || case when d.n = 1 then ' pago' else ' pagos' end || ')', ' · ' order by d.fecha)
           filter (where d.total > c.cuota + 0.01)
    into v_extra, v_dias
    from (select p.fecha, sum(p.monto) as total, count(*) as n from public.pagos p
           where p.credito_id = c.id and p.tipo = 'cuota' and p.fecha between v_hoy - 3 and v_hoy group by p.fecha) d;
  if v_extra > 0.01 then
    v_sin := round((c.total_pagar - c.saldo - v_extra) / nullif(c.total_pagar, 0) * 100, 1);
    new.aviso_pagos := 'Pagos adelantados antes de renovar · ' || v_dias || ' · su pago normal es de ' || to_char(c.cuota, 'FM$999,999,990')
      || '. Sin el adelanto llevaría ' || v_sin || ' % pagado' || case when v_sin < v_pct then ' y NO alcanzaría el ' || v_pct || ' % para renovar.' else '.' end;
  end if;
  return new;
end $$;
drop trigger if exists aviso_pagos_adelantados on public.solicitudes;
create trigger aviso_pagos_adelantados before insert or update of estado on public.solicitudes
  for each row execute function public.aviso_pagos_adelantados();

-- ---------------------------------------------------------------------------
-- P-037 · En renovación y recompra se cargan también las fotos de domicilio, negocio y mercancía y el video
--   del negocio del crédito anterior. Se pueden sustituir por uno nuevo: el anterior se queda en el expediente
--   del crédito anterior.
-- ---------------------------------------------------------------------------
create or replace function public.reusar_documentos_solicitud() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_cliente integer;
  v_dias integer := coalesce(public.param('comprobante_vigencia_dias'), 90)::int;
begin
  if new.credito_anterior_id is null then return new; end if;
  select cliente_id into v_cliente from public.creditos where id = new.credito_anterior_id;
  v_cliente := coalesce(v_cliente, new.cliente_id);
  if v_cliente is null then return new; end if;

  insert into public.documentos (tipo, entidad_id, categoria, nombre, path, mime, tamano, subido_por, creado, es_demo, origen_id)
  select distinct on (d.categoria)
         'solicitud', new.id, d.categoria, d.nombre, d.path, d.mime, d.tamano, d.subido_por, d.creado, new.es_demo, coalesce(d.origen_id, d.id)
    from public.documentos d
   where d.categoria in ('Foto del cliente', 'INE (frente)', 'INE (reverso)', 'Comprobante de domicilio', 'Fotos de mercancía',
                         'Domicilio (frente)', 'Domicilio (lado derecho)', 'Domicilio (lado izquierdo)',
                         'Negocio (frente)', 'Negocio (lado derecho)', 'Negocio (lado izquierdo)', 'Negocio interior 1', 'Negocio interior 2',
                         'Video del negocio (15 s)')
     and (d.categoria <> 'Comprobante de domicilio' or d.creado >= now() - make_interval(days => v_dias))
     and (d.mime like 'image/%' or d.mime = 'application/pdf' or d.mime like 'video/%')
     and ((d.tipo = 'cliente' and d.entidad_id = v_cliente)
       or (d.tipo = 'credito' and d.entidad_id in (select id from public.creditos where cliente_id = v_cliente))
       or (d.tipo = 'solicitud' and d.entidad_id <> new.id and d.entidad_id in (
             select x.id from public.solicitudes x
              where x.cliente_id = v_cliente
                 or x.id in (select solicitud_id from public.creditos where cliente_id = v_cliente and solicitud_id is not null)
                 or x.credito_anterior_id in (select id from public.creditos where cliente_id = v_cliente))))
     and not exists (select 1 from public.documentos y where y.tipo = 'solicitud' and y.entidad_id = new.id and y.categoria = d.categoria)
   order by d.categoria, d.creado desc
  on conflict do nothing;
  return new;
end $$;
revoke all on function public.reusar_documentos_solicitud() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- P-062, P-063, P-070 · Proyecciones por ruta: el gerente las llena (cobranza, colocación y normalidad),
--   el zonal las revisa y autoriza; mientras no estén autorizadas el gerente las puede corregir.
--   El cumplimiento ya no se captura: sale solo de lo que el sistema registró ese día.
-- ---------------------------------------------------------------------------
create table if not exists public.proyecciones_ruta (
  id bigint generated always as identity primary key,
  fecha date not null,
  ruta_id smallint not null references public.rutas (id) on delete cascade,
  meta_cobro numeric(14, 2) check (meta_cobro is null or meta_cobro >= 0),
  meta_colocacion numeric(14, 2) check (meta_colocacion is null or meta_colocacion >= 0),
  meta_normalidad numeric(5, 2) check (meta_normalidad is null or meta_normalidad between 0 and 100),
  estado text not null default 'capturada' check (estado in ('capturada', 'autorizada', 'regresada')),
  capturado_por uuid default auth.uid(),
  capturado timestamptz not null default now(),
  autorizado_por uuid,
  autorizado timestamptz,
  nota text check (nota is null or length(nota) <= 500),
  unique (fecha, ruta_id)
);
alter table public.proyecciones_ruta enable row level security;
drop policy if exists leer on public.proyecciones_ruta;
create policy leer on public.proyecciones_ruta for select to authenticated using (ruta_id in (select public.mis_rutas()));
grant select on public.proyecciones_ruta to authenticated;
revoke all on public.proyecciones_ruta from anon;

-- Guarda la proyección de una ruta (gerente, o el zonal si falta el gerente). Autorizada ya no la cambia el gerente.
create or replace function public.guardar_proyeccion(p_fecha date, p_ruta integer, p_cobro numeric, p_colocacion numeric, p_normalidad numeric) returns text
language plpgsql security definer set search_path = public as $$
declare x public.proyecciones_ruta; v_rol text := coalesce(public.mi_rol(), ''); v_jefe boolean := v_rol in ('zonal', 'regional', 'direccion', 'dueno', 'soporte');
        v_nombre text := (select nombre from public.rutas where id = p_ruta);
begin
  if not public.tiene_permiso('capturar_proyecciones') or p_ruta not in (select public.mis_rutas()) then
    raise exception 'Tu cargo no puede capturar la proyección de esa ruta.';
  end if;
  if p_fecha < (now() at time zone 'America/Mexico_City')::date and not v_jefe then raise exception 'Ya no se puede cambiar la proyección de un día que pasó.'; end if;
  select * into x from public.proyecciones_ruta where fecha = p_fecha and ruta_id = p_ruta for update;
  if x.estado = 'autorizada' and not v_jefe then raise exception 'Esa proyección ya la autorizó el zonal: pídele que la regrese si hay que corregirla.'; end if;
  insert into public.proyecciones_ruta (fecha, ruta_id, meta_cobro, meta_colocacion, meta_normalidad, estado, capturado_por, capturado, autorizado_por, autorizado, nota)
  values (p_fecha, p_ruta, p_cobro, p_colocacion, p_normalidad, 'capturada', auth.uid(), now(), null, null, null)
  on conflict (fecha, ruta_id) do update
    set meta_cobro = excluded.meta_cobro, meta_colocacion = excluded.meta_colocacion, meta_normalidad = excluded.meta_normalidad,
        estado = 'capturada', capturado_por = auth.uid(), capturado = now(), autorizado_por = null, autorizado = null;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Proyección capturada', 'proyecciones_ruta', p_ruta::text, coalesce(v_nombre, 'Ruta ' || p_ruta) || ' · ' || to_char(p_fecha, 'DD/MM/YYYY')
    || ' · cobranza ' || coalesce(to_char(p_cobro, 'FM$999,999,990'), '—') || ' · colocación ' || coalesce(to_char(p_colocacion, 'FM$999,999,990'), '—')
    || ' · normalidad ' || coalesce(p_normalidad::text || ' %', '—'));
  return 'capturada';
end $$;
revoke all on function public.guardar_proyeccion(date, integer, numeric, numeric, numeric) from public, anon;
grant execute on function public.guardar_proyeccion(date, integer, numeric, numeric, numeric) to authenticated;

-- Varias rutas de una vez (la pantalla manda toda la gerencia junta)
create or replace function public.guardar_proyecciones(p_fecha date, p_filas jsonb) returns integer
language plpgsql set search_path = public as $$
declare f jsonb; n integer := 0;
begin
  for f in select * from jsonb_array_elements(coalesce(p_filas, '[]'::jsonb)) loop
    perform public.guardar_proyeccion(p_fecha, (f->>'ruta')::integer, nullif(f->>'cobro', '')::numeric, nullif(f->>'colocacion', '')::numeric, nullif(f->>'normalidad', '')::numeric);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke all on function public.guardar_proyecciones(date, jsonb) from public, anon;
grant execute on function public.guardar_proyecciones(date, jsonb) to authenticated;

-- El zonal (o su jefe) autoriza o regresa las proyecciones de una gerencia para un día
create or replace function public.autorizar_proyecciones(p_fecha date, p_gerencia integer, p_ok boolean, p_nota text default null) returns integer
language plpgsql security definer set search_path = public as $$
declare n integer; v_nombre text := (select nombre from public.gerencias where id = p_gerencia);
begin
  if coalesce(public.mi_rol(), '') not in ('zonal', 'regional', 'direccion', 'dueno', 'soporte') then
    raise exception 'Las proyecciones las autoriza el gerente zonal.';
  end if;
  if not p_ok and length(trim(coalesce(p_nota, ''))) < 3 then raise exception 'Escribe qué hay que corregir.'; end if;
  update public.proyecciones_ruta p
     set estado = case when p_ok then 'autorizada' else 'regresada' end, autorizado_por = auth.uid(), autorizado = now(), nota = nullif(trim(coalesce(p_nota, '')), '')
   where p.fecha = p_fecha and p.ruta_id in (select public.mis_rutas())
     and p.ruta_id in (select r.id from public.rutas r join public.oficinas o on o.id = r.oficina_id where o.gerencia_id = p_gerencia)
     and p.estado <> case when p_ok then 'autorizada' else 'regresada' end;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'No hay proyecciones de esa gerencia por %.', case when p_ok then 'autorizar' else 'regresar' end; end if;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), case when p_ok then 'Proyecciones autorizadas' else 'Proyecciones regresadas' end, 'proyecciones_ruta', p_gerencia::text,
    coalesce(v_nombre, 'Gerencia ' || p_gerencia) || ' · ' || to_char(p_fecha, 'DD/MM/YYYY') || ' · ' || n || ' ruta(s)' || coalesce(' · ' || nullif(trim(coalesce(p_nota, '')), ''), ''));
  return n;
end $$;
revoke all on function public.autorizar_proyecciones(date, integer, boolean, text) from public, anon;
grant execute on function public.autorizar_proyecciones(date, integer, boolean, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Peticiones del dueño atendidas en este lote: quedan «Listas» con su respuesta para que él confirme.
-- No se borra ninguna; sólo se marcan las que siguen abiertas.
-- ---------------------------------------------------------------------------
drop table if exists _resp5;
create temp table _resp5 (id bigint primary key, respuesta text);
insert into _resp5 values
(13, '«Revertir desembolso» ahora está en dos lugares: 1) Solicitudes → «Historial de desembolsadas» → abres la solicitud → botón «Revertir desembolso»; 2) ficha del cliente → tocas el crédito → «Revertir desembolso». Al revertir, el dinero entregado regresa a la caja del gerente, se quitan los gastos administrativos y, si era renovación, el crédito anterior vuelve a deber lo que debía y el cliente queda como estaba antes de renovar. Si el crédito ya tiene pagos, el sistema avisa que primero hay que cancelarlos. Se probó completo.'),
(37, 'En renovación y recompra ahora también se cargan solas del crédito anterior las fotos de mercancía, las del domicilio, las del negocio y el video del negocio (además de la foto del cliente, la INE y el comprobante). Cada una tiene «Actualizar» o «Grabar video»: lo nuevo se agrega y lo anterior se queda en el expediente, no se borra.'),
(40, 'Confirmado por ti en la petición P-049: el Expediente PDF ya se descarga en iPhone. Se cierra.'),
(43, 'Tesorería: el flujo muestra siempre los cinco pasos, cada uno con su saldo: Nexus Capital MX → Tesorería → Gerentes → Asesores → Clientes (antes Nexus Capital y Tesorería sólo salían con «Toda la empresa» y Tesorería no tenía caja propia). El flujo de la pantalla Cajas también termina en Tesorería → Nexus Capital MX. Ya no dice «banco» en ningún lado.'),
(48, 'Reportes: «A la medida» ahora se llama «Reporte general». El de totales, que se llamaba «General», ahora es «Resumen».'),
(49, 'Recibido: queda confirmado que el PDF se descarga en iPhone.'),
(50, 'Se borró todo lo que estaba cargado de ejemplo (clientes, créditos, pagos, solicitudes y movimientos de dinero) para empezar la operación real. Tus peticiones se conservan.'),
(51, 'Reportes → «Estructura y responsables»: cada ruta con su región y gerente regional, su zona y gerente zonal, su gerencia y gerente, y su asesor, con clientes y cartera por cobrar; se descarga en Excel. También se ve en Administración → Estructura.'),
(52, 'El ámbito ahora va en escalafón: primero las regiones; al tocar una región se ve esa región y se despliegan sus zonas; al tocar una zona, sus gerencias; al tocar una gerencia, sus rutas. Cada nivel dice quién es su responsable.'),
(53, 'Tesorería ahora abre en «Hoy»: el balance de caja es el del día (caja al empezar el día → caja en este momento). Con los botones Hoy, Semana, Mes y Año, o con Desde / Hasta, ves otras fechas.'),
(54, 'El flujo queda Nexus Capital MX → Tesorería → Gerentes → Asesores → Clientes, en Tesorería y en Cajas. Se eliminó «bancos» de todo el sistema.'),
(55, 'Tesorería tiene un solo botón: «Registrar movimiento de caja». Primero eliges Ingreso o Egreso, luego el movimiento (inversión de capital, Nexus Capital manda a Tesorería, excedente de gerente, enviar dinero a un gerente, gasto…) y al final sus datos. El retiro de utilidades sólo lo haces tú directo; los demás lo solicitan y no sale hasta que lo autorices.'),
(56, 'Tesorería ya trabaja por rango de fechas: Desde / Hasta, con atajos Hoy, Semana, Mes y Año. Aplica al flujo, al balance, a la utilidad y a los movimientos.'),
(57, 'El excedente de un gerente pasa directo a la caja de Tesorería como traslado, con el concepto «Excedente de cajas de gerente» (Registrar movimiento de caja → Ingreso).'),
(58, 'Nueva tarjeta «Saldo Tesorería»: Tesorería ya tiene su propia caja y se ve cuánto trae.'),
(59, 'Se quitó «Valor cartera total». Ahora están la tarjeta «Saldo Tesorería» y la de «Saldo total», que suma Nexus Capital + Tesorería + gerentes + asesores.'),
(60, 'Lo que se captura hoy se entrega a partir de mañana, créditos nuevos y renovaciones, aunque mesa de control ya lo haya autorizado: el botón de desembolsar dice «Se entrega desde el …» y el sistema no deja entregarlo antes. En renovación, el crédito anterior no se liquida hasta el momento de entregar. Como la entrega es al día siguiente, las 36 horas de una solicitud autorizada ya no cuentan sábado ni domingo.'),
(61, 'Cuando se manda una renovación y el crédito recibió más de un pago en un mismo día (ese día o los 3 anteriores), mesa de control ve el aviso «⚠ Pagos adelantados» en la bandeja y, al abrir la solicitud, qué día fue, cuánto se pagó y cuánto llevaría pagado sin ese adelanto (y si no alcanzaría el porcentaje para renovar).'),
(62, 'Proyecciones: ahora también se captura la normalidad proyectada, por ruta, y se compara con la normalidad real del día.'),
(63, 'Proyecciones por ruta: el gerente llena cobranza, colocación y normalidad de cada ruta y quedan «Por autorizar»; el gerente zonal las autoriza o las regresa con una nota; mientras no estén autorizadas el gerente las puede corregir; si falta el gerente, el zonal también las puede llenar. Todo queda en la bitácora.'),
(64, 'Los movimientos de Tesorería se buscan por rango de fechas. Se quitaron los botones por tipo y quedó un solo selector pequeño (Todos, Traslados, Gastos…).'),
(65, 'Ya no existe «cuenta bancaria» ni hay que darla de alta: la caja de la empresa es «Nexus Capital MX» y viene lista desde el inicio.'),
(66, 'Inicio, Normalidad, Tesorería, Cajas y Proyecciones usan el mismo control de fechas: Desde / Hasta, con atajos Hoy, Semana, Mes y Año. Reportes y Bitácora ya lo tenían.'),
(67, 'Cajas: reporte del día en curso. Debajo de cada asesor dice «Cobrado $»; en cada gerente, el total cobrado y «Colocado $» con la suma de lo que colocaron sus asesores (sale de la caja del gerente), y arriba los totales. Abajo está la «Bitácora de traslados automáticos»: lo que cada asesor le pasó a su gerente en el cierre de las 18:00, día por día, con rango de fechas y Excel.'),
(68, 'Es la cartera por cobrar de ese nivel: lo que deben hoy sus clientes. Ahora dice «Por cobrar $…» y viene explicado en la nota de arriba.'),
(69, 'Los ámbitos ya salen en orden: primero las regiones; al presionar una se despliegan sus zonas, luego sus gerencias y luego sus rutas, cada una con el nombre de su responsable.'),
(70, 'El cumplimiento ya no se captura: el sistema lo llena solo con lo cobrado y lo colocado en el día y da los porcentajes. Durante el día va «al momento» y queda fijo con el cierre de las 18:00.');
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 5 – 15 dic'
  from _resp5 r
 where p.id = r.id and p.estado = 'nueva';
drop table if exists _resp5;

-- Verificación: debe dar peticiones_lote5 27 · peticiones_abiertas 0 · cajas_viejas 0 · reglas 4 · proyecciones 3 · columnas 2
select (select count(*) from public.peticiones where entrega = 'Lote 5 – 15 dic') as peticiones_lote5,
       (select count(*) from public.peticiones where estado = 'nueva') as peticiones_abiertas,
       (select count(*) from public.peticiones) as peticiones_total,
       (select count(*) from public.movimientos_tesoreria where caja_origen like 'banco:%' or caja_destino like 'banco:%') as cajas_viejas,
       (select count(*) from pg_trigger where tgname in ('entrega_dia_siguiente', 'aviso_pagos_adelantados', 'solicitud_capturada') and not tgisinternal)
         + (select count(*) from pg_proc where proname = 'horas_habiles') as reglas,
       (select count(*) from pg_proc where proname in ('guardar_proyeccion', 'guardar_proyecciones', 'autorizar_proyecciones')) as proyecciones,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'solicitudes' and column_name in ('aviso_pagos', 'capturada')) as columnas;
