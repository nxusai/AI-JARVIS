-- Sistema de crédito y cobranza · Corrección de dos pagos del lunes 21 de diciembre (NXUS AI)
-- El lunes 21 todavía se cobró en el sistema anterior y en el nuevo quedaron dos capturas mal:
--   1) Crédito anterior 8176 (#92): su pago de $260 del 21 dic quedó registrado DOS veces. Se cancela uno.
--   2) Crédito anterior 8497 (#98): su pago de $500 del 21 dic NO quedó registrado. Se registra.
-- El pago cancelado no se pierde: queda guardado en «reversos» y en la bitácora, igual que al cancelar un pago desde la página.
-- No toca ningún otro crédito. Se puede volver a correr: si ya está corregido, no hace nada.

do $$
declare
  v_sop uuid; c public.creditos; g public.pagos; n integer; v_quien uuid;
begin
  select id into v_sop from public.perfiles where rol = 'soporte' and activo order by id limit 1;

  -- 1) Dos pagos iguales el 21 dic → se cancela el segundo
  select cr.* into c from public.creditos cr
   where cr.origen = 'migrado' and (cr.folio_anterior = '8176' or cr.id = 92) and cr.cuota = 260 and cr.num_cuotas = 30
   order by (cr.folio_anterior = '8176') desc limit 1;
  if c.id is null then raise exception 'No encontré el crédito anterior 8176: no cambié nada.'; end if;
  select count(*) into n from public.pagos where credito_id = c.id and fecha = date '2026-12-21' and monto = 260 and tipo = 'cuota';
  if n = 2 then
    select * into g from public.pagos where credito_id = c.id and fecha = date '2026-12-21' and monto = 260 and tipo = 'cuota' order by id desc limit 1;
    insert into public.reversos (usuario, tipo, motivo, datos) values (v_sop, 'pago', 'Pago duplicado: el del 21 dic se capturó dos veces', to_jsonb(g));
    delete from public.pagos where id = g.id;
    perform public.devolver_pago(g.credito_id, g.monto);
    delete from public.bitacora where tabla = 'pagos' and registro = g.id::text and accion = 'Pago borrado' and cuando >= now();
    insert into public.bitacora (usuario, accion, tabla, registro, detalle)
    values (v_sop, 'Pago cancelado', 'pagos', g.id::text, '$260.00 del crédito #' || g.credito_id || ' · Pago duplicado: el del 21 dic se capturó dos veces (corrección de soporte)');
  elsif n > 2 then
    raise exception 'El crédito anterior 8176 tiene % pagos de $260 el 21 dic; esperaba 2. No cambié nada.', n;
  end if;

  -- 2) Falta el pago del 21 dic → se registra con esa fecha, a nombre de quien le cobra
  select cr.* into c from public.creditos cr
   where cr.origen = 'migrado' and (cr.folio_anterior = '8497' or cr.id = 98) and cr.cuota = 500 and cr.num_cuotas = 30
   order by (cr.folio_anterior = '8497') desc limit 1;
  if c.id is null then raise exception 'No encontré el crédito anterior 8497: no cambié nada.'; end if;
  select count(*) into n from public.pagos where credito_id = c.id;
  if n = 1 and c.saldo = 12000 and not exists (select 1 from public.pagos where credito_id = c.id and fecha = date '2026-12-21') then
    select registrado_por into v_quien from public.pagos where credito_id = c.id order by id limit 1;
    insert into public.pagos (credito_id, fecha, monto, tipo, registrado_por, observacion)
    values (c.id, date '2026-12-21', 500, 'cuota', v_quien, 'Pago del lunes 21 dic cobrado en el sistema anterior; lo registró soporte el 22 dic.');
    update public.creditos set ultimo_pago = (select max(fecha) from public.pagos where credito_id = c.id) where id = c.id;
  end if;
end $$;

-- Verificación (sólo lee)
select cr.folio_anterior as credito_anterior, cr.id as credito, left(cl.nombre, 30) as cliente,
       least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001))::int as pagos_hechos, cr.num_cuotas as de, cr.saldo,
       (select string_agg(to_char(p.fecha, 'DD/MM') || ' $' || p.monto::int, ', ' order by p.fecha, p.id) from public.pagos p where p.credito_id = cr.id) as pagos_capturados,
       (select count(*) from public.reversos r where r.tipo = 'pago' and (r.datos->>'credito_id')::int = cr.id) as pagos_cancelados
  from public.creditos cr join public.clientes cl on cl.id = cr.cliente_id
 where cr.origen = 'migrado' and ((cr.cuota = 260 and (cr.folio_anterior = '8176' or cr.id = 92)) or (cr.cuota = 500 and (cr.folio_anterior = '8497' or cr.id = 98)))
 order by cr.cuota;
