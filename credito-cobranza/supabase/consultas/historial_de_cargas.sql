-- Sistema de crédito y cobranza · Consulta de SÓLO LECTURA: historial de cargas de cartera del sistema anterior (NXUS AI)
-- No cambia nada. Muestra cuándo se cargó o se deshizo cada cartera, quién lo hizo y qué entró.
select to_char(b.cuando at time zone 'America/Mexico_City', 'DD/MM HH24:MI') as cuando,
       coalesce((select p.nombre from public.perfiles p where p.id = b.usuario), 'sin usuario') as quien,
       b.accion,
       b.detalle
  from public.bitacora b
 where b.tabla = 'creditos' and (b.accion ilike '%cartera%' or b.accion ilike '%importa%')
 order by b.cuando;
