-- Sistema de crédito y cobranza · Lote 14: caja del gerente al desembolsar y peticiones 103 a 116 (NXUS AI)
-- Se corre DESPUÉS de 38_corregir_pagos.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
-- 1. Gastos administrativos: el gerente los descuenta al entregar el crédito, así que se quedan en SU caja desde
--    ese momento. Antes el sistema sacaba el crédito completo de la caja del gerente y ponía los gastos
--    administrativos en la caja del asesor hasta el cierre: durante el día al gerente «le faltaban» y al
--    asesor «le sobraban». El total de la empresa no cambia; sólo en qué caja se ven durante el día.
-- 2. Sin fondos: para entregar un crédito la caja del gerente sólo necesita lo que de verdad sale en efectivo
--    (monto − lo que debía − gastos administrativos).
-- 3. Quién registró cada pago (ficha del cliente).
-- 4. Descartar una solicitud que se quedó en borrador o en corrección y ya no la quieren.
-- 5. Marca como listas las peticiones de esta entrega, con su respuesta.

-- ============================================================ 1. gastos administrativos en la caja del gerente
create or replace function public.saldos_todas()
 returns table(caja text, saldo numeric)
 language sql stable security definer set search_path to 'public'
as $function$
  with op as (select public.dia_de_caja() as d),
  rg as (select 'ruta:' || r.id as k, r.id as ruta_id, 'gerencia:' || o.gerencia_id as ger
           from public.rutas r join public.oficinas o on o.id = r.oficina_id),
  lado as (
    -- ga: gastos administrativos de un crédito (se anotan a la ruta para saber de qué asesor fue, pero el dinero lo tiene el gerente)
    select m.caja_destino as k, m.fecha, m.monto, m.categoria in ('Gastos administrativos', 'Seguro') as ga
      from public.movimientos_tesoreria m where m.caja_destino <> 'externo'
    union all
    select m.caja_origen, m.fecha, -m.monto, false from public.movimientos_tesoreria m where m.caja_origen <> 'externo'
    union all
    select 'ruta:' || cl.ruta_id, p.fecha, p.monto, false
      from public.pagos p join public.creditos c on c.id = p.credito_id join public.clientes cl on cl.id = c.cliente_id
     where p.tipo = 'cuota'
  ),
  x as (
    select case when rg.k is not null and (l.fecha < op.d or l.ga) then rg.ger else l.k end as caja, l.monto
      from lado l cross join op left join rg on rg.k = l.k
    union all
    select rg.ger, -coalesce(c.entregado, c.monto - coalesce(c.descuento_renovacion, 0))
      from public.creditos c join public.clientes cl on cl.id = c.cliente_id join rg on rg.ruta_id = cl.ruta_id
  )
  select x.caja, round(sum(x.monto), 2) from x group by x.caja;
$function$;

-- ============================================================ 2. sin fondos: ya descontados los gastos administrativos
do $$
declare d text; n text;
begin
  select pg_get_functiondef('public.desembolsar_solicitud(integer, text)'::regprocedure) into d;
  if d like '%v_monto - v_desc - v_seg)%' then return; end if; -- ya está aplicado
  n := replace(d, 'perform public.exigir_fondos_credito(s.ruta_id, v_monto - v_desc);',
                  'perform public.exigir_fondos_credito(s.ruta_id, v_monto - v_desc - v_seg);');
  if n = d then raise exception 'No se pudo actualizar desembolsar_solicitud: avisa a soporte.'; end if;
  execute n;
end $$;

-- ============================================================ 3. quién registró cada pago
create or replace view public.v_pagos with (security_invoker = true) as
  select p.id, p.credito_id, p.fecha, p.monto, p.tipo, p.observacion, p.creado, p.lat, p.lng, p.precision_m, p.registrado_por
    from public.pagos p
   where p.fecha >= (current_date - 800);

-- Nombres de los usuarios, para decir quién hizo cada cosa. Las cuentas que no ven los empleados (soporte) no salen.
create or replace function public.nombres_usuarios()
 returns table(id uuid, nombre text)
 language sql stable security definer set search_path to 'public'
as $function$
  select p.id, p.nombre from public.perfiles p
   where auth.uid() is not null and (p.visible_empleados or public.mi_rol() in ('dueno', 'soporte') or p.id = auth.uid());
$function$;
revoke all on function public.nombres_usuarios() from public, anon;
grant execute on function public.nombres_usuarios() to authenticated;

-- ============================================================ 4. descartar una solicitud que ya no quieren
create or replace function public.descartar_solicitud(p_id integer, p_motivo text)
 returns text
 language plpgsql security definer set search_path to 'public'
as $function$
declare s public.solicitudes;
begin
  if auth.uid() is null then raise exception 'Inicia sesión.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo.'; end if;
  select * into s from public.solicitudes where id = p_id for update;
  if s.id is null then raise exception 'La solicitud no existe.'; end if;
  if s.estado not in ('borrador', 'observada') then
    raise exception 'Sólo se descartan solicitudes en borrador o en corrección. Ésta está en otro paso.';
  end if;
  if not (public.es_administrador() or public.tiene_permiso('resolver_solicitudes')
          or (public.tiene_permiso('crear_solicitudes') and s.ruta_id in (select public.mis_rutas()))) then
    raise exception 'Tu cargo no puede descartar esta solicitud.';
  end if;
  update public.solicitudes
     set estado = 'cancelada', motivo = 'Descartada: ' || trim(p_motivo), revisado_por = auth.uid(), revisado = now()
   where id = p_id;
  return 'cancelada';
end $function$;
revoke all on function public.descartar_solicitud(integer, text) from public, anon;
grant execute on function public.descartar_solicitud(integer, text) to authenticated;

-- ============================================================ 5. peticiones de esta entrega
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 14 – 31 dic'
  from (values
    (103, 'Listo, tenías razón. Para entregar un crédito el sistema ya sólo pide lo que sale en efectivo: monto menos lo que debía menos los gastos administrativos. Con $6,850 en caja ya se entrega un crédito de $7,000. Y la caja del gerente baja sólo eso: los gastos administrativos se quedan en su caja desde la entrega (antes se iban a la caja del asesor hasta el cierre).'),
    (104, 'Listo: «Estructura y responsables» ya no les sale en Reportes al gerente, al zonal ni al regional (al asesor tampoco).'),
    (105, 'Listo: en el reporte del día, al tocar un asesor, cada cobro, crédito y gestión sale con su hora y en el orden en que se hicieron.'),
    (106, 'Listo: en «Reporte del día por asesor» hay un botón nuevo, «Excel general de movimientos (por hora)». Trae cada pago y cada crédito del día, en orden de hora: fecha, hora, asesor, cliente, tipo de movimiento, importe, celular y saldo actual.'),
    (107, 'Listo: en el resumen ahora dice «Total activos».'),
    (108, 'Listo: en la ficha, cada pago dice quién lo registró y a qué hora.'),
    (109, 'Listo: al cerrar la ficha (o al terminar de cobrar) regresas a la lista de clientes de esa ruta, no al menú de Cobranza.'),
    (110, 'Listo: el estado de cuenta y la carta de liquidación ya salen como archivo PDF. Te aparecen tres botones: Ver, Compartir (WhatsApp) y Descargar PDF.'),
    (111, 'Listo: abre la solicitud que está en borradores y toca «Ya no la quieren (descartar)». Pide el motivo y la manda a «Rechazadas y canceladas». Lo puede hacer el asesor, el gerente, mesa o tú. También sirve para las que están en corrección.'),
    (112, 'Listo: «Revertir desembolso» ya no sale en créditos liquidados ni en los que ya se renovaron. Sólo en el crédito vigente.'),
    (113, 'Listo: el reporte cliente por cliente trae la hora de cada movimiento, en pantalla y en el Excel (el del día por asesor y el de cobros y colocación en Reportes).'),
    (114, 'Listo: al tocar un color de «Cartera por estado», la lista y su Excel traen «Pago para estar al corriente»: los pagos atrasados y, si hoy le toca pago, también el de hoy.'),
    (115, 'Listo: todo Normalidad está ahora dentro del Tablero, abajo, y sigue el día que eliges arriba. El botón de Normalidad se quitó del menú.'),
    (116, 'Listo: en la computadora el servicio de mapas bloqueaba las imágenes (salían recuadros de «acceso bloqueado»). Ya se corrigió y el mapa de cobros abre igual que en el teléfono.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from public.peticiones where estado = 'lista' and entrega = 'Lote 14 – 31 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes,
       (select count(*) from public.peticiones) as peticiones_en_total,
       (select pg_get_functiondef('public.desembolsar_solicitud(integer, text)'::regprocedure) like '%v_monto - v_desc - v_seg)%') as fondos_sin_gastos_adm,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'v_pagos' and column_name = 'registrado_por') as pagos_con_quien,
       (select count(*) from public.saldos_todas() where caja like 'ruta:%' and saldo < 0) as cajas_de_asesor_en_negativo;
