-- Sistema de crédito y cobranza · Reponer el pago cancelado del crédito #91 (22 de diciembre) (NXUS AI)
-- CORRER SÓLO SI LA ASESORA CONFIRMA que el cliente sí dio DOS pagos de $260 el martes 22 de diciembre.
-- El 23 de diciembre se canceló el segundo pago de ese día (folio 70) porque parecía repetido. Este archivo lo regresa con su fecha.
-- No toca ningún otro crédito. Se puede volver a correr: si ya se repuso, no hace nada.

do $$
declare
  c public.creditos; v public.reversos; n integer;
begin
  select * into c from public.creditos where id = 91 and cuota = 260 and num_cuotas = 30 for update;
  if c.id is null then raise exception 'No encontré el crédito #91 con pago de $260: no cambié nada.'; end if;
  select count(*) into n from public.pagos where credito_id = 91 and fecha = date '2026-12-22';
  if n >= 2 then return; end if;
  if c.saldo < 260 then raise exception 'El crédito #91 debe menos de $260: no cambié nada.'; end if;
  select * into v from public.reversos where tipo = 'pago' and datos->>'credito_id' = '91' and datos->>'id' = '70' order by id desc limit 1;
  if v.id is null then raise exception 'No encontré el pago cancelado folio 70: no cambié nada.'; end if;
  insert into public.pagos (credito_id, fecha, monto, tipo, registrado_por, observacion)
  values (91, date '2026-12-22', 260, 'cuota', (v.datos->>'registrado_por')::uuid, 'Segundo pago del 22 dic: se había cancelado como repetido y la asesora confirmó que sí se cobró (antes folio 70).');
  update public.creditos set ultimo_pago = (select max(fecha) from public.pagos where credito_id = 91) where id = 91;
end $$;

-- Verificación (sólo lee)
select cr.id as credito, cr.cuotas_pagadas as pagos_hechos, cr.num_cuotas as de, cr.saldo,
       (select string_agg(to_char(p.fecha, 'DD/MM') || ' $' || p.monto::int, ', ' order by p.fecha, p.id) from public.pagos p where p.credito_id = cr.id) as pagos_registrados
  from public.creditos cr where cr.id = 91;
