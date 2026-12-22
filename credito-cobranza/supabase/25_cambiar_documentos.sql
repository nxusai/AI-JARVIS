-- Sistema de crédito y cobranza · Cambiar una foto o un dato equivocado mientras el crédito no esté aprobado (NXUS AI)
-- Se corre DESPUÉS de 24_sin_fondos_no_se_presta.sql. Se puede volver a correr sin perder nada.
--
-- Regla del dueño: si se equivocaron con una foto o con un dato de la solicitud, se puede cambiar
-- mientras mesa de control no haya aprobado el crédito. Ya aprobado no se cambia nada hasta la siguiente solicitud.
--   · La foto anterior no se borra: se guarda en el historial del expediente (auditorías) y deja de contar.
-- No borra ningún dato.

-- ---------------------------------------------------------------------------
-- 1. Un documento cambiado se queda guardado, marcado con la fecha y quién lo cambió
-- ---------------------------------------------------------------------------
alter table public.documentos add column if not exists reemplazado timestamptz;
alter table public.documentos add column if not exists reemplazado_por uuid;

-- Se cambia «el viejo» por «el nuevo» (que ya se subió al mismo expediente, en el mismo renglón)
create or replace function public.cambiar_documento(p_viejo bigint, p_nuevo bigint) returns bigint
language plpgsql security definer set search_path = public as $$
declare v public.documentos; n public.documentos; e text; r smallint;
begin
  select * into v from public.documentos where id = p_viejo for update;
  select * into n from public.documentos where id = p_nuevo;
  if v.id is null or n.id is null or v.id = n.id then raise exception 'No se encontró el documento que quieres cambiar.'; end if;
  if v.reemplazado is not null then raise exception 'Ese documento ya se había cambiado.'; end if;
  if n.reemplazado is not null or n.tipo <> v.tipo or n.entidad_id <> v.entidad_id or n.categoria <> v.categoria then
    raise exception 'El documento nuevo no corresponde al que quieres cambiar.';
  end if;
  if v.tipo <> 'solicitud' then raise exception 'Sólo se cambian los documentos de una solicitud.'; end if;
  select s.estado, s.ruta_id into e, r from public.solicitudes s where s.id = v.entidad_id;
  if not public.tiene_permiso('subir_documentos')
     or not (r in (select public.mis_rutas()) or public.tiene_permiso('resolver_solicitudes')) then
    raise exception 'Tu cargo no tiene permiso para cambiar documentos de esta solicitud.';
  end if;
  if not (e in ('borrador', 'revision', 'observada') or (e = 'autorizada' and v.categoria = 'Contrato firmado')) then
    raise exception 'El crédito ya se aprobó: sus documentos ya no se cambian. Lo nuevo va en la siguiente solicitud.';
  end if;
  update public.documentos set reemplazado = now(), reemplazado_por = auth.uid() where id = v.id;
  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Documento cambiado', 'documentos', v.id::text, 'Solicitud #' || v.entidad_id || ' · ' || v.categoria || ' · el anterior queda en el historial');
  return n.id;
end $$;
revoke all on function public.cambiar_documento(bigint, bigint) from public, anon;
grant execute on function public.cambiar_documento(bigint, bigint) to authenticated;

-- En una renovación no se heredan las fotos que se habían cambiado por estar mal
do $$
declare src text; ancla text := E'    from public.documentos d\n   where d.categoria in (';
begin
  select pg_get_functiondef('public.reusar_documentos_solicitud()'::regprocedure) into src;
  if src like '%d.reemplazado is null%' then return; end if;
  if (length(src) - length(replace(src, ancla, ''))) / length(ancla) <> 1 then
    raise exception 'No se pudo actualizar reusar_documentos_solicitud: avisa a soporte.';
  end if;
  execute replace(src, ancla, E'    from public.documentos d\n   where d.reemplazado is null and d.categoria in (');
end $$;

-- ---------------------------------------------------------------------------
-- 2. Corregir los datos de una solicitud que ya está en mesa (todavía sin aprobar):
--    regresa a borrador y el asesor la vuelve a enviar
-- ---------------------------------------------------------------------------
drop policy if exists corregir_solicitud on public.solicitudes;
create policy corregir_solicitud on public.solicitudes for update to authenticated
  using (estado in ('borrador', 'observada', 'revision') and ruta_id in (select public.mis_rutas()) and public.tiene_permiso('crear_solicitudes'))
  with check (estado in ('borrador', 'revision') and ruta_id in (select public.mis_rutas()));

create or replace function public.corregir_en_revision() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.estado = 'revision' and new.estado = 'revision' and auth.uid() is not null
     and not public.tiene_permiso('resolver_solicitudes') then
    new.estado := 'borrador';
  end if;
  return new;
end $$;
drop trigger if exists corregir_en_revision on public.solicitudes;
create trigger corregir_en_revision before update on public.solicitudes
  for each row execute function public.corregir_en_revision();
revoke all on function public.corregir_en_revision() from public, anon, authenticated;

-- Verificación
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'documentos' and column_name in ('reemplazado', 'reemplazado_por')) as columnas,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'cambiar_documento') as funcion_cambiar,
       (select count(*) from pg_proc where proname = 'reusar_documentos_solicitud' and prosrc like '%d.reemplazado is null%') as renovacion_sin_cambiadas,
       (select count(*) from pg_policies where tablename = 'solicitudes' and policyname = 'corregir_solicitud' and qual like '%revision%') as corregir_en_mesa,
       (select count(*) from pg_trigger where tgrelid = 'public.solicitudes'::regclass and tgname = 'corregir_en_revision') as regresa_a_borrador,
       (select count(*) from public.documentos) as documentos,
       (select count(*) from public.documentos where reemplazado is not null) as documentos_cambiados;
