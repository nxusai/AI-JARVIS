-- Sistema de crédito y cobranza · El pago de hoy no es atraso hasta que cierra el día (NXUS AI)
-- Se corre DESPUÉS de 22_importar_cartera.sql. Se puede volver a correr. No cambia ni borra ningún dato: sólo la forma de contar el atraso.
--
-- Antes: el pago que toca hoy contaba como «1 día de atraso» desde la mañana, así que con créditos diarios todos amanecían atrasados.
-- Ahora: un pago cuenta como atraso cuando su día ya cerró (18:00). Durante el día, lo que toca hoy está «por cobrar», no atrasado.
-- Los pagos diarios se siguen contando de lunes a viernes (sábado y domingo no cuentan).

create or replace view public.v_cartera with (security_invoker = true) as
with b as (
  select c.*,
         case c.frecuencia when 'diario' then 1 when 'semanal' then 7 when 'quincenal' then 15 else 30 end as per,
         least(c.num_cuotas, floor((c.total_pagar - c.saldo) / c.cuota + 0.0001))::int as pagadas_calc
  from public.creditos c
), d as (
  select b.*,
         case when b.saldo = 0 then 0
              when b.pagadas_calc >= public.pagos_vencidos(b.fecha_inicio, b.frecuencia, b.num_cuotas, public.fecha_operativa() - 1) then 0
              else public.fecha_operativa() - public.fecha_pago(b.fecha_inicio, b.frecuencia, b.pagadas_calc + 1) end as atraso
  from b
)
select d.id as credito_id, d.monto, d.total_pagar, d.cuota, d.frecuencia, d.num_cuotas,
       d.fecha_inicio, d.pagadas_calc as cuotas_pagadas, d.saldo, d.atraso as dias_atraso, d.ultimo_pago,
       case when d.saldo = 0 then 'liquidado'
            when d.atraso = 0 then 'al_dia'
            when d.atraso <= 7 then 'atrasado'
            when d.atraso <= 30 then 'alto_riesgo'
            else 'vencido' end as estado,
       d.es_demo, d.tipo, d.credito_anterior_id, d.descuento_renovacion,
       coalesce(d.entregado, d.monto - d.descuento_renovacion) as entregado, d.seguro,
       cl.id as cliente_id, cl.codigo, cl.nombre as cliente, cl.colonia, cl.curp, cl.telefono, cl.direccion, cl.fecha_nacimiento,
       cl.celular, cl.observaciones, cl.lat, cl.lng, cl.direccion_negocio, cl.lat_negocio, cl.lng_negocio, cl.orden_ruta,
       cl.sexo, cl.correo, cl.telefono2, cl.referencias, cl.ingresos,
       vr.*,
       d.origen, d.folio_anterior
from d
join public.clientes cl on cl.id = d.cliente_id
join public.v_rutas vr on vr.ruta_id = cl.ruta_id;
grant select on public.v_cartera to authenticated;
revoke all on public.v_cartera from anon;

-- Verificación: cómo queda la cartera con la regla nueva
select (select count(*) from pg_views where schemaname = 'public' and viewname = 'v_cartera' and definition like '%fecha_operativa%') as vista_nueva,
       public.fecha_operativa() as dia_operativo,
       count(*) filter (where saldo > 0) as creditos_activos,
       count(*) filter (where estado = 'al_dia') as al_dia,
       count(*) filter (where estado = 'atrasado') as atrasado,
       count(*) filter (where estado = 'alto_riesgo') as alto_riesgo,
       count(*) filter (where estado = 'vencido') as vencido
from public.v_cartera;
