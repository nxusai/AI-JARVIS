-- Sistema de crédito y cobranza · Revisión: pagos repetidos o capturados de noche, cobranza por ruta, solicitudes y peticiones nuevas (NXUS AI)
-- SÓLO LEE: no cambia ni borra nada.
with z as (select 'America/Mexico_City'::text as tz),
pg as (
  select p.id, p.credito_id, p.monto, p.fecha, p.tipo, p.registrado_por,
         (p.creado at time zone z.tz) as capturado,
         (p.creado at time zone z.tz)::date as dia,
         count(*) over (partition by p.credito_id, (p.creado at time zone z.tz)::date) as del_dia
    from public.pagos p cross join z
   where p.tipo = 'cuota' and p.creado >= now() - interval '4 days'
),
a as (
  select '1 PAGOS REPETIDOS O DE NOCHE'::text as seccion, row_number() over (order by pg.credito_id, pg.capturado) as n,
         '#' || pg.credito_id || ' · ' || left(cl.nombre, 26) || ' · ' || r.nombre || ' · $' || trim(to_char(pg.monto, '999,990.00'))
         || ' · capturado ' || to_char(pg.capturado, 'DD/MM HH24:MI') || ' · con fecha ' || to_char(pg.fecha, 'DD/MM')
         || ' · por ' || coalesce(left(u.nombre, 20), 'soporte')
         || case when pg.del_dia > 1 then ' · REPETIDO (' || pg.del_dia || ' pagos ese día)' else '' end
         || case when pg.capturado::time >= time '18:00' then ' · DESPUÉS DE LAS 18:00' else '' end
         || ' · su pago es de $' || trim(to_char(c.cuota, '999,990')) || ' · debe $' || trim(to_char(c.saldo, '999,990.00')) as dato
    from pg join public.creditos c on c.id = pg.credito_id join public.clientes cl on cl.id = c.cliente_id
    join public.rutas r on r.id = cl.ruta_id left join public.perfiles u on u.id = pg.registrado_por
   where pg.del_dia > 1 or pg.capturado::time >= time '18:00'
),
b as (
  select '2 COBRADO POR RUTA Y DÍA'::text, row_number() over (order by p.fecha desc, r.nombre),
         to_char(p.fecha, 'DD/MM') || ' · ' || r.nombre || ' · ' || count(*) || ' pagos · ' || count(distinct p.credito_id) || ' clientes · $' || trim(to_char(sum(p.monto), '999,999,990.00'))
         || ' · terminaron de pagar ' || count(distinct p.credito_id) filter (where c.saldo = 0)
         || ' · pago más grande $' || trim(to_char(max(p.monto), '999,990.00'))
    from public.pagos p join public.creditos c on c.id = p.credito_id join public.clientes cl on cl.id = c.cliente_id join public.rutas r on r.id = cl.ruta_id
   where p.tipo = 'cuota' and p.fecha >= (now() at time zone 'America/Mexico_City')::date - 2
   group by p.fecha, r.nombre
),
s as (
  select '3 SOLICITUDES (últimos 3 días)'::text, row_number() over (order by t.cuando),
         to_char(t.cuando at time zone 'America/Mexico_City', 'DD/MM HH24:MI') || ' · ' || coalesce(left(u.nombre, 22), 'sistema') || ' · ' || t.accion || ' · ' || left(coalesce(t.detalle, ''), 110)
    from public.bitacora t left join public.perfiles u on u.id = t.usuario
   where t.tabla = 'solicitudes' and t.cuando >= now() - interval '3 days'
),
q as (
  select '4 PETICIONES SIN ATENDER'::text, row_number() over (order by e.id),
         'P-' || e.id || ' · ' || to_char(e.creado at time zone 'America/Mexico_City', 'DD/MM HH24:MI') || ' · ' || coalesce(e.nombre, '') || ' · ' || coalesce(e.seccion, '') || ' · ' || e.estado
         || case when e.confirmacion = 'reabierta' then ' (REABIERTA: ' || left(coalesce(e.comentario_dueno, ''), 200) || ')' else '' end || ' · ' || left(e.texto, 600)
    from public.peticiones e
   where e.estado in ('nueva', 'en_proceso')
)
select * from a union all select * from b union all select * from s union all select * from q
order by 1, 2;
