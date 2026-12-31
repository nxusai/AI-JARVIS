-- Sistema de crédito y cobranza · Peticiones sin atender (NXUS AI)
-- SÓLO LEE: no cambia ni borra nada.
-- Trae las peticiones nuevas o en proceso, las que el dueño regresó (con lo que se le había contestado)
-- y las que confirmó dejando un comentario en los últimos 15 días. «letras» sirve para comprobar que el texto llegó completo.
select e.id as peticion,
       case when e.estado in ('nueva', 'en_proceso') and e.confirmacion = 'reabierta' then 'REGRESADA'
            when e.estado in ('nueva', 'en_proceso') then 'NUEVA'
            else 'CONFIRMADA CON COMENTARIO' end as tipo,
       to_char(e.creado at time zone 'America/Mexico_City', 'DD/MM/YYYY HH24:MI') as enviada,
       coalesce(e.nombre, '') as quien, coalesce(e.seccion, '') as seccion,
       length(e.texto) as letras, e.texto,
       coalesce(e.comentario_dueno, '') as comentario_del_dueno,
       coalesce(to_char(e.confirmada at time zone 'America/Mexico_City', 'DD/MM/YYYY HH24:MI'), '') as fecha_comentario,
       coalesce(e.entrega, '') as entrega_anterior, coalesce(e.respuesta, '') as respuesta_anterior,
       count(*) over () as filas_en_total
  from public.peticiones e
 where e.estado in ('nueva', 'en_proceso')
    or (e.confirmacion = 'confirmada' and e.comentario_dueno is not null and e.confirmada > now() - interval '15 days')
 order by e.id;
