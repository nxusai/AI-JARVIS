-- Sistema de crédito y cobranza · Lote 13: Inicio por día, avance, promedio y efectividad (NXUS AI)
-- Se corre DESPUÉS de 35_lote12.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
-- Los cambios viven en el sistema (no cambian la base). Este archivo sólo
-- marca como listas las peticiones de esta entrega, con su respuesta.

update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 13 – 23 dic'
  from (values
    (98, 'Listo: tenías razón, estaba mal. Dividía lo cobrado entre 14 días aunque el sistema llevara 2 o 3 trabajando, por eso salía muy bajo. Ahora sólo cuenta los días en que sí hubo cobranza en las 2 semanas anteriores, sin contar hoy. La tarjeta lo explica.'),
    (99, 'Listo: «Avance vs promedio» ya no existe. Ahora «Avance» es clientes cobrados entre clientes por cobrar (48 de 64 = 75 %), por ruta y en total. Y en «Cobrado hoy» sale qué porcentaje llevas del dinero exigible de hoy.'),
    (100, 'Listo: tenías razón, no contaba los atrasos. Ahora Efectividad = cobrado del día entre el total por cobrar del día (lo que toca hoy más los atrasos). Es el mismo exigible que ves en Cobranza. En la tabla por ruta, gerencia y zona salen lo que había por cobrar, lo cobrado y el porcentaje.'),
    (101, 'Listo: en Inicio eliges un solo día (Hoy, Ayer, Antier, flechas o calendario) y todo cambia a ese día: cartera, normalidad, cobrado, colocado, colores, rutas y cajas. Normalidad también se revisa por día.'),
    (102, 'Listo: Inicio sólo enseñaba 4 rutas. Ahora «Cobranza del día» enseña todas, también las vacantes, con su total, que es el mismo de Cobranza.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from public.peticiones where estado = 'lista' and entrega = 'Lote 13 – 23 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes,
       (select count(*) from public.peticiones) as peticiones_en_total;
