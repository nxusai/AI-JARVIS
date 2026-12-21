-- Sistema de crédito y cobranza · Importar la cartera del sistema anterior (NXUS AI)
-- Se corre DESPUÉS de 21_lote5.sql. Se puede volver a correr sin perder nada. No trae datos de clientes:
-- sólo prepara la base para que el dueño suba su Excel desde la pantalla «Importar datos».
--
-- Cómo queda un crédito que viene del sistema anterior:
--   · entra con lo que debe HOY (saldo), su fecha de inicio, su pago y su número de pagos;
--   · NO se registran pagos ni préstamos entregados: ese dinero se movió en el sistema anterior, así que las cajas
--     de asesores, gerentes y tesorería no cambian;
--   · queda marcado (origen «migrado» y su folio anterior) para no cargarlo dos veces y para no contarlo como
--     colocación ni como cliente nuevo en reportes y comisiones.

alter table public.creditos add column if not exists origen text;
alter table public.creditos add column if not exists folio_anterior text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'creditos_origen_check') then
    alter table public.creditos add constraint creditos_origen_check check (origen is null or origen = 'migrado');
  end if;
end $$;
create unique index if not exists creditos_folio_anterior_uk on public.creditos (folio_anterior) where folio_anterior is not null;

-- La cartera muestra de dónde viene el crédito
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
       vr.*,
       d.origen, d.folio_anterior
from d
join public.clientes cl on cl.id = d.cliente_id
join public.v_rutas vr on vr.ruta_id = cl.ruta_id;
grant select on public.v_cartera to authenticated;
revoke all on public.v_cartera from anon;

-- La bitácora no anota «Crédito desembolsado» por cada crédito migrado: la carga deja un solo renglón con el resumen
do $$
declare d text := pg_get_functiondef('public.registrar_bitacora'::regproc); n text;
begin
  if position('migrado' in d) > 0 then return; end if;
  n := regexp_replace(d, '(when ''creditos'' then\s+if tg_op <> ''INSERT'')( then return null; end if;)', '\1 or (r->>''origen'') = ''migrado''\2');
  if n = d then raise notice 'No encontré el renglón de créditos en la bitácora: se deja como está.'; return; end if;
  execute n;
end $$;

-- ---------------------------------------------------------------------------
-- Carga (o actualiza) la cartera de UNA ruta. p_filas es una lista de créditos:
--   folio, cliente, telefono, celular, colonia, direccion, fecha (AAAA-MM-DD), ultimo_pago, prestado, total, pago, pagos, saldo, frecuencia
-- Todo o nada: si una fila viene mal no se carga ninguna y el mensaje dice cuál.
-- Si el folio ya está cargado: se actualiza su saldo mientras no tenga pagos registrados aquí; si ya tiene, no se toca.
-- ---------------------------------------------------------------------------
create or replace function public.importar_cartera(p_ruta integer, p_filas jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  f jsonb; cr public.creditos; v_cliente integer; v_ruta text;
  v_folio text; v_nombre text; v_tel text; v_cel text; v_col text; v_dir text; v_frec text;
  v_fecha date; v_ult date; v_monto numeric; v_total numeric; v_cuota numeric; v_n integer; v_saldo numeric; v_pag integer;
  n_cli integer := 0; n_cre integer := 0; n_act integer := 0; n_igual integer := 0; n_pagos integer := 0; t_saldo numeric := 0;
  v_hoy date := (now() at time zone 'America/Mexico_City')::date;
begin
  if not public.es_administrador() then raise exception 'Sólo el dueño o dirección pueden importar cartera.'; end if;
  select nombre into v_ruta from public.rutas where id = p_ruta;
  if v_ruta is null then raise exception 'Esa ruta no existe: elige la ruta a la que va la cartera.'; end if;
  if p_filas is null or jsonb_typeof(p_filas) <> 'array' or jsonb_array_length(p_filas) = 0 then raise exception 'El archivo no trae créditos para cargar.'; end if;
  if jsonb_array_length(p_filas) > 2000 then raise exception 'Son demasiados créditos en una sola carga: sube la cartera ruta por ruta.'; end if;

  for f in select * from jsonb_array_elements(p_filas) loop
    v_folio := nullif(trim(coalesce(f->>'folio', '')), '');
    v_nombre := nullif(regexp_replace(trim(coalesce(f->>'cliente', '')), '\s+', ' ', 'g'), '');
    if v_folio is null then raise exception 'Hay una fila sin código de crédito (%).', left(coalesce(v_nombre, 'sin nombre'), 60); end if;
    if v_nombre is null or length(v_nombre) < 3 then raise exception 'El crédito % no trae el nombre del cliente.', left(v_folio, 30); end if;
    begin
      v_fecha := (f->>'fecha')::date; v_ult := nullif(f->>'ultimo_pago', '')::date;
      v_monto := (f->>'prestado')::numeric; v_total := (f->>'total')::numeric; v_cuota := (f->>'pago')::numeric;
      v_n := (f->>'pagos')::integer; v_saldo := round((f->>'saldo')::numeric, 2);
    exception when others then
      raise exception 'El crédito % trae una fecha o un número que no se pudo leer.', left(v_folio, 30);
    end;
    v_frec := lower(trim(coalesce(f->>'frecuencia', 'diario')));
    if v_frec not in ('diario', 'semanal', 'quincenal', 'mensual') then raise exception 'El crédito % trae una forma de pago que no existe aquí.', left(v_folio, 30); end if;
    if v_fecha is null or v_fecha > v_hoy or v_fecha < v_hoy - 1500 then raise exception 'El crédito % trae una fecha de inicio que no es válida.', left(v_folio, 30); end if;
    if v_monto is null or v_monto <= 0 or v_total is null or v_total < v_monto or v_cuota is null or v_cuota <= 0 or v_n is null or v_n <= 0 or v_n > 500 then
      raise exception 'El crédito % trae montos que no cuadran (prestado, total, pago o número de pagos).', left(v_folio, 30);
    end if;
    if abs(v_cuota * v_n - v_total) > greatest(1, v_total * 0.01) then raise exception 'En el crédito % el pago por el número de pagos no da el total.', left(v_folio, 30); end if;
    if v_saldo is null or v_saldo < 0 or v_saldo > v_total + 0.01 then raise exception 'El crédito % trae un saldo mayor que su total o negativo.', left(v_folio, 30); end if;
    v_saldo := least(v_saldo, v_total);
    v_pag := least(v_n, floor((v_total - v_saldo) / v_cuota + 0.0001))::integer;
    if v_total - v_saldo < 0.01 then v_ult := null; end if;
    if v_ult is not null and (v_ult < v_fecha or v_ult > v_hoy) then v_ult := null; end if;
    v_tel := nullif(regexp_replace(coalesce(f->>'telefono', ''), '\D', '', 'g'), '');
    v_cel := nullif(regexp_replace(coalesce(f->>'celular', ''), '\D', '', 'g'), '');
    v_col := nullif(regexp_replace(trim(coalesce(f->>'colonia', '')), '\s+', ' ', 'g'), '');
    v_dir := nullif(regexp_replace(trim(coalesce(f->>'direccion', '')), '\s+', ' ', 'g'), '');
    t_saldo := t_saldo + v_saldo;

    select * into cr from public.creditos where folio_anterior = v_folio for update;
    if cr.id is not null then
      if (select ruta_id from public.clientes where id = cr.cliente_id) <> p_ruta then
        raise exception 'El crédito % ya está cargado en otra ruta: revisa que el archivo sea el de esta ruta.', left(v_folio, 30);
      end if;
      if exists (select 1 from public.pagos where credito_id = cr.id) then n_pagos := n_pagos + 1;
      elsif cr.saldo is distinct from v_saldo or cr.ultimo_pago is distinct from v_ult then
        update public.creditos set saldo = v_saldo, cuotas_pagadas = v_pag, ultimo_pago = v_ult where id = cr.id;
        n_act := n_act + 1;
      else n_igual := n_igual + 1;
      end if;
      continue;
    end if;

    -- Un cliente con dos créditos en el archivo entra una sola vez (mismo nombre y mismo celular en la ruta)
    select c.id into v_cliente from public.clientes c
     where c.ruta_id = p_ruta and upper(c.nombre) = upper(v_nombre)
       and coalesce(c.celular, c.telefono, '') = coalesce(v_cel, v_tel, '')
       and exists (select 1 from public.creditos x where x.cliente_id = c.id and x.origen = 'migrado')
     order by c.id limit 1;
    if v_cliente is null then
      insert into public.clientes (codigo, nombre, ruta_id, colonia, telefono, celular, direccion, observaciones)
      values ('C-' || lpad(nextval('public.clientes_id_seq')::text, 5, '0'), v_nombre, p_ruta, v_col, coalesce(v_tel, v_cel), coalesce(v_cel, v_tel), v_dir,
              'Viene del sistema anterior (crédito ' || v_folio || ').')
      returning id into v_cliente;
      n_cli := n_cli + 1;
    end if;
    insert into public.creditos (cliente_id, monto, total_pagar, cuota, frecuencia, num_cuotas, fecha_inicio, cuotas_pagadas, saldo, ultimo_pago,
                                 tipo, descuento_renovacion, entregado, seguro, creado_por, origen, folio_anterior)
    values (v_cliente, v_monto, v_total, v_cuota, v_frec, v_n, v_fecha, v_pag, v_saldo, v_ult, 'nuevo', 0, 0, 0, auth.uid(), 'migrado', v_folio);
    n_cre := n_cre + 1;
  end loop;

  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Cartera importada', 'creditos', p_ruta::text,
          'Ruta ' || v_ruta || ' · ' || n_cre || ' créditos nuevos de ' || n_cli || ' clientes · ' || n_act || ' saldos actualizados · '
          || n_igual || ' sin cambio · ' || n_pagos || ' ya con pagos aquí · saldo del archivo ' || to_char(t_saldo, 'FM$999,999,990.00'));
  return jsonb_build_object('clientes', n_cli, 'creditos', n_cre, 'actualizados', n_act, 'sin_cambio', n_igual, 'con_pagos', n_pagos, 'saldo', t_saldo);
end $$;
revoke all on function public.importar_cartera(integer, jsonb) from public, anon;
grant execute on function public.importar_cartera(integer, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Deshace la carga de una ruta (por si se subió el archivo equivocado). Sólo quita créditos migrados que nadie ha
-- tocado todavía: sin pagos, sin gestiones y sin renovación o solicitud encima. Los demás se quedan.
-- ---------------------------------------------------------------------------
create or replace function public.deshacer_importacion(p_ruta integer) returns jsonb
language plpgsql security definer set search_path = public as $$
declare n_cre integer; n_cli integer; n_queda integer; v_ruta text;
begin
  if not public.es_administrador() then raise exception 'Sólo el dueño o dirección pueden deshacer una carga.'; end if;
  select nombre into v_ruta from public.rutas where id = p_ruta;
  if v_ruta is null then raise exception 'Esa ruta no existe.'; end if;
  create temp table _quitar on commit drop as
    select c.id, c.cliente_id from public.creditos c join public.clientes cl on cl.id = c.cliente_id
     where cl.ruta_id = p_ruta and c.origen = 'migrado'
       and not exists (select 1 from public.pagos p where p.credito_id = c.id)
       and not exists (select 1 from public.gestiones g where g.credito_id = c.id)
       and not exists (select 1 from public.creditos x where x.credito_anterior_id = c.id)
       and not exists (select 1 from public.solicitudes s where s.credito_anterior_id = c.id or s.credito_id = c.id);
  delete from public.creditos where id in (select id from _quitar);
  get diagnostics n_cre = row_count;
  delete from public.clientes cl
   where cl.id in (select cliente_id from _quitar) and cl.observaciones like 'Viene del sistema anterior (crédito %'
     and not exists (select 1 from public.creditos c where c.cliente_id = cl.id)
     and not exists (select 1 from public.solicitudes s where s.cliente_id = cl.id)
     and not exists (select 1 from public.documentos d where d.tipo = 'cliente' and d.entidad_id = cl.id);
  get diagnostics n_cli = row_count;
  select count(*) into n_queda from public.creditos c join public.clientes cl on cl.id = c.cliente_id where cl.ruta_id = p_ruta and c.origen = 'migrado';
  drop table _quitar;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Carga de cartera deshecha', 'creditos', p_ruta::text,
          'Ruta ' || v_ruta || ' · se quitaron ' || n_cre || ' créditos y ' || n_cli || ' clientes · se quedan ' || n_queda || ' que ya tienen movimientos');
  return jsonb_build_object('creditos', n_cre, 'clientes', n_cli, 'quedan', n_queda);
end $$;
revoke all on function public.deshacer_importacion(integer) from public, anon;
grant execute on function public.deshacer_importacion(integer) to authenticated;

-- Verificación: debe dar columnas 2 · funciones 2 · vista 2 · bitacora 1
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'creditos' and column_name in ('origen', 'folio_anterior')) as columnas,
       (select count(*) from pg_proc where proname in ('importar_cartera', 'deshacer_importacion')) as funciones,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'v_cartera' and column_name in ('origen', 'folio_anterior')) as vista,
       (select count(*) from pg_proc where proname = 'registrar_bitacora' and prosrc like '%migrado%') as bitacora,
       (select count(*) from public.creditos where origen = 'migrado') as creditos_migrados;
