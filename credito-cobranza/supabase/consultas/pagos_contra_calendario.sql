-- Sistema de crédito y cobranza · Consulta de SÓLO LECTURA: pagos capturados contra el calendario de cada crédito (NXUS AI)
-- No cambia nada. Sirve para ver qué créditos llevan menos pagos de los que ya tocaban y qué pagos hay capturados.
select c.id as credito,
       left(cl.nombre, 28) as cliente,
       r.nombre as ruta,
       coalesce(c.origen, 'nuevo') as origen,
       to_char(c.fecha_inicio, 'DD/MM') as inicio,
       c.cuota::int as pago,
       c.num_cuotas as de,
       least(c.num_cuotas, floor((c.total_pagar - c.saldo) / c.cuota + 0.0001))::int as pagados,
       public.pagos_vencidos(c.fecha_inicio, c.frecuencia, c.num_cuotas, public.fecha_operativa()) as tocaban_hasta_hoy,
       c.saldo::int as saldo,
       to_char(c.ultimo_pago, 'DD/MM') as ultimo_pago,
       coalesce((select string_agg(to_char(p.fecha, 'DD/MM') || ' $' || p.monto::int, ', ' order by p.fecha, p.id)
                   from public.pagos p where p.credito_id = c.id), 'ninguno') as pagos_capturados_en_el_sistema
  from public.creditos c
  join public.clientes cl on cl.id = c.cliente_id
  join public.rutas r on r.id = cl.ruta_id
 where c.saldo > 0
 order by r.nombre, cl.nombre;
