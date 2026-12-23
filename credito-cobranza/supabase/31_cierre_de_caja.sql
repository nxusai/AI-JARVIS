-- Sistema de crédito y cobranza · Cierre de caja a las 18:00 y atraso hasta la medianoche (NXUS AI)
-- Se corre DESPUÉS de 30_corregir_pagos_21dic.sql. Se puede volver a correr sin perder nada.
--
-- Regla del dueño:
--   · A las 18:00 la caja se cierra por completo: lo cobrado pasa al gerente y ya no se registran pagos ni se entregan créditos.
--   · La normalidad se queda como estaba al cierre. Quien no pagó cae en atraso hasta la medianoche, no a las 18:00.
--   · A la medianoche empieza el día siguiente y la caja se vuelve a abrir.
-- Antes: lo que se registraba después de las 18:00 quedaba con fecha del día siguiente y el atraso se contaba desde las 18:00.
-- La hora de cierre queda como un parámetro que el dueño puede cambiar en Administración → Parámetros.
-- No borra ningún dato.

insert into public.parametros (clave, valor, descripcion)
values ('hora_cierre_caja', 18, 'Hora en que cierra la caja (de 0 a 24, hora del centro de México). Después ya no se registran pagos ni se entregan créditos hasta el día siguiente')
on conflict (clave) do nothing;

-- ¿Ya cerró la caja por hoy?
create or replace function public.caja_cerrada() returns boolean
language sql stable security definer set search_path = public as $$
  select extract(hour from x.t) + extract(minute from x.t) / 60.0
         >= coalesce((select valor from public.parametros where clave = 'hora_cierre_caja'), 18)
    from (select (now() at time zone 'America/Mexico_City')::time as t) x;
$$;

create or replace function public.hora_cierre_txt() returns text
language sql stable security definer set search_path = public as $$
  select to_char(floor(h)::int, 'FM00') || ':' || to_char(round((h - floor(h)) * 60)::int, 'FM00')
    from (select coalesce((select valor from public.parametros where clave = 'hora_cierre_caja'), 18) as h) x;
$$;

-- El día de trabajo es el día del calendario: cambia a la medianoche (hora del centro de México)
create or replace function public.fecha_operativa() returns date
language sql stable as $$
  select (now() at time zone 'America/Mexico_City')::date;
$$;

-- Día de caja: el primer día cuya cobranza sigue con el asesor. Al cierre, lo de hoy ya pasó a su gerente
create or replace function public.dia_de_caja() returns date
language sql stable security definer set search_path = public as $$
  select (now() at time zone 'America/Mexico_City')::date + case when public.caja_cerrada() then 1 else 0 end;
$$;

-- Las cuentas de las cajas usan el día de caja (el traslado al gerente sigue siendo al cierre)
do $$
declare f text; src text;
begin
  foreach f in array array['public.saldos_todas()', 'public.sin_negativos()'] loop
    select pg_get_functiondef(f::regprocedure) into src;
    if src like '%public.dia_de_caja()%' then continue; end if;
    if src not like '%public.fecha_operativa()%' then raise exception 'No se pudo actualizar %: avisa a soporte.', f; end if;
    execute replace(src, 'public.fecha_operativa()', 'public.dia_de_caja()');
  end loop;
end $$;

-- Candado 1 · Pagos: con la caja cerrada no se registran, y el mismo pago no entra dos veces seguidas
create or replace function public.caja_abierta_pago() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.tipo <> 'cuota' then return new; end if;
  if public.caja_cerrada() then
    raise exception 'La caja cerró a las %. Los pagos se vuelven a registrar mañana.', public.hora_cierre_txt();
  end if;
  if exists (select 1 from public.pagos p where p.credito_id = new.credito_id and p.monto = new.monto and p.tipo = 'cuota'
                and p.registrado_por = auth.uid() and p.creado > now() - interval '2 minutes') then
    raise exception 'Ese pago ya quedó registrado hace un momento. Actualiza la página antes de capturarlo otra vez.';
  end if;
  return new;
end $$;
drop trigger if exists caja_abierta on public.pagos;
create trigger caja_abierta before insert on public.pagos
  for each row execute function public.caja_abierta_pago();

-- Candado 2 · Entrega de créditos: con la caja cerrada no se desembolsa
create or replace function public.caja_abierta_entrega() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado = 'desembolsada' and old.estado is distinct from 'desembolsada' and auth.uid() is not null and public.caja_cerrada() then
    raise exception 'La caja cerró a las %. Los créditos se vuelven a entregar mañana.', public.hora_cierre_txt();
  end if;
  return new;
end $$;
drop trigger if exists caja_abierta_entrega on public.solicitudes;
create trigger caja_abierta_entrega before update on public.solicitudes
  for each row execute function public.caja_abierta_entrega();

revoke all on function public.caja_cerrada(), public.hora_cierre_txt(), public.dia_de_caja(), public.caja_abierta_pago(), public.caja_abierta_entrega() from public, anon, authenticated;
grant execute on function public.caja_cerrada(), public.hora_cierre_txt() to authenticated;

-- Los pagos que se capturaron de noche quedaron con fecha del día siguiente: regresan al día en que se capturaron
do $$
declare v_ids bigint[]; v_cred integer[];
begin
  select array_agg(p.id), array_agg(distinct p.credito_id) into v_ids, v_cred from public.pagos p
   where p.tipo = 'cuota' and p.registrado_por is not null
     and p.fecha = (p.creado at time zone 'America/Mexico_City')::date + 1
     and (p.creado at time zone 'America/Mexico_City')::time >= time '18:00';
  if v_ids is null then return; end if;
  update public.pagos p set fecha = (p.creado at time zone 'America/Mexico_City')::date where p.id = any (v_ids);
  update public.creditos c set ultimo_pago = (select max(p.fecha) from public.pagos p where p.credito_id = c.id) where c.id = any (v_cred);
  insert into public.bitacora (accion, tabla, detalle)
  values ('Pagos de la noche a su día', 'pagos', array_length(v_ids, 1) || ' pagos capturados después de las 18:00 tenían fecha del día siguiente; ahora tienen la fecha en que se capturaron');
end $$;

-- Verificación (sólo lee)
select (select valor from public.parametros where clave = 'hora_cierre_caja') as hora_de_cierre,
       public.fecha_operativa() as dia_de_trabajo,
       public.caja_cerrada() as caja_cerrada_ahora,
       (select count(*) from pg_trigger where not tgisinternal and tgname in ('caja_abierta', 'caja_abierta_entrega')) as candados,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('saldos_todas', 'sin_negativos') and prosrc like '%dia_de_caja%') as cajas_con_cierre,
       (select count(*) from public.pagos p where p.tipo = 'cuota' and p.registrado_por is not null
          and p.fecha > (p.creado at time zone 'America/Mexico_City')::date) as pagos_con_fecha_adelantada,
       coalesce((select detalle from public.bitacora where accion = 'Pagos de la noche a su día' order by id desc limit 1), 'ninguno') as pagos_de_la_noche,
       (select count(*) from public.v_cartera where saldo > 0) as creditos_activos,
       (select count(*) from public.v_cartera where saldo > 0 and estado = 'al_dia') as al_dia,
       (select count(*) from public.v_cartera where saldo > 0 and dias_atraso > 0) as con_atraso;
