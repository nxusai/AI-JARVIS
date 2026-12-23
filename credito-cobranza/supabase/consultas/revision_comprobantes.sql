-- Sistema de crédito y cobranza · Revisión de comprobantes y pagos repetidos (NXUS AI)
-- SÓLO LEE: no cambia ni borra nada. Sale una sola tabla: seccion · credito · ruta · fecha · detalle
--   1. Crédito #92: cómo está hoy, sus pagos desde el 18 de diciembre y los pagos que se le cancelaron.
--   2. Pagos repetidos: el mismo crédito con dos o más pagos del mismo monto el mismo día (desde el 21 de diciembre).
--   3. Créditos con saldo cuya cuenta de pagos no cuadra con lo que deben.
with cr as (
  select c.id, c.cuota, c.num_cuotas, c.total_pagar, c.saldo, c.cuotas_pagadas, coalesce(r.nombre, '') as ruta
    from public.creditos c join public.clientes cl on cl.id = c.cliente_id left join public.rutas r on r.id = cl.ruta_id
), filas as (
  select '1 · Crédito #92 hoy' as seccion, 1 as o1, 0::bigint as o2, cr.id as credito, cr.ruta, to_char(current_date, 'DD/MM') as fecha,
         'pago de $' || cr.cuota || ' · lleva ' || cr.cuotas_pagadas || ' de ' || cr.num_cuotas || ' · saldo $' || cr.saldo as detalle
    from cr where cr.id = 92
  union all
  select '1 · Pagos del #92', 2, p.id, p.credito_id, cr.ruta, to_char(p.fecha, 'DD/MM'),
         'folio ' || p.id || ' · $' || p.monto || ' · ' || p.tipo || ' · capturado ' || to_char(p.creado at time zone 'America/Mexico_City', 'DD/MM HH24:MI')
    from public.pagos p join cr on cr.id = p.credito_id where p.credito_id = 92 and p.fecha >= date '2026-12-18'
  union all
  select '1 · Pagos cancelados del #92', 3, v.id, 92, '', to_char(v.cuando at time zone 'America/Mexico_City', 'DD/MM HH24:MI'),
         'folio ' || coalesce(v.datos->>'id', '?') || ' · $' || coalesce(v.datos->>'monto', '?') || ' del ' || coalesce(v.datos->>'fecha', '?') || ' · ' || v.motivo
    from public.reversos v where v.tipo = 'pago' and v.datos->>'credito_id' = '92'
  union all
  select '2 · Pagos repetidos', 4, min(p.id), p.credito_id, cr.ruta, to_char(p.fecha, 'DD/MM'),
         count(*) || ' pagos de $' || p.monto || ' · folios ' || string_agg(p.id::text, ', ' order by p.id) || ' · capturados '
           || string_agg(to_char(p.creado at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), ', ' order by p.id)
           || ' · hoy lleva ' || cr.cuotas_pagadas || ' de ' || cr.num_cuotas || ' · saldo $' || cr.saldo
    from public.pagos p join cr on cr.id = p.credito_id
   where p.fecha >= date '2026-12-21' and p.tipo = 'cuota'
   group by p.credito_id, p.fecha, p.monto, cr.ruta, cr.cuotas_pagadas, cr.num_cuotas, cr.saldo
  having count(*) > 1
  union all
  select '3 · Cuenta que no cuadra', 5, cr.id, cr.id, cr.ruta, '',
         'el sistema dice ' || cr.cuotas_pagadas || ' de ' || cr.num_cuotas || ' · por lo pagado serían '
           || least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001)) || ' · saldo $' || cr.saldo || ' · pago de $' || cr.cuota
    from cr
   where cr.saldo > 0 and cr.cuota > 0 and cr.cuotas_pagadas <> least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001))
)
select seccion, credito, ruta, fecha, detalle from filas order by o1, credito, o2;
