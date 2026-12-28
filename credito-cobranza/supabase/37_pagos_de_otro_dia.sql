-- Sistema de crédito y cobranza · Pagos de otro día, con autorización (NXUS AI)
-- Se corre DESPUÉS de 36_lote13.sql. Se puede volver a correr sin perder nada.
--
--   · Si a un asesor se le pasó registrar un pago, lo PIDE con la fecha en que cobró. No cuenta hasta que se autoriza.
--   · Lo autoriza (o rechaza) el administrador o el gerente. Se cambia en Administración → Permisos: «Autorizar pagos de otro día».
--   · Al autorizarse, el pago entra con su fecha real, baja la deuda del cliente y suma a la caja del gerente (ese día ya cerró).
--   · El pago de HOY se sigue registrando como siempre, y la caja sigue cerrando a su hora.
-- No borra ni cambia ningún pago que ya exista.

-- 1 · Permiso nuevo: encendido para el gerente (el administrador siempre puede)
insert into public.permisos (rol, permiso, permitido)
select x.rol, 'autorizar_pagos_anteriores', x.rol = 'gerente'
  from (select distinct rol from public.permisos) x
on conflict (rol, permiso) do nothing;

-- 2 · Lo que se pide
create table if not exists public.pagos_anteriores (
  id bigint generated always as identity primary key,
  credito_id integer not null references public.creditos (id) on delete cascade,
  fecha date not null,
  monto numeric(12,2) not null check (monto > 0),
  motivo text not null,
  ya_tenia integer not null default 0,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'autorizado', 'rechazado')),
  pedido_por uuid,
  pedido timestamptz not null default now(),
  resuelto_por uuid,
  resuelto timestamptz,
  nota text,
  pago_id bigint
);
create index if not exists pagos_anteriores_credito on public.pagos_anteriores (credito_id);
alter table public.pagos_anteriores enable row level security;
revoke all on public.pagos_anteriores from public, anon, authenticated;
grant select on public.pagos_anteriores to authenticated;
drop policy if exists leer_ambito on public.pagos_anteriores;
create policy leer_ambito on public.pagos_anteriores for select to authenticated
  using (credito_id in (select c.id from public.creditos c join public.clientes cl on cl.id = c.cliente_id where cl.ruta_id in (select public.mis_rutas())));

-- 3 · Los candados de los pagos dejan pasar SÓLO el pago que se acaba de autorizar
create or replace function public.pago_autorizado(p_credito integer, p_fecha date, p_monto numeric) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pagos_anteriores a
                  where a.id = nullif(current_setting('nexus.pago_anterior', true), '')::bigint
                    and a.estado = 'autorizado' and a.pago_id is null
                    and a.credito_id = p_credito and a.fecha = p_fecha and a.monto = p_monto);
$$;
revoke all on function public.pago_autorizado(integer, date, numeric) from public, anon, authenticated;

create or replace function public.antes_de_pago() returns trigger
language plpgsql security definer set search_path = public as $$
declare s numeric;
begin
  if auth.uid() is not null and not public.pago_autorizado(new.credito_id, new.fecha, new.monto) then
    new.registrado_por := auth.uid();
    if not public.es_administrador() or new.fecha is null then new.fecha := public.fecha_operativa(); end if;
  end if;
  if new.fecha is null then new.fecha := public.fecha_operativa(); end if;
  select saldo into s from public.creditos where id = new.credito_id for update;
  if s is null then raise exception 'El crédito no existe.'; end if;
  if new.monto > s + 0.01 then raise exception 'El pago (%) es mayor que el saldo del crédito (%).', new.monto, s; end if;
  return new;
end $$;

create or replace function public.caja_abierta_pago() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or new.tipo <> 'cuota' then return new; end if;
  if public.pago_autorizado(new.credito_id, new.fecha, new.monto) then return new; end if;
  if public.caja_cerrada() then
    raise exception 'La caja cerró a las %. Los pagos se vuelven a registrar mañana.', public.hora_cierre_txt();
  end if;
  if exists (select 1 from public.pagos p where p.credito_id = new.credito_id and p.monto = new.monto and p.tipo = 'cuota'
                and p.registrado_por = auth.uid() and p.creado > now() - interval '2 minutes') then
    raise exception 'Ese pago ya quedó registrado hace un momento. Actualiza la página antes de capturarlo otra vez.';
  end if;
  return new;
end $$;

-- 4 · Pasar a pagos lo autorizado (uso interno)
create or replace function public.aplicar_pago_anterior(p_id bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare a public.pagos_anteriores; v_pago bigint; n integer;
begin
  select * into a from public.pagos_anteriores where id = p_id;
  select count(*) into n from public.pagos where credito_id = a.credito_id and fecha = a.fecha and tipo = 'cuota';
  if n > a.ya_tenia then raise exception 'Después de pedirlo ya se registró un pago de ese día. Revísalo: si es el mismo, recházalo.'; end if;
  perform set_config('nexus.pago_anterior', p_id::text, true);
  insert into public.pagos (credito_id, fecha, monto, tipo, registrado_por, observacion)
  values (a.credito_id, a.fecha, a.monto, 'cuota', a.pedido_por,
          left('Pago del ' || to_char(a.fecha, 'DD/MM/YYYY') || ' registrado después, con autorización. ' || a.motivo, 500))
  returning id into v_pago;
  perform set_config('nexus.pago_anterior', '', true);
  update public.pagos_anteriores set pago_id = v_pago where id = p_id;
  return v_pago;
end $$;
revoke all on function public.aplicar_pago_anterior(bigint) from public, anon, authenticated;

-- 5 · Pedir. Si quien lo captura puede autorizar, entra de una vez
create or replace function public.pedir_pago_anterior(p_credito integer, p_fecha date, p_monto numeric, p_motivo text, p_otro boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.creditos; r smallint; v_aut boolean := public.tiene_permiso('autorizar_pagos_anteriores'); v_ini date; n integer; v_id bigint; v_pago bigint;
begin
  if not (public.tiene_permiso('registrar_pagos') or v_aut) then raise exception 'Tu cargo no puede registrar pagos.'; end if;
  select * into c from public.creditos where id = p_credito for update;
  if c.id is null then raise exception 'El crédito no existe.'; end if;
  select ruta_id into r from public.clientes where id = c.cliente_id;
  if r is null or r not in (select public.mis_rutas()) then raise exception 'Ese crédito no es de tu ámbito.'; end if;
  if p_fecha is null then raise exception 'Elige el día en que pagó el cliente.'; end if;
  if p_fecha >= public.fecha_operativa() then raise exception 'Aquí sólo van pagos de días anteriores. El de hoy se registra con «Cobrar».'; end if;
  if p_fecha <= c.fecha_inicio then raise exception 'Ese día el crédito todavía no empezaba a pagarse.'; end if;
  if c.origen = 'migrado' then
    select min(p.fecha) into v_ini from public.pagos p join public.creditos x on x.id = p.credito_id join public.clientes k on k.id = x.cliente_id
     where k.ruta_id = r and x.origen = 'migrado' and p.tipo = 'cuota';
    if p_fecha < v_ini then raise exception 'Ese día se cobraba en el sistema anterior y ya viene contado en su saldo.'; end if;
  end if;
  if coalesce(p_monto, 0) <= 0 then raise exception 'El monto debe ser mayor a cero.'; end if;
  if p_monto <> round(p_monto, 2) then raise exception 'El monto lleva máximo dos decimales.'; end if;
  if p_monto > c.saldo + 0.01 then raise exception 'El pago no puede ser mayor a lo que debe el cliente.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe por qué no se registró ese día.'; end if;
  if exists (select 1 from public.pagos_anteriores where credito_id = p_credito and fecha = p_fecha and estado = 'pendiente') then
    raise exception 'Ya hay un pago de ese día esperando autorización.';
  end if;
  select count(*) into n from public.pagos where credito_id = p_credito and fecha = p_fecha and tipo = 'cuota';
  if n > 0 and not coalesce(p_otro, false) then raise exception 'Ese día ya tiene un pago registrado. Si el cliente dio otro, márcalo en la casilla.'; end if;
  insert into public.pagos_anteriores (credito_id, fecha, monto, motivo, ya_tenia, pedido_por, estado, resuelto_por, resuelto)
  values (p_credito, p_fecha, p_monto, left(trim(p_motivo), 300), n, auth.uid(), case when v_aut then 'autorizado' else 'pendiente' end,
          case when v_aut then auth.uid() end, case when v_aut then now() end)
  returning id into v_id;
  if v_aut then v_pago := public.aplicar_pago_anterior(v_id);
  else
    insert into public.bitacora (usuario, accion, tabla, registro, detalle)
    values (auth.uid(), 'Pago de otro día: pedido', 'pagos_anteriores', v_id::text,
            public.pesos(p_monto) || ' del ' || to_char(p_fecha, 'DD/MM/YYYY') || ' al crédito #' || p_credito || ' · ' || left(trim(p_motivo), 300));
  end if;
  return jsonb_build_object('id', v_id, 'estado', case when v_aut then 'autorizado' else 'pendiente' end, 'pago_id', v_pago);
end $$;

-- 6 · Autorizar o rechazar
create or replace function public.resolver_pago_anterior(p_id bigint, p_autoriza boolean, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.pagos_anteriores; r smallint; v_pago bigint;
begin
  if not public.tiene_permiso('autorizar_pagos_anteriores') then raise exception 'Tu cargo no puede autorizar pagos de otro día.'; end if;
  select * into a from public.pagos_anteriores where id = p_id for update;
  if a.id is null then raise exception 'Ese pago por autorizar no existe.'; end if;
  select k.ruta_id into r from public.creditos c join public.clientes k on k.id = c.cliente_id where c.id = a.credito_id;
  if r is null or r not in (select public.mis_rutas()) then raise exception 'Ese pago no es de tu ámbito.'; end if;
  if a.estado <> 'pendiente' then raise exception 'Ese pago ya se había resuelto. Actualiza la página.'; end if;
  if p_autoriza is null then raise exception 'Elige si lo autorizas o lo rechazas.'; end if;
  if not p_autoriza and length(trim(coalesce(p_nota, ''))) < 3 then raise exception 'Escribe por qué lo rechazas.'; end if;
  update public.pagos_anteriores set estado = case when p_autoriza then 'autorizado' else 'rechazado' end, resuelto_por = auth.uid(), resuelto = now(),
         nota = nullif(left(trim(coalesce(p_nota, '')), 300), '') where id = p_id;
  if p_autoriza then v_pago := public.aplicar_pago_anterior(p_id); end if;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Pago de otro día: ' || case when p_autoriza then 'autorizado' else 'rechazado' end, 'pagos_anteriores', p_id::text,
          public.pesos(a.monto) || ' del ' || to_char(a.fecha, 'DD/MM/YYYY') || ' al crédito #' || a.credito_id || coalesce(' · ' || nullif(left(trim(p_nota), 300), ''), ''));
  return jsonb_build_object('id', p_id, 'estado', case when p_autoriza then 'autorizado' else 'rechazado' end, 'pago_id', v_pago);
end $$;

revoke all on function public.pedir_pago_anterior(integer, date, numeric, text, boolean), public.resolver_pago_anterior(bigint, boolean, text) from public, anon;
grant execute on function public.pedir_pago_anterior(integer, date, numeric, text, boolean), public.resolver_pago_anterior(bigint, boolean, text) to authenticated;

-- Verificación (sólo lee): debe salir  gerente · 2 · 2 · 0
select (select string_agg(rol, ', ' order by rol) from public.permisos where permiso = 'autorizar_pagos_anteriores' and permitido) as cargos_que_autorizan,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('pedir_pago_anterior', 'resolver_pago_anterior')) as funciones,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('antes_de_pago', 'caja_abierta_pago') and prosrc like '%pago_autorizado%') as candados,
       (select count(*) from public.pagos_anteriores where estado = 'pendiente') as por_autorizar;
