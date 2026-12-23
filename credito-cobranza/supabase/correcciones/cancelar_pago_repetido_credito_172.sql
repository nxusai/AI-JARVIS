-- Sistema de crédito y cobranza · Cancelar el pago repetido del crédito #172 (22 de diciembre) (NXUS AI)
-- CORRER SÓLO SI LA ASESORA CONFIRMA que el cliente dio UN solo pago de $250 el martes 22 de diciembre.
-- El crédito #172 tiene dos pagos de $250 ese día (folios 45 y 63). Este archivo cancela el segundo (folio 63).
-- El pago cancelado no se pierde: queda guardado en «reversos» y en la bitácora, igual que al cancelarlo desde la página.
-- No toca ningún otro crédito ni ningún otro pago. Se puede volver a correr: si ya está corregido, no hace nada.

do $$
declare
  v_sop uuid; g public.pagos; n integer;
begin
  select id into v_sop from public.perfiles where rol = 'soporte' and activo order by id limit 1;
  select count(*) into n from public.pagos where credito_id = 172 and fecha = date '2026-12-22' and monto = 250 and tipo = 'cuota';
  if n = 2 then
    select * into g from public.pagos where id = 63 and credito_id = 172 and fecha = date '2026-12-22' and monto = 250 and tipo = 'cuota' for update;
    if g.id is null then raise exception 'No encontré el pago folio 63 del crédito #172: no cambié nada.'; end if;
    insert into public.reversos (usuario, tipo, motivo, datos) values (v_sop, 'pago', 'Pago duplicado: el del 22 dic se capturó dos veces', to_jsonb(g));
    delete from public.pagos where id = g.id;
    perform public.devolver_pago(g.credito_id, g.monto);
    delete from public.bitacora where tabla = 'pagos' and registro = g.id::text and accion = 'Pago borrado' and cuando >= now();
    insert into public.bitacora (usuario, accion, tabla, registro, detalle)
    values (v_sop, 'Pago cancelado', 'pagos', g.id::text, '$250.00 del crédito #' || g.credito_id || ' · Pago duplicado: el del 22 dic se capturó dos veces (corrección de soporte)');
  elsif n > 2 then
    raise exception 'El crédito #172 tiene % pagos de $250 el 22 dic; esperaba 2. No cambié nada.', n;
  end if;
end $$;

-- Verificación (sólo lee)
select cr.id as credito,
       least(cr.num_cuotas, floor((cr.total_pagar - cr.saldo) / cr.cuota + 0.0001))::int as pagos_hechos, cr.num_cuotas as de, cr.saldo,
       (select string_agg(to_char(p.fecha, 'DD/MM') || ' $' || p.monto::int || ' (folio ' || p.id || ')', ', ' order by p.fecha, p.id) from public.pagos p where p.credito_id = cr.id and p.fecha >= date '2026-12-21') as pagos_desde_el_21,
       (select count(*) from public.reversos r where r.tipo = 'pago' and r.datos->>'credito_id' = cr.id::text) as pagos_cancelados
  from public.creditos cr
 where cr.id = 172;
