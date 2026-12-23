-- Sistema de crédito y cobranza · Peticiones sin atender (NXUS AI)
-- SÓLO LEE: no cambia ni borra nada.
select e.id as peticion, to_char(e.creado at time zone 'America/Mexico_City', 'DD/MM HH24:MI') as enviada, coalesce(e.nombre, '') as quien,
       coalesce(e.seccion, '') as seccion, e.estado,
       case when e.confirmacion = 'reabierta' then 'REABIERTA: ' || coalesce(e.comentario_dueno, '') else '' end as reabierta,
       e.texto
  from public.peticiones e
 where e.estado in ('nueva', 'en_proceso')
 order by e.id;
