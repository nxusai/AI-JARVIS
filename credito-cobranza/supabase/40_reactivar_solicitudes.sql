-- Sistema de crédito y cobranza · Reactivar solicitudes que el sistema cerró por tiempo (NXUS AI)
-- Se corre DESPUÉS de 39_caja_y_peticiones.sql. Se puede volver a correr sin perder nada. No borra ni cambia ningún dato.
--
-- El sistema cierra sola una solicitud cuando se le acaba el tiempo (horas en mesa, horas para entregar, etc.).
-- Hasta hoy la única salida era capturarla otra vez, con todas sus fotos. Con esta función el administrador
-- la regresa al paso en que estaba, con sus documentos, su conversación y su aval, y el reloj empieza de nuevo.
--
--   Se cerró por…                                          Regresa a…
--   más de N horas en mesa sin resolver                     Pendientes de mesa
--   renovación con excepción sin resolver en 12 horas       Excepción (gerente zonal)
--   falta de corrección en 24 horas                         Mesa pidió corrección
--   no se desembolsó a tiempo después de autorizada         Autorizada · falta desembolsar
--   borrador sin enviar en 48 horas                         Borrador
--
-- Lo que rechazó o canceló una persona NO se reactiva: esa decisión se respeta.

create or replace function public.reactivar_solicitud(p_id integer)
 returns text
 language plpgsql security definer set search_path to 'public'
as $function$
declare s public.solicitudes; v_a text; v_otra integer; v_motivo text;
begin
  if auth.uid() is null then raise exception 'Inicia sesión.'; end if;
  if not public.es_administrador() then raise exception 'Sólo el administrador puede reactivar una solicitud.'; end if;
  select * into s from public.solicitudes where id = p_id for update;
  if s.id is null then raise exception 'La solicitud no existe.'; end if;

  v_a := case
    when s.estado = 'rechazada' and s.motivo like 'Rechazo por vencimiento: más de%' then 'revision'
    when s.estado = 'rechazada' and s.motivo like 'Rechazo por vencimiento: renovación con excepción%' then 'excepcion'
    when s.estado = 'rechazada' and s.motivo like 'Rechazo por falta de corrección%' then 'observada'
    when s.estado = 'vencida' then 'autorizada'
    when s.estado = 'archivada' and s.motivo like 'Archivada: borrador sin enviar%' then 'borrador'
  end;
  if v_a is null then
    raise exception 'Sólo se reactivan las solicitudes que el sistema cerró por tiempo. Ésta la cerró una persona o sigue en trámite.';
  end if;

  -- Que no quede duplicada: si ya la capturaron otra vez, se sigue con la nueva
  select x.id into v_otra from public.solicitudes x
   where x.id <> s.id and x.estado in ('borrador', 'revision', 'observada', 'excepcion', 'autorizada')
     and ((s.cliente_id is not null and x.cliente_id = s.cliente_id)
          or (nullif(trim(s.curp), '') is not null and upper(trim(x.curp)) = upper(trim(s.curp))))
   order by x.id desc limit 1;
  if v_otra is not null then
    raise exception 'Este cliente ya tiene otra solicitud en trámite (la #%). Continúa con ésa.', v_otra;
  end if;
  if s.credito_anterior_id is not null and exists (select 1 from public.creditos c where c.credito_anterior_id = s.credito_anterior_id) then
    raise exception 'Ya se entregó otro crédito a partir del crédito #%. Esta solicitud ya no aplica.', s.credito_anterior_id;
  end if;

  -- En corrección vuelve a verse lo que pedía mesa (desde este archivo se guarda al cerrarse por tiempo)
  v_motivo := case v_a when 'observada' then coalesce(nullif(trim(split_part(s.motivo, ' · Mesa pedía: ', 2)), ''),
                'Reactivada: se había cerrado por no corregirse a tiempo. Corrige lo que pidió mesa y vuelve a enviarla.') else null end;
  update public.solicitudes
     set estado = v_a, motivo = v_motivo,
         revision_por = case when v_a = 'revision' then null else revision_por end,
         revision_inicio = case when v_a = 'revision' then null else revision_inicio end,
         revisado_por = case when v_a = 'autorizada' then revisado_por else null end,
         revisado = case when v_a = 'autorizada' then revisado else null end
   where id = p_id;

  insert into public.bitacora (usuario, accion, tabla, registro, detalle)
  values (auth.uid(), 'Solicitud reactivada', 'solicitudes', p_id::text,
          left('Solicitud #' || p_id || ' · estaba: ' || s.estado || ' (' || coalesce(s.motivo, 'sin motivo') || ') · regresa a: ' || v_a, 500));
  return v_a;
end $function$;
revoke all on function public.reactivar_solicitud(integer) from public, anon;
grant execute on function public.reactivar_solicitud(integer) to authenticated;

-- Al cerrar por falta de corrección se conserva lo que mesa pedía, para que no se pierda si se reactiva.
-- Es la misma función del archivo 32; sólo cambia ese renglón.
create or replace function public.vencer_solicitudes() returns integer
language plpgsql security definer set search_path = public as $$
declare n integer := 0; k integer;
        h_mesa numeric := coalesce(public.param('horas_mesa'), 48);
        h_ent numeric := coalesce(public.param('horas_para_entregar'), 48);
begin
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: más de ' || h_mesa || ' horas en mesa sin resolver', revisado = now()
   where estado = 'revision' and estado_desde < now() - make_interval(secs => h_mesa * 3600); get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por vencimiento: renovación con excepción sin resolver en 12 horas', revisado = now()
   where estado = 'excepcion' and estado_desde < now() - interval '12 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'vencida', motivo = 'Vencida: no se desembolsó en ' || h_ent || ' horas después de autorizada'
   where estado = 'autorizada' and estado_desde < now() - make_interval(secs => h_ent * 3600) and public.horas_habiles(estado_desde, now()) > h_ent; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'rechazada', revisado = now(),
         motivo = 'Rechazo por falta de corrección: pasaron 24 horas' || coalesce(' · Mesa pedía: ' || nullif(trim(motivo), ''), '')
   where estado = 'observada' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'archivada', motivo = 'Archivada: borrador sin enviar en 48 horas'
   where estado = 'borrador' and estado_desde < now() - interval '48 hours'; get diagnostics k = row_count; n := n + k;
  return n;
end $$;
revoke all on function public.vencer_solicitudes() from public, anon;
grant execute on function public.vencer_solicitudes() to authenticated;

-- Verificación (sólo lee)
select (select count(*) from pg_proc where proname = 'reactivar_solicitud') as funcion_lista,
       (select count(*) from public.solicitudes where estado = 'rechazada' and motivo like 'Rechazo por vencimiento: más de%') as rechazadas_por_tiempo_en_mesa,
       (select count(*) from public.solicitudes where estado = 'rechazada' and motivo like 'Rechazo por vencimiento: renovación con excepción%') as rechazadas_por_excepcion,
       (select count(*) from public.solicitudes where estado = 'rechazada' and motivo like 'Rechazo por falta de corrección%') as rechazadas_por_falta_de_correccion,
       (select count(*) from public.solicitudes where estado = 'vencida') as vencidas_sin_entregar,
       (select coalesce(string_agg('#' || id || ': ' || left(coalesce(motivo, 'sin motivo'), 70), ' | ' order by id), 'no existe')
          from public.solicitudes where id = 33) as solicitud_33;
