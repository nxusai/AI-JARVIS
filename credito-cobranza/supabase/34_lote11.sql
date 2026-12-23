-- Sistema de crédito y cobranza · Lote 11: permiso para el reporte de comisiones (NXUS AI)
-- Se corre DESPUÉS de 33_lote10.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
--   1. Permiso nuevo «Reporte de comisiones»: encendido sólo para Tesorería (el administrador siempre lo ve).
--      El administrador se lo enciende a quien decida en Administración → Permisos.
--   2. Marca como listas las peticiones de esta entrega, con su respuesta.

-- 1 · Permiso «Reporte de comisiones» para todos los cargos (sólo Tesorería lo trae encendido)
insert into public.permisos (rol, permiso, permitido)
select x.rol, 'ver_comisiones', x.rol = 'tesoreria'
  from (select distinct rol from public.permisos) x
on conflict (rol, permiso) do nothing;

-- 2 · Peticiones atendidas en esta entrega
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 11 – 23 dic'
  from (values
    (92, 'Listo: el reporte de comisiones (Reportes → Comisiones) ahora sólo lo ves tú y Tesorería. Para dárselo a alguien más, enciéndele «Reporte de comisiones» en Administración → Permisos, por cargo o por persona.'),
    (93, 'Listo: sí eran lo mismo. Al asesor ya sólo le aparece «Por ruta / asesor»; los reportes por zona y por gerente ya no le salen.'),
    (94, 'Listo: en la lista de cobro del asesor, cada cliente con atraso trae «Para estar al corriente» con lo que debe pagar hoy para quedar al día (sus pagos atrasados, más el de hoy si le toca). También sale al registrar el pago. A los que están al día o sólo les toca el pago de hoy se les ve igual que antes.'),
    (95, 'Listo: al cerrar una foto o archivo abierto desde la ficha del cliente, regresas a la ficha (ya no te saca al menú). Igual en los expedientes del personal.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from public.permisos where permiso = 'ver_comisiones') as cargos_con_el_permiso,
       (select string_agg(rol, ', ' order by rol) from public.permisos where permiso = 'ver_comisiones' and permitido) as comisiones_encendidas_a,
       (select count(*) from public.peticiones where estado = 'lista' and entrega = 'Lote 11 – 23 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes;
