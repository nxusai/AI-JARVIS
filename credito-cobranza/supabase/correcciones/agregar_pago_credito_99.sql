-- Sistema de crédito y cobranza · Registrar el pago que falta del crédito #99 (22 de diciembre) (NXUS AI)
-- CORRER SÓLO SI LA ASESORA CONFIRMA que el cliente sí dio sus $250 el martes 22 de diciembre.
-- El crédito #99 tiene pagos registrados el 21, 23, 24, 25 y 28 de diciembre; el del 22 no se registró.
-- No toca ningún otro crédito. Se puede volver a correr: si el pago ya está, no hace nada.

do $$
declare
  c public.creditos; v_quien uuid;
begin
  select * into c from public.creditos where id = 99 and cuota = 250 and num_cuotas = 30 for update;
  if c.id is null then raise exception 'No encontré el crédito #99 con pago de $250: no cambié nada.'; end if;
  if exists (select 1 from public.pagos where credito_id = 99 and fecha = date '2026-12-22') then return; end if;
  if c.saldo < 250 then raise exception 'El crédito #99 debe menos de $250: no cambié nada.'; end if;
  select registrado_por into v_quien from public.pagos where credito_id = 99 and fecha = date '2026-12-23' order by id limit 1;
  if v_quien is null then raise exception 'No encontré quién cobra el crédito #99: no cambié nada.'; end if;
  insert into public.pagos (credito_id, fecha, monto, tipo, registrado_por, observacion)
  values (99, date '2026-12-22', 250, 'cuota', v_quien, 'Pago del martes 22 dic que no se registró; lo agregó soporte.');
  update public.creditos set ultimo_pago = (select max(fecha) from public.pagos where credito_id = 99) where id = 99;
end $$;

-- Verificación (sólo lee)
select cr.id as credito, cr.cuotas_pagadas as pagos_hechos, cr.num_cuotas as de, cr.saldo,
       (select string_agg(to_char(p.fecha, 'DD/MM') || ' $' || p.monto::int, ', ' order by p.fecha, p.id) from public.pagos p where p.credito_id = cr.id) as pagos_registrados
  from public.creditos cr where cr.id = 99;
