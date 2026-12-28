-- Sistema de crédito y cobranza · Corregir pagos, sólo el administrador (NXUS AI)
-- Se corre DESPUÉS de 37_pagos_de_otro_dia.sql. Se puede volver a correr sin perder nada.
--
--   · El administrador agrega un pago que faltaba, cambia el día o el monto de uno mal capturado, o lo quita. Siempre con motivo.
--   · Ningún empleado puede: no depende de los permisos por cargo ni por persona, lo revisa la base de datos.
--   · Se apaga o se enciende en Administración → Permisos → «Sólo del administrador».
--   · El gerente deja de autorizar pagos de otro día. Los asesores los siguen pidiendo y los autoriza el administrador.
--   · Toda corrección guarda cómo estaba antes, quién la hizo, cuándo y por qué.
-- No borra ni cambia ningún pago que ya exista.

-- 1 · El interruptor (y el gerente deja de autorizar; sólo la primera vez, para respetar lo que se decida después)
do $$
begin
  if not exists (select 1 from public.permisos where rol = 'dueno' and permiso = 'corregir_pagos') then
    update public.permisos set permitido = false, actualizado = now() where permiso = 'autorizar_pagos_anteriores' and permitido;
    delete from public.permisos_usuario where permiso = 'autorizar_pagos_anteriores';
    insert into public.permisos (rol, permiso, permitido) values ('dueno', 'corregir_pagos', true);
  end if;
end $$;

create or replace function public.puede_corregir_pagos() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.mi_rol() = 'soporte'
      or (public.mi_rol() = 'dueno' and (select permitido from public.permisos where rol = 'dueno' and permiso = 'corregir_pagos')), false);
$$;

create or replace function public.activar_correccion_pagos(p_si boolean) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(public.mi_rol(), '') not in ('dueno', 'soporte') then raise exception 'Sólo el administrador puede cambiar esto.'; end if;
  if p_si is null then raise exception 'Elige si se enciende o se apaga.'; end if;
  update public.permisos set permitido = p_si, actualizado = now(), actualizado_por = auth.uid() where rol = 'dueno' and permiso = 'corregir_pagos';
  return p_si;
end $$;

-- 2 · Lo corregido se guarda junto con lo cancelado
alter table public.reversos drop constraint if exists reversos_tipo_check;
alter table public.reversos add constraint reversos_tipo_check check (tipo in ('pago', 'desembolso', 'correccion'));

-- 3 · Fecha libre en un pago: sólo quien puede corregir (antes también dirección)
create or replace function public.antes_de_pago() returns trigger
language plpgsql security definer set search_path = public as $$
declare s numeric;
begin
  if auth.uid() is not null and not public.pago_autorizado(new.credito_id, new.fecha, new.monto) then
    new.registrado_por := auth.uid();
    if not public.puede_corregir_pagos() or new.fecha is null then new.fecha := public.fecha_operativa(); end if;
  end if;
  if new.fecha is null then new.fecha := public.fecha_operativa(); end if;
  select saldo into s from public.creditos where id = new.credito_id for update;
  if s is null then raise exception 'El crédito no existe.'; end if;
  if new.monto > s + 0.01 then raise exception 'El pago (%) es mayor que el saldo del crédito (%).', new.monto, s; end if;
  return new;
end $$;

-- 4 · Pagos de otro día: entran directo sólo si los captura quien puede corregir; los demás los piden
create or replace function public.pedir_pago_anterior(p_credito integer, p_fecha date, p_monto numeric, p_motivo text, p_otro boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c public.creditos; r smallint; v_aut boolean := public.puede_corregir_pagos(); v_ini date; n integer; v_id bigint; v_pago bigint;
begin
  if not (public.tiene_permiso('registrar_pagos') or v_aut) then raise exception 'Tu cargo no puede registrar pagos.'; end if;
  select * into c from public.creditos where id = p_credito for update;
  if c.id is null then raise exception 'El crédito no existe.'; end if;
  select ruta_id into r from public.clientes where id = c.cliente_id;
  if r is null or r not in (select public.mis_rutas()) then raise exception 'Ese crédito no es de tu ámbito.'; end if;
  if p_fecha is null then raise exception 'Elige el día en que pagó el cliente.'; end if;
  if p_fecha > public.fecha_operativa() then raise exception 'Ese día todavía no llega.'; end if;
  if p_fecha = public.fecha_operativa() and not v_aut then raise exception 'Aquí sólo van pagos de días anteriores. El de hoy se registra con «Cobrar».'; end if;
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

create or replace function public.resolver_pago_anterior(p_id bigint, p_autoriza boolean, p_nota text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a public.pagos_anteriores; r smallint; v_pago bigint;
begin
  if not public.tiene_permiso('autorizar_pagos_anteriores') then raise exception 'Tu cargo no puede autorizar pagos de otro día.'; end if;
  select * into a from public.pagos_anteriores where id = p_id for update;
  if a.id is null then raise exception 'Ese pago por autorizar no existe.'; end if;
  select k.ruta_id into r from public.creditos c join public.clientes k on k.id = c.cliente_id where c.id = a.credito_id;
  if r is null or r not in (select public.mis_rutas()) then raise exception 'Ese pago no es de tu ámbito.'; end if;
  if a.pedido_por = auth.uid() and not public.puede_corregir_pagos() then raise exception 'Lo que pediste tú lo tiene que autorizar otra persona.'; end if;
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

-- 5 · Cambiar el día o el monto de un pago mal capturado
create or replace function public.corregir_pago(p_pago bigint, p_fecha date, p_monto numeric, p_motivo text, p_otro boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare g public.pagos; c public.creditos; r smallint; v_ini date; v_saldo numeric; v_txt text;
begin
  if not public.puede_corregir_pagos() then raise exception 'Sólo el administrador puede corregir pagos.'; end if;
  if length(trim(coalesce(p_motivo, ''))) < 3 then raise exception 'Escribe el motivo de la corrección.'; end if;
  select cr.* into c from public.creditos cr join public.pagos p on p.credito_id = cr.id where p.id = p_pago for update of cr;
  select * into g from public.pagos where id = p_pago for update;
  if g.id is null then raise exception 'El pago no existe. Actualiza la página.'; end if;
  if g.tipo <> 'cuota' then raise exception 'Ese movimiento es la liquidación de una renovación: se quita revirtiendo el desembolso.'; end if;
  if p_fecha is null then raise exception 'Elige el día del pago.'; end if;
  if coalesce(p_monto, 0) <= 0 then raise exception 'El monto debe ser mayor a cero.'; end if;
  if p_monto <> round(p_monto, 2) then raise exception 'El monto lleva máximo dos decimales.'; end if;
  if p_fecha = g.fecha and p_monto = g.monto then raise exception 'No cambiaste ni el día ni el monto.'; end if;
  if p_fecha <> g.fecha then
    if p_fecha > public.fecha_operativa() then raise exception 'Ese día todavía no llega.'; end if;
    if p_fecha <= c.fecha_inicio then raise exception 'Ese día el crédito todavía no empezaba a pagarse.'; end if;
    if c.origen = 'migrado' then
      select ruta_id into r from public.clientes where id = c.cliente_id;
      select min(p.fecha) into v_ini from public.pagos p join public.creditos x on x.id = p.credito_id join public.clientes k on k.id = x.cliente_id
       where k.ruta_id = r and x.origen = 'migrado' and p.tipo = 'cuota';
      if p_fecha < v_ini then raise exception 'Ese día se cobraba en el sistema anterior y ya viene contado en su saldo.'; end if;
    end if;
    if not coalesce(p_otro, false) and exists (select 1 from public.pagos where credito_id = c.id and fecha = p_fecha and tipo = 'cuota' and id <> g.id) then
      raise exception 'Ese día ya tiene otro pago registrado. Si son dos pagos distintos, márcalo en la casilla.';
    end if;
  end if;
  v_saldo := round(c.saldo + g.monto - p_monto, 2);
  if v_saldo < 0 then raise exception 'El pago no puede ser mayor a lo que debe el cliente.'; end if;
  if v_saldo > c.saldo and exists (select 1 from public.creditos where credito_anterior_id = c.id) then
    raise exception 'Ese crédito ya se renovó: bajarle un pago dejaría una deuda que ya se liquidó.';
  end if;
  v_txt := public.pesos(g.monto) || ' del ' || to_char(g.fecha, 'DD/MM/YYYY') || ' → ' || public.pesos(p_monto) || ' del ' || to_char(p_fecha, 'DD/MM/YYYY') || ' · ' || left(trim(p_motivo), 300);
  insert into public.reversos (tipo, motivo, datos) values ('correccion', v_txt, to_jsonb(g) || jsonb_build_object('nueva_fecha', p_fecha, 'nuevo_monto', p_monto));
  update public.pagos set fecha = p_fecha, monto = p_monto where id = g.id;
  update public.creditos set saldo = v_saldo, cuotas_pagadas = greatest(0, least(num_cuotas, floor((total_pagar - v_saldo) / cuota + 0.0001)))::smallint,
         ultimo_pago = (select max(p.fecha) from public.pagos p where p.credito_id = c.id) where id = c.id;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle) values (auth.uid(), 'Pago corregido', 'pagos', g.id::text, 'Crédito #' || c.id || ' · ' || v_txt);
  return jsonb_build_object('pago_id', g.id, 'saldo', v_saldo);
end $$;

revoke all on function public.puede_corregir_pagos(), public.activar_correccion_pagos(boolean), public.corregir_pago(bigint, date, numeric, text, boolean) from public, anon;
grant execute on function public.puede_corregir_pagos(), public.activar_correccion_pagos(boolean), public.corregir_pago(bigint, date, numeric, text, boolean) to authenticated;

-- Verificación (sólo lee): debe salir  true · 0 · 3. Las dos últimas columnas dicen cuántas personas pueden corregir y qué cargos cancelan pagos
select (select permitido from public.permisos where rol = 'dueno' and permiso = 'corregir_pagos') as correccion_encendida,
       (select count(*) from public.permisos where permiso = 'autorizar_pagos_anteriores' and permitido)
         + (select count(*) from public.permisos_usuario where permiso = 'autorizar_pagos_anteriores' and permitido) as empleados_que_autorizan,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('corregir_pago', 'activar_correccion_pagos', 'puede_corregir_pagos')) as funciones,
       (select count(*) from public.perfiles where rol = 'dueno' and activo) as cuentas_de_administrador,
       coalesce((select string_agg(rol, ', ' order by rol) from public.permisos where permiso = 'cancelar_pagos' and permitido and rol <> 'dueno'), 'ninguno') as cargos_que_cancelan_pagos;
