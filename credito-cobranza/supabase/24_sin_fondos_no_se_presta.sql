-- Sistema de crédito y cobranza · Ninguna caja puede quedar en negativo (NXUS AI)
-- Se corre DESPUÉS de 23_atraso_al_cierre.sql. Se puede volver a correr sin perder nada.
--
-- Regla del dueño: si la caja no trae dinero suficiente, no se entrega el crédito ni sale ningún otro movimiento
-- hasta que quien reparte el dinero (Tesorería o el dueño) le mande fondos.
--   · Un crédito sale de la caja del gerente de esa ruta.
--   · Un gasto, un traslado o un retiro sale de la caja que se elige.
-- No borra ni cambia ningún dato: sólo agrega el candado.

-- ---------------------------------------------------------------------------
-- Cuánto trae cada caja en este momento (la misma cuenta que hace la pantalla de Tesorería):
--   lo que entró menos lo que salió; la cobranza del día está con el asesor y al cierre (18:00) pasa a su gerente;
--   el dinero de cada crédito entregado sale de la caja del gerente.
-- ---------------------------------------------------------------------------
create or replace function public.saldos_todas() returns table (caja text, saldo numeric)
language sql stable security definer set search_path = public as $$
  with op as (select public.fecha_operativa() as d),
  rg as (select 'ruta:' || r.id as k, r.id as ruta_id, 'gerencia:' || o.gerencia_id as ger
           from public.rutas r join public.oficinas o on o.id = r.oficina_id),
  lado as (
    select m.caja_destino as k, m.fecha, m.monto from public.movimientos_tesoreria m where m.caja_destino <> 'externo'
    union all
    select m.caja_origen, m.fecha, -m.monto from public.movimientos_tesoreria m where m.caja_origen <> 'externo'
    union all
    select 'ruta:' || cl.ruta_id, p.fecha, p.monto
      from public.pagos p join public.creditos c on c.id = p.credito_id join public.clientes cl on cl.id = c.cliente_id
     where p.tipo = 'cuota'
  ),
  x as (
    select case when rg.k is not null and l.fecha < op.d then rg.ger else l.k end as caja, l.monto
      from lado l cross join op left join rg on rg.k = l.k
    union all
    select rg.ger, -coalesce(c.entregado, c.monto - coalesce(c.descuento_renovacion, 0))
      from public.creditos c join public.clientes cl on cl.id = c.cliente_id join rg on rg.ruta_id = cl.ruta_id
  )
  select x.caja, round(sum(x.monto), 2) from x group by x.caja;
$$;

create or replace function public.saldo_caja(p_caja text) returns numeric
language sql stable security definer set search_path = public as $$
  select coalesce((select s.saldo from public.saldos_todas() s where s.caja = p_caja), 0);
$$;

-- Lo que ve cada quien: sus cajas y la caja del gerente de sus rutas (para saber si hay con qué entregar un crédito)
create or replace function public.saldos_cajas() returns table (caja text, saldo numeric)
language sql stable security definer set search_path = public as $$
  with mias as (
    select public.mis_cajas() as k
    union
    select 'gerencia:' || o.gerencia_id from public.rutas r join public.oficinas o on o.id = r.oficina_id
     where r.id in (select public.mis_rutas())
  )
  select m.k, coalesce(s.saldo, 0) from mias m left join public.saldos_todas() s on s.caja = m.k
   where auth.uid() is not null;
$$;

create or replace function public.pesos(v numeric) returns text
language sql immutable as $$ select '$' || trim(to_char(v, '999,999,999,990.00')); $$;

-- ---------------------------------------------------------------------------
-- Candado 1 · Entregar un crédito: la caja del gerente de la ruta debe traer lo que se entrega
-- ---------------------------------------------------------------------------
create or replace function public.exigir_fondos_credito(p_ruta integer, p_monto numeric) returns void
language plpgsql security definer set search_path = public as $$
declare k text; v numeric;
begin
  select 'gerencia:' || o.gerencia_id into k from public.rutas r join public.oficinas o on o.id = r.oficina_id where r.id = p_ruta;
  if k is null then return; end if;
  perform pg_advisory_xact_lock(hashtext('caja:' || k));
  v := public.saldo_caja(k);
  if p_monto > v + 0.005 then
    raise exception 'Sin fondos: la caja del gerente trae % y este crédito entrega %. Primero le deben enviar dinero.', public.pesos(v), public.pesos(p_monto);
  end if;
end $$;

do $$
declare src text; ancla text := '  if v_desc >= v_monto then raise exception ''El saldo anterior (%) es mayor que el nuevo crédito.'', v_desc; end if;';
begin
  select pg_get_functiondef('public.desembolsar_solicitud(integer, text)'::regprocedure) into src;
  if src like '%exigir_fondos_credito%' then return; end if;
  if (length(src) - length(replace(src, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo actualizar desembolsar_solicitud: avisa a soporte.';
  end if;
  execute replace(src, ancla, ancla || E'\n  perform public.exigir_fondos_credito(s.ruta_id, v_monto - v_desc);');
end $$;

-- ---------------------------------------------------------------------------
-- Candado 2 · Gastos, traslados y retiros: la caja de donde sale el dinero debe traerlo
-- ---------------------------------------------------------------------------
create or replace function public.sin_negativos() returns trigger
language plpgsql security definer set search_path = public as $$
declare k text := new.caja_origen; v numeric; n text;
begin
  if auth.uid() is null or k = 'externo' then return new; end if;
  -- Lo del asesor de días ya cerrados está en la caja de su gerente
  if k like 'ruta:%' and new.fecha < public.fecha_operativa() then
    select coalesce((select 'gerencia:' || o.gerencia_id from public.rutas r join public.oficinas o on o.id = r.oficina_id
                      where 'ruta:' || r.id = new.caja_origen), k) into k;
  end if;
  perform pg_advisory_xact_lock(hashtext('caja:' || k));
  v := public.saldo_caja(k);
  if new.monto > v + 0.005 then
    n := case when k = 'empresa' then 'Nexus Capital MX' when k = 'tesoreria' then 'Tesorería'
              when k like 'gerencia:%' then 'la caja del gerente' when k like 'ruta:%' then 'la caja del asesor' else 'esa caja' end;
    raise exception 'Sin fondos: % sólo trae % y el movimiento es de %.', n, public.pesos(v), public.pesos(new.monto);
  end if;
  return new;
end $$;
drop trigger if exists sin_negativos on public.movimientos_tesoreria;
create trigger sin_negativos before insert on public.movimientos_tesoreria
  for each row execute function public.sin_negativos();

revoke all on function public.saldos_todas(), public.saldo_caja(text), public.saldos_cajas(), public.exigir_fondos_credito(integer, numeric), public.sin_negativos() from public, anon, authenticated;
grant execute on function public.saldos_cajas() to authenticated;

-- Verificación: el candado quedó puesto y cuánto trae cada caja hoy
select (select count(*) from pg_proc where pronamespace = 'public'::regnamespace
          and proname in ('saldos_todas', 'saldo_caja', 'saldos_cajas', 'exigir_fondos_credito', 'sin_negativos')) as funciones,
       (select count(*) from pg_proc where proname = 'desembolsar_solicitud' and prosrc like '%exigir_fondos_credito%') as candado_credito,
       (select count(*) from pg_trigger where tgrelid = 'public.movimientos_tesoreria'::regclass and tgname = 'sin_negativos') as candado_movimientos,
       (select count(*) from public.saldos_todas() where saldo < 0) as cajas_en_negativo,
       coalesce((select string_agg(caja || ' ' || public.pesos(saldo), ' · ' order by caja) from public.saldos_todas()), 'todas en $0.00') as cajas;
