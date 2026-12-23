-- Sistema de crédito y cobranza · Lote 12: exigible del día y movimientos para el contador (NXUS AI)
-- Se corre DESPUÉS de 34_lote11.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
-- Los dos reportes nuevos viven en el sistema (no cambian la base). Este archivo sólo
-- marca como listas las peticiones de esta entrega, con su respuesta.

update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 12 – 23 dic'
  from (values
    (96, 'Listo: Reportes → «Exigible del día». Te dice cuánto se debe cobrar hoy por ruta, por gerencia o por zona (y cliente por cliente): el pago que toca hoy, el atraso de días anteriores, el exigible total, lo cobrado, lo que falta y el avance. Puedes elegir otro día y bajarlo en Excel o PDF. En Cobranza también sale «Exigible hoy» junto a lo cobrado de cada ruta.'),
    (97, 'Listo: los pagos por día de cada cliente ya estaban, pero en otra pestaña («Ingresos por cobranza»); por eso sólo veías desembolsos. Ahora Reportes → Contabilidad abre en «Todos los movimientos»: un renglón por cada movimiento de las fechas que elijas (cada pago de cada cliente, créditos entregados, gastos administrativos, otros ingresos, gastos, retiros, traslados y correcciones), con su botón de Excel para mandárselo al contador.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from public.peticiones where estado = 'lista' and entrega = 'Lote 12 – 23 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes,
       (select count(*) from public.peticiones) as peticiones_en_total;
