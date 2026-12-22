-- Sistema de crédito y cobranza · Aval del crédito, antigüedad del negocio y CURP en mayúsculas (NXUS AI)
-- Se puede correr más de una vez. No borra clientes, créditos, pagos ni documentos.
--
--   · La solicitud pregunta «¿El crédito requiere aval?». Con «Sí» se capturan sus datos y sus documentos.
--   · Mesa de control revisa al aval: lo autoriza, pide correcciones o lo rechaza.
--   · Sin aval autorizado y con sus documentos completos no se autoriza el crédito.
--   · Sin el pagaré firmado por el aval no se entrega el dinero.
--   · Por CURP se ve qué otros créditos respalda ya esa persona, en toda la empresa.
--   · En una renovación con el mismo aval sus documentos se toman del crédito anterior;
--     el video de aceptación, el pagaré y el aviso de privacidad se piden otra vez.
--   · La CURP se guarda siempre en mayúsculas (clientes, solicitudes, avales y personal).

-- ---------------------------------------------------------------------------
-- 1. Columnas
-- ---------------------------------------------------------------------------
alter table public.solicitudes
  add column if not exists requiere_aval boolean not null default false,
  add column if not exists aval jsonb,
  add column if not exists aval_estado text,
  add column if not exists aval_motivo text,
  add column if not exists aval_revisado_por uuid,
  add column if not exists aval_revisado timestamptz,
  add column if not exists antiguedad_negocio_meses integer;

alter table public.solicitudes drop constraint if exists solicitudes_aval_estado_check;
alter table public.solicitudes add constraint solicitudes_aval_estado_check
  check (aval_estado is null or aval_estado in ('pendiente', 'autorizado', 'observado', 'rechazado'));
alter table public.solicitudes drop constraint if exists solicitudes_antiguedad_check;
alter table public.solicitudes add constraint solicitudes_antiguedad_check
  check (antiguedad_negocio_meses is null or antiguedad_negocio_meses between 0 and 1200);
create index if not exists solicitudes_aval_curp on public.solicitudes ((upper(aval->>'curp'))) where requiere_aval;

-- ---------------------------------------------------------------------------
-- 2. Qué documentos lleva el aval
-- ---------------------------------------------------------------------------
create or replace function public.documentos_aval() returns text[] language sql immutable as $$
  select array['Aval · INE (frente)', 'Aval · INE (reverso)', 'Aval · CURP', 'Aval · Comprobante de domicilio', 'Aval · Comprobante de ingresos',
               'Aval · Foto en su domicilio', 'Aval · Evidencia de actividad económica', 'Aval · Video de aceptación',
               'Aval · Aviso de privacidad y consentimiento', 'Aval · Pagaré firmado'];
$$;
-- Los que mesa necesita para autorizar (el pagaré se firma por el monto autorizado y se exige al entregar)
create or replace function public.documentos_aval_obligatorios() returns text[] language sql immutable as $$
  select array_remove(public.documentos_aval(), 'Aval · Pagaré firmado');
$$;
-- Los que se toman del crédito anterior cuando el aval es la misma persona (la aceptación y las firmas se piden de nuevo)
create or replace function public.documentos_aval_reusables() returns text[] language sql immutable as $$
  select array['Aval · INE (frente)', 'Aval · INE (reverso)', 'Aval · CURP', 'Aval · Comprobante de domicilio', 'Aval · Comprobante de ingresos',
               'Aval · Foto en su domicilio', 'Aval · Evidencia de actividad económica'];
$$;

create or replace function public.a_numero(t text) returns numeric language plpgsql immutable as $$
begin
  return nullif(trim(t), '')::numeric;
exception when others then return null;
end $$;
create or replace function public.a_fecha(t text) returns date language plpgsql immutable as $$
begin
  return nullif(trim(t), '')::date;
exception when others then return null;
end $$;

-- Documentos del aval que faltan en una solicitud (sin el pagaré)
create or replace function public.aval_docs_faltan(p_sol integer) returns text[]
language sql stable security definer set search_path = public as $$
  select array_agg(replace(c, 'Aval · ', '') order by o) from unnest(public.documentos_aval_obligatorios()) with ordinality as t(c, o)
   where not exists (select 1 from public.documentos d where d.tipo = 'solicitud' and d.entidad_id = p_sol and d.categoria = c and d.reemplazado is null);
$$;

-- Datos del aval que faltan o están mal
create or replace function public.aval_falta(s public.solicitudes) returns text[]
language plpgsql stable set search_path = public as $$
declare a jsonb := coalesce(s.aval, '{}'::jsonb); f text[] := '{}'; v_nac date := public.a_fecha(a->>'fecha_nacimiento');
begin
  if length(trim(coalesce(a->>'nombre', ''))) < 5 then f := array_append(f, 'nombre completo'); end if;
  if coalesce(a->>'curp', '') !~ '^[A-Z]{4}[0-9]{6}[HMX][A-Z]{5}[0-9A-Z][0-9]$' then f := array_append(f, 'CURP (18 caracteres)');
  elsif upper(coalesce(s.curp, '')) = a->>'curp' then f := array_append(f, 'el aval no puede ser el mismo cliente'); end if;
  if v_nac is null then f := array_append(f, 'fecha de nacimiento');
  elsif v_nac > (current_date - interval '18 years') then f := array_append(f, 'el aval debe ser mayor de edad'); end if;
  if length(regexp_replace(coalesce(a->>'telefono', ''), '\D', '', 'g')) < 10 then f := array_append(f, 'teléfono a 10 dígitos'); end if;
  if length(trim(coalesce(a->>'domicilio', ''))) < 10 then f := array_append(f, 'domicilio completo'); end if;
  if length(trim(coalesce(a->>'parentesco', ''))) < 2 then f := array_append(f, 'parentesco o relación'); end if;
  if length(trim(coalesce(a->>'ocupacion', ''))) < 2 then f := array_append(f, 'ocupación'); end if;
  if coalesce(public.a_numero(a->>'ingresos'), 0) <= 0 then f := array_append(f, 'ingresos semanales'); end if;
  if public.a_numero(a->>'gastos') is null or public.a_numero(a->>'gastos') < 0 then f := array_append(f, 'gastos semanales'); end if;
  return nullif(f, '{}');
end $$;

-- ---------------------------------------------------------------------------
-- 3. Reglas al guardar la solicitud
-- ---------------------------------------------------------------------------
create or replace function public.aval_antes() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_rpc boolean := coalesce(current_setting('app.aval_rpc', true), '') = '1';
  falta text[];
begin
  -- La CURP siempre en mayúsculas y sin espacios
  if new.curp is not null then new.curp := nullif(upper(regexp_replace(new.curp, '\s', '', 'g')), ''); end if;

  if not coalesce(new.requiere_aval, false) then
    new.requiere_aval := false; new.aval := null; new.aval_estado := null; new.aval_motivo := null; new.aval_revisado_por := null; new.aval_revisado := null;
  else
    new.aval := coalesce(new.aval, '{}'::jsonb)
      || jsonb_build_object('curp', upper(regexp_replace(coalesce(new.aval->>'curp', ''), '\s', '', 'g')),
                            'neto', coalesce(public.a_numero(new.aval->>'ingresos'), 0) - coalesce(public.a_numero(new.aval->>'gastos'), 0));
    if tg_op = 'INSERT' or not old.requiere_aval then
      new.aval_estado := 'pendiente'; new.aval_motivo := null; new.aval_revisado_por := null; new.aval_revisado := null;
    elsif (new.aval - 'neto') is distinct from (old.aval - 'neto') and not v_rpc then
      -- Cambiaron sus datos: mesa lo vuelve a revisar. A un aval rechazado sólo lo releva otra persona.
      if old.aval_estado = 'rechazado' and (new.aval->>'curp') = (old.aval->>'curp') then
        new.aval_estado := old.aval_estado; new.aval_motivo := old.aval_motivo; new.aval_revisado_por := old.aval_revisado_por; new.aval_revisado := old.aval_revisado;
      else
        new.aval_estado := 'pendiente'; new.aval_motivo := null; new.aval_revisado_por := null; new.aval_revisado := null;
      end if;
    elsif not v_rpc then
      -- La revisión del aval sólo la cambia mesa de control con sus botones
      new.aval_estado := old.aval_estado; new.aval_motivo := old.aval_motivo; new.aval_revisado_por := old.aval_revisado_por; new.aval_revisado := old.aval_revisado;
    end if;
  end if;

  -- Ya aprobado el crédito, el aval queda ligado para siempre
  if tg_op = 'UPDATE' and old.estado in ('autorizada', 'desembolsada') and auth.uid() is not null
     and (new.requiere_aval is distinct from old.requiere_aval or (new.aval - 'neto') is distinct from (old.aval - 'neto')) then
    raise exception 'El crédito ya se aprobó: el aval ya no se cambia.';
  end if;

  -- Al enviar a mesa de control
  if tg_op = 'UPDATE' and new.estado = 'revision' and old.estado in ('borrador', 'observada') then
    if new.requiere_aval then
      falta := public.aval_falta(new);
      if falta is not null then raise exception 'Faltan datos del aval: %.', left(array_to_string(falta, ', '), 120); end if;
      if new.aval_estado = 'rechazado' then raise exception 'Mesa de control rechazó a este aval. Captura a otra persona como aval.'; end if;
      falta := public.aval_docs_faltan(new.id);
      if falta is not null then
        raise exception 'Faltan % documentos del aval: %.', cardinality(falta), left(array_to_string(falta[1:3], ', '), 100) || case when cardinality(falta) > 3 then ' y más' else '' end;
      end if;
      if new.aval_estado = 'observado' then new.aval_estado := 'pendiente'; end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists aval_antes on public.solicitudes;
create trigger aval_antes before insert or update on public.solicitudes
  for each row execute function public.aval_antes();

-- Documentos del mismo aval en el crédito anterior del cliente: se toman solos (menos aceptación y firmas)
create or replace function public.reusar_documentos_aval(p_sol integer) returns integer
language plpgsql security definer set search_path = public as $$
declare
  s public.solicitudes; v_cliente integer; n integer;
  v_dias integer := coalesce(public.param('comprobante_vigencia_dias'), 90)::int;
begin
  select * into s from public.solicitudes where id = p_sol;
  if s.id is null or not s.requiere_aval or s.credito_anterior_id is null or coalesce(s.aval->>'curp', '') = '' then return 0; end if;
  select cliente_id into v_cliente from public.creditos where id = s.credito_anterior_id;
  v_cliente := coalesce(v_cliente, s.cliente_id);
  if v_cliente is null then return 0; end if;
  insert into public.documentos (tipo, entidad_id, categoria, nombre, path, mime, tamano, subido_por, creado, es_demo, origen_id)
  select distinct on (d.categoria)
         'solicitud', s.id, d.categoria, d.nombre, d.path, d.mime, d.tamano, d.subido_por, d.creado, s.es_demo, coalesce(d.origen_id, d.id)
    from public.documentos d
   where d.tipo = 'solicitud' and d.reemplazado is null and d.categoria = any(public.documentos_aval_reusables())
     and (d.categoria <> 'Aval · Comprobante de domicilio' or d.creado >= now() - make_interval(days => v_dias))
     and d.entidad_id in (select x.id from public.solicitudes x
                           where x.id <> s.id and x.requiere_aval and upper(x.aval->>'curp') = upper(s.aval->>'curp')
                             and (x.cliente_id = v_cliente or x.id in (select solicitud_id from public.creditos where cliente_id = v_cliente and solicitud_id is not null)))
     and not exists (select 1 from public.documentos y where y.tipo = 'solicitud' and y.entidad_id = s.id and y.categoria = d.categoria and y.reemplazado is null)
   order by d.categoria, d.creado desc
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Historial de cambios del aval y documentos que ya no corresponden
create or replace function public.aval_despues() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  det text; k text;
  et jsonb := '{"nombre":"nombre","curp":"CURP","fecha_nacimiento":"fecha de nacimiento","telefono":"teléfono","domicilio":"domicilio","parentesco":"parentesco","ocupacion":"ocupación","ingresos":"ingresos","gastos":"gastos"}';
  v_nuevo boolean := new.requiere_aval and (tg_op = 'INSERT' or not old.requiere_aval);
  v_otro boolean := tg_op = 'UPDATE' and old.requiere_aval and (not new.requiere_aval or (new.aval->>'curp') is distinct from (old.aval->>'curp'));
begin
  if v_otro then
    -- Era otra persona (o ya no lleva aval): sus documentos pasan al historial, no se borran
    update public.documentos set reemplazado = now(), reemplazado_por = auth.uid()
     where tipo = 'solicitud' and entidad_id = new.id and categoria like 'Aval · %' and reemplazado is null;
    insert into public.bitacora (usuario, accion, tabla, registro, detalle)
    values (auth.uid(), case when new.requiere_aval then 'Aval cambiado por otra persona' else 'Aval retirado' end, 'solicitudes', new.id::text,
            left('Solicitud #' || new.id || ' · antes: ' || coalesce(old.aval->>'nombre', '') || ' (' || coalesce(old.aval->>'curp', '') || ')'
              || case when new.requiere_aval then ' · ahora: ' || coalesce(new.aval->>'nombre', '') || ' (' || coalesce(new.aval->>'curp', '') || ')' else '' end, 500));
  end if;
  if v_nuevo then
    insert into public.bitacora (usuario, accion, tabla, registro, detalle)
    values (auth.uid(), 'Aval capturado', 'solicitudes', new.id::text,
            left('Solicitud #' || new.id || ' · ' || new.cliente_nombre || ' · aval: ' || coalesce(new.aval->>'nombre', '') || ' (' || coalesce(new.aval->>'curp', '') || ') · ' || coalesce(new.aval->>'parentesco', ''), 500));
  elsif tg_op = 'UPDATE' and new.requiere_aval and not v_otro and (new.aval - 'neto') is distinct from (old.aval - 'neto') then
    for k in select jsonb_object_keys(et) loop
      if (new.aval->>k) is distinct from (old.aval->>k) then
        det := coalesce(det || ' · ', '') || (et->>k) || ': ' || coalesce(nullif(old.aval->>k, ''), '—') || ' → ' || coalesce(nullif(new.aval->>k, ''), '—');
      end if;
    end loop;
    if det is not null then
      insert into public.bitacora (usuario, accion, tabla, registro, detalle)
      values (auth.uid(), 'Aval modificado', 'solicitudes', new.id::text, left('Solicitud #' || new.id || ' · ' || det, 500));
    end if;
  end if;
  if new.requiere_aval and (v_nuevo or v_otro) then perform public.reusar_documentos_aval(new.id); end if;
  return null;
end $$;
drop trigger if exists aval_despues on public.solicitudes;
create trigger aval_despues after insert or update on public.solicitudes
  for each row execute function public.aval_despues();

-- Si cambian un documento del aval que mesa ya había autorizado, mesa lo vuelve a revisar
create or replace function public.aval_documento_nuevo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'solicitud' and new.categoria like 'Aval · %' and new.categoria <> 'Aval · Pagaré firmado' and new.origen_id is null then
    perform set_config('app.aval_rpc', '1', true);
    update public.solicitudes set aval_estado = 'pendiente', aval_revisado_por = null, aval_revisado = null
     where id = new.entidad_id and requiere_aval and aval_estado = 'autorizado' and estado in ('borrador', 'revision', 'observada');
    perform set_config('app.aval_rpc', '', true);
  end if;
  return null;
end $$;
drop trigger if exists aval_documento_nuevo on public.documentos;
create trigger aval_documento_nuevo after insert on public.documentos
  for each row execute function public.aval_documento_nuevo();

-- ---------------------------------------------------------------------------
-- 4. Mesa de control revisa al aval
-- ---------------------------------------------------------------------------
create or replace function public.resolver_aval(p_id integer, p_accion text, p_motivo text default null) returns text
language plpgsql security definer set search_path = public as $$
declare s public.solicitudes; falta text[]; m text := nullif(trim(coalesce(p_motivo, '')), '');
begin
  if not public.tiene_permiso('resolver_solicitudes') then raise exception 'Tu cargo no tiene permiso para revisar avales.'; end if;
  select * into s from public.solicitudes where id = p_id for update;
  if s.id is null then raise exception 'La solicitud no existe.'; end if;
  if not s.requiere_aval then raise exception 'Esta solicitud no lleva aval.'; end if;
  if s.estado <> 'revision' then raise exception 'La solicitud no está en revisión de mesa de control.'; end if;
  if p_accion not in ('autorizar', 'corregir', 'rechazar') then raise exception 'Acción no válida.'; end if;
  if p_accion <> 'autorizar' and m is null then raise exception 'Escribe el motivo.'; end if;

  if p_accion = 'autorizar' then
    falta := public.aval_falta(s);
    if falta is not null then raise exception 'Faltan datos del aval: %.', left(array_to_string(falta, ', '), 120); end if;
    falta := public.aval_docs_faltan(s.id);
    if falta is not null then
      raise exception 'Faltan % documentos del aval: %.', cardinality(falta), left(array_to_string(falta[1:3], ', '), 100) || case when cardinality(falta) > 3 then ' y más' else '' end;
    end if;
  end if;

  perform set_config('app.aval_rpc', '1', true);
  if p_accion = 'autorizar' then
    update public.solicitudes set aval_estado = 'autorizado', aval_motivo = m, aval_revisado_por = auth.uid(), aval_revisado = now() where id = p_id;
  elsif p_accion = 'corregir' then
    update public.solicitudes set aval_estado = 'observado', aval_motivo = m, aval_revisado_por = auth.uid(), aval_revisado = now(),
           estado = 'observada', motivo = 'Aval: ' || m, revisado_por = auth.uid(), revisado = now() where id = p_id;
  else
    update public.solicitudes set aval_estado = 'rechazado', aval_motivo = m, aval_revisado_por = auth.uid(), aval_revisado = now(),
           estado = 'observada', motivo = 'Aval rechazado: ' || m, revisado_por = auth.uid(), revisado = now() where id = p_id;
  end if;
  perform set_config('app.aval_rpc', '', true);
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), case p_accion when 'autorizar' then 'Aval autorizado' when 'corregir' then 'Aval: corrección solicitada' else 'Aval rechazado' end, 'solicitudes', p_id::text,
          left('Solicitud #' || p_id || ' · ' || s.cliente_nombre || ' · aval: ' || coalesce(s.aval->>'nombre', '') || ' (' || coalesce(s.aval->>'curp', '') || ')' || coalesce(' · ' || m, ''), 500));
  return case p_accion when 'autorizar' then 'autorizado' when 'corregir' then 'observado' else 'rechazado' end;
end $$;

-- Sin aval autorizado y con sus documentos completos, el crédito no se autoriza
do $$
declare src text; ancla text := E'    v_monto := coalesce(p_monto, s.monto_autorizado, s.monto);\n';
begin
  select pg_get_functiondef('public.resolver_solicitud(integer, text, text, numeric)'::regprocedure) into src;
  if src like '%aval_docs_faltan%' then return; end if;
  if (length(src) - length(replace(src, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo actualizar resolver_solicitud: avisa a soporte.';
  end if;
  execute replace(src, ancla,
    E'    if s.requiere_aval then\n'
    || E'      if public.aval_docs_faltan(s.id) is not null then raise exception ''Faltan documentos del aval: no se puede autorizar el crédito.''; end if;\n'
    || E'      if coalesce(s.aval_estado, '''') <> ''autorizado'' then raise exception ''Primero revisa y autoriza al aval de esta solicitud.''; end if;\n'
    || E'    end if;\n' || ancla);
end $$;

-- Sin el pagaré firmado por el aval, el dinero no se entrega
do $$
declare src text; ancla text := E'    raise exception ''Sube también el contrato firmado.'';\n  end if;\n';
begin
  select pg_get_functiondef('public.desembolsar_solicitud(integer, text)'::regprocedure) into src;
  if src like '%Pagaré firmado%' then return; end if;
  if (length(src) - length(replace(src, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo actualizar desembolsar_solicitud: avisa a soporte.';
  end if;
  execute replace(src, ancla, ancla
    || E'  if s.requiere_aval then\n'
    || E'    if coalesce(s.aval_estado, '''') <> ''autorizado'' then raise exception ''El aval de esta solicitud no está autorizado por mesa de control.''; end if;\n'
    || E'    if not exists (select 1 from public.documentos d where d.tipo = ''solicitud'' and d.entidad_id = p_id and d.categoria = ''Aval · Pagaré firmado'' and d.reemplazado is null) then\n'
    || E'      raise exception ''Falta el pagaré firmado por el aval.'';\n'
    || E'    end if;\n'
    || E'  end if;\n');
end $$;

-- El pagaré del aval, igual que el contrato, se puede corregir entre la autorización y la entrega
do $$
declare src text; ancla text := E'(e = ''autorizada'' and v.categoria = ''Contrato firmado'')';
begin
  select pg_get_functiondef('public.cambiar_documento(bigint, bigint)'::regprocedure) into src;
  if src like '%Aval · Pagaré firmado%' then return; end if;
  if (length(src) - length(replace(src, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo actualizar cambiar_documento: avisa a soporte.';
  end if;
  execute replace(src, ancla, E'(e = ''autorizada'' and v.categoria in (''Contrato firmado'', ''Aval · Pagaré firmado''))');
end $$;

-- ---------------------------------------------------------------------------
-- 5. Qué créditos respalda ya esa persona (por CURP, en toda la empresa)
-- ---------------------------------------------------------------------------
create or replace function public.pago_semanal(p_cuota numeric, p_frecuencia text) returns numeric language sql immutable as $$
  select round(coalesce(p_cuota, 0) * case p_frecuencia when 'diario' then 5 when 'semanal' then 1 when 'quincenal' then 7.0 / 15 when 'mensual' then 7.0 / 30 else 1 end, 2);
$$;

drop function if exists public.creditos_del_aval(text, integer);
create function public.creditos_del_aval(p_curp text, p_excluir integer default null)
returns table (origen text, cliente text, ruta text, credito_id integer, monto numeric, saldo numeric, pago_semanal numeric, dias_atraso integer, estado text)
language sql stable security definer set search_path = public as $$
  -- Créditos con saldo donde es aval
  select 'aval', v.cliente, v.ruta, v.credito_id, v.monto, v.saldo, public.pago_semanal(v.cuota, v.frecuencia), v.dias_atraso::int, v.estado
    from public.v_cartera v join public.creditos c on c.id = v.credito_id join public.solicitudes s on s.id = c.solicitud_id
   where public.usuario_activo() and nullif(trim(p_curp), '') is not null and s.requiere_aval and upper(s.aval->>'curp') = upper(trim(p_curp))
     and v.saldo > 0 and s.id is distinct from p_excluir
  union all
  -- Solicitudes en trámite donde lo pusieron de aval
  select 'tramite', s.cliente_nombre, r.nombre, null, coalesce(s.monto_autorizado, s.monto), null, null, null, s.estado
    from public.solicitudes s join public.rutas r on r.id = s.ruta_id
   where public.usuario_activo() and nullif(trim(p_curp), '') is not null and s.requiere_aval and upper(s.aval->>'curp') = upper(trim(p_curp))
     and s.estado in ('borrador', 'revision', 'observada', 'excepcion', 'autorizada') and s.id is distinct from p_excluir
  union all
  -- Sus propios créditos, si también es cliente
  select 'propio', v.cliente, v.ruta, v.credito_id, v.monto, v.saldo, public.pago_semanal(v.cuota, v.frecuencia), v.dias_atraso::int, v.estado
    from public.v_cartera v
   where public.usuario_activo() and nullif(trim(p_curp), '') is not null and upper(v.curp) = upper(trim(p_curp)) and v.saldo > 0
  limit 30;
$$;

-- ---------------------------------------------------------------------------
-- 6. CURP siempre en mayúsculas
-- ---------------------------------------------------------------------------
create or replace function public.curp_mayusculas() returns trigger language plpgsql as $$
begin
  if new.curp is not null then new.curp := nullif(upper(regexp_replace(new.curp, '\s', '', 'g')), ''); end if;
  return new;
end $$;
drop trigger if exists curp_mayusculas on public.clientes;
create trigger curp_mayusculas before insert or update of curp on public.clientes for each row execute function public.curp_mayusculas();
drop trigger if exists curp_mayusculas on public.personal;
create trigger curp_mayusculas before insert or update of curp on public.personal for each row execute function public.curp_mayusculas();

update public.clientes set curp = upper(regexp_replace(curp, '\s', '', 'g')) where curp is not null and curp <> upper(regexp_replace(curp, '\s', '', 'g'));
update public.personal set curp = upper(regexp_replace(curp, '\s', '', 'g')) where curp is not null and curp <> upper(regexp_replace(curp, '\s', '', 'g'));
update public.solicitudes set curp = upper(regexp_replace(curp, '\s', '', 'g')) where curp is not null and curp <> upper(regexp_replace(curp, '\s', '', 'g'));

-- Historial de cambios del aval de una solicitud: lo ve quien puede ver la solicitud (su ruta o mesa de control)
create or replace function public.historial_aval(p_id integer)
returns table (cuando timestamptz, accion text, detalle text, usuario uuid)
language sql stable security definer set search_path = public as $$
  select b.cuando, b.accion, b.detalle, b.usuario
    from public.bitacora b
   where b.tabla = 'solicitudes' and b.registro = p_id::text and b.accion like 'Aval%' and public.usuario_activo()
     and exists (select 1 from public.solicitudes s where s.id = p_id
                    and (s.ruta_id in (select public.mis_rutas()) or public.tiene_permiso('resolver_solicitudes')))
   order by b.cuando, b.id
$$;

-- ---------------------------------------------------------------------------
-- 7. Permisos de las funciones
-- ---------------------------------------------------------------------------
revoke all on function public.aval_antes(), public.aval_despues(), public.aval_documento_nuevo(), public.curp_mayusculas(), public.reusar_documentos_aval(integer),
  public.aval_docs_faltan(integer), public.aval_falta(public.solicitudes), public.resolver_aval(integer, text, text), public.creditos_del_aval(text, integer), public.historial_aval(integer) from public, anon, authenticated;
grant execute on function public.resolver_aval(integer, text, text), public.creditos_del_aval(text, integer), public.historial_aval(integer) to authenticated;
-- Los datos nuevos de la solicitud se corrigen desde la página (la revisión del aval sólo la cambia mesa con sus botones)
grant update (requiere_aval, aval, antiguedad_negocio_meses) on public.solicitudes to authenticated;

-- Verificación
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'solicitudes'
          and column_name in ('requiere_aval', 'aval', 'aval_estado', 'aval_motivo', 'aval_revisado_por', 'aval_revisado', 'antiguedad_negocio_meses')) as columnas,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname in ('resolver_aval', 'creditos_del_aval', 'historial_aval', 'reusar_documentos_aval', 'aval_docs_faltan', 'aval_falta')) as funciones,
       (select count(*) from pg_trigger where not tgisinternal and tgname in ('aval_antes', 'aval_despues', 'aval_documento_nuevo', 'curp_mayusculas')) as candados,
       (select count(*) from pg_proc where proname = 'resolver_solicitud' and prosrc like '%aval_docs_faltan%') as no_autoriza_sin_aval,
       (select count(*) from pg_proc where proname = 'desembolsar_solicitud' and prosrc like '%Pagaré firmado%') as no_entrega_sin_pagare,
       (select count(*) from pg_proc where proname = 'cambiar_documento' and prosrc like '%Aval · Pagaré firmado%') as pagare_se_corrige,
       (select count(*) from public.clientes where curp <> upper(curp)) + (select count(*) from public.solicitudes where curp <> upper(curp)) as curp_en_minusculas,
       (select count(*) from public.solicitudes where requiere_aval) as solicitudes_con_aval,
       (select count(*) from public.solicitudes) as solicitudes;
