-- Sistema de crédito y cobranza · ¿Qué día falta por registrar? (NXUS AI)
-- SÓLO LEE: no cambia ni borra nada. Sale una sola tabla: seccion · dia_o_credito · ruta · detalle
--   1. Por día y por ruta (desde el 21 de diciembre): cuántos créditos diarios tenían pago ese día y a cuántos se les registró.
--   2. La ruta del crédito #99, crédito por crédito: con cuántos pagos llegó, qué se le ha registrado y qué días no tiene pago.
--   3. Pagos cancelados desde el 22 de diciembre.
--   4. Créditos cuya cuenta de pagos no cuadra con su saldo.
with cr as (
  select c.id, c.cuota, c.num_cuotas, c.total_pagar, c.saldo, c.cuotas_pagadas, c.frecuencia, c.fecha_inicio, c.origen, left(cl.nombre, 30) as cliente,
         cl.ruta_id, coalesce(r.nombre, '') as ruta
    from public.creditos c join public.clientes cl on cl.id = c.cliente_id left join public.rutas r on r.id = cl.ruta_id
), pg as (
  select p.id, p.credito_id, p.fecha, p.monto, p.creado at time zone 'America/Mexico_City' as hora from public.pagos p where p.tipo = 'cuota'
), dias as (
  select g::date as dia from generate_series(date '2026-12-21', (now() at time zone 'America/Mexico_City')::date, interval '1 day') g
), porcred as (
  -- saldo con el que amaneció cada crédito ese día: sólo cuentan los que todavía debían
  select d.dia, cr.id, cr.ruta, extract(isodow from d.dia) as ds,
         cr.saldo + coalesce((select sum(x.monto) from pg x where x.credito_id = cr.id and x.fecha >= d.dia), 0) as amanecio,
         coalesce((select sum(x.monto) from pg x where x.credito_id = cr.id and x.fecha = d.dia), 0) as pago
    from dias d join cr on cr.fecha_inicio < d.dia and cr.frecuencia = 'diario'
), filas as (
  select '1 · Por día y ruta' as seccion, 1 as o1, to_char(z.dia, 'YYYYMMDD') || z.ruta as o2,
         (array['lun','mar','mié','jue','vie','sáb','dom'])[z.ds::int] || ' ' || to_char(z.dia, 'DD/MM') as dia_o_credito, z.ruta,
         count(*) filter (where z.pago > 0) || ' de ' || count(*) || ' con pago · $' || sum(z.pago) || coalesce(' · capturados de '
           || (select to_char(min(x.hora), 'DD/MM HH24:MI') || ' a ' || to_char(max(x.hora), 'DD/MM HH24:MI') from pg x join cr k on k.id = x.credito_id where x.fecha = z.dia and k.ruta = z.ruta), '') as detalle
    from porcred z where z.amanecio > 0.5
   group by z.dia, z.ds, z.ruta having max(z.ds) < 6 or sum(z.pago) > 0
  union all
  select '2 · Ruta del crédito #99', 2, lpad(cr.id::text, 6, '0'), '#' || cr.id || ' ' || cr.cliente, cr.ruta,
         'inicio ' || to_char(cr.fecha_inicio, 'DD/MM') || ' · lleva ' || cr.cuotas_pagadas || ' de ' || cr.num_cuotas || ' · pago $' || cr.cuota || ' · saldo $' || cr.saldo
           || ' · llegó con ' || floor((cr.total_pagar - cr.saldo - coalesce((select sum(x.monto) from pg x where x.credito_id = cr.id), 0)) / cr.cuota + 0.0001) || ' pagos'
           || ' · registrados: ' || coalesce((select string_agg(to_char(x.fecha, 'DD/MM') || ' $' || x.monto::int, ', ' order by x.fecha, x.id) from pg x where x.credito_id = cr.id), 'ninguno')
           || ' · días sin pago: ' || coalesce((select string_agg(to_char(z.dia, 'DD/MM'), ', ' order by z.dia) from porcred z where z.id = cr.id and z.ds < 6 and z.amanecio > 0.5 and z.pago = 0), 'ninguno')
    from cr where cr.ruta_id = (select ruta_id from cr where id = 99) and (cr.saldo > 0 or exists (select 1 from pg x where x.credito_id = cr.id and x.fecha >= date '2026-12-21'))
  union all
  select '3 · Pagos cancelados', 3, lpad(v.id::text, 8, '0'), '#' || coalesce(v.datos->>'credito_id', '?'), '',
         'folio ' || coalesce(v.datos->>'id', '?') || ' · $' || coalesce(v.datos->>'monto', '?') || ' del ' || coalesce(v.datos->>'fecha', '?')
           || ' · cancelado ' || to_char(v.cuando at time zone 'America/Mexico_City', 'DD/MM HH24:MI') || ' · ' || coalesce(v.motivo, '')
    from public.reversos v where v.tipo = 'pago' and v.cuando >= timestamptz '2026-12-22 00:00-06'
  union all
  select '4 · Cuenta que no cuadra', 4, lpad(cr.id::text, 6, '0'), '#' || cr.id, cr.ruta,
         'dice ' || cr.cuotas_pagadas || ' · por lo pagado serían ' || least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001)) || ' · saldo $' || cr.saldo
    from cr where cr.saldo > 0 and cr.cuota > 0 and cr.cuotas_pagadas <> least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001))
)
select seccion, dia_o_credito, ruta, detalle from filas order by o1, o2;
