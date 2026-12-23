-- Sistema de crédito y cobranza · Solicitudes con la caja cerrada, reenvío a mesa y tiempos de 48 horas (NXUS AI)
-- Se corre DESPUÉS de 31_cierre_de_caja.sql. Se puede volver a correr sin perder nada. No borra ningún dato.
--
--   1. Con la caja cerrada tampoco se capturan solicitudes nuevas ni se envían a mesa (petición P-86). Mesa sí puede seguir resolviendo.
--   2. Volver a tocar «Enviar a mesa» en una solicitud que ya está en mesa ya no la regresa a borrador.
--      Sólo regresa a borrador cuando de verdad le cambiaron datos.
--   3. Tiempos de mesa y de entrega: 48 horas (petición P-81), y quedan como parámetros que el dueño puede cambiar.
--   4. Marca como listas las peticiones P-81, P-84, P-85 y P-86 con su respuesta.

-- 1 · Solicitudes con la caja cerrada
create or replace function public.caja_abierta_solicitud() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or not public.caja_cerrada() then return new; end if;
  if tg_op = 'INSERT' then
    raise exception 'La caja cerró a las %. Las solicitudes se vuelven a capturar mañana.', public.hora_cierre_txt();
  end if;
  if new.estado = 'revision' and old.estado is distinct from 'revision' then
    raise exception 'La caja cerró a las %. Las solicitudes se vuelven a enviar a mesa mañana.', public.hora_cierre_txt();
  end if;
  return new;
end $$;
drop trigger if exists caja_abierta_solicitud on public.solicitudes;
create trigger caja_abierta_solicitud before insert or update on public.solicitudes
  for each row execute function public.caja_abierta_solicitud();

-- 2 · Reenviar a mesa no regresa a borrador: sólo una corrección de datos lo hace
create or replace function public.corregir_en_revision() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.estado = 'revision' and new.estado = 'revision' and auth.uid() is not null
     and not public.tiene_permiso('resolver_solicitudes')
     and to_jsonb(new) is distinct from to_jsonb(old) then
    new.estado := 'borrador';
  end if;
  return new;
end $$;

-- 3 · Tiempos de 48 horas, como parámetros
insert into public.parametros (clave, valor, descripcion) values
  ('horas_mesa', 48, 'Horas que una solicitud puede estar en «Pendientes mesa» antes de rechazarse por vencimiento'),
  ('horas_para_entregar', 48, 'Horas para entregar un crédito ya autorizado antes de que pase a vencidas (no cuentan sábado ni domingo)')
on conflict (clave) do nothing;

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
  update public.solicitudes set estado = 'rechazada', motivo = 'Rechazo por falta de corrección: pasaron 24 horas', revisado = now()
   where estado = 'observada' and estado_desde < now() - interval '24 hours'; get diagnostics k = row_count; n := n + k;
  update public.solicitudes set estado = 'archivada', motivo = 'Archivada: borrador sin enviar en 48 horas'
   where estado = 'borrador' and estado_desde < now() - interval '48 hours'; get diagnostics k = row_count; n := n + k;
  return n;
end $$;

revoke all on function public.caja_abierta_solicitud(), public.corregir_en_revision() from public, anon, authenticated;
revoke all on function public.vencer_solicitudes() from public, anon;
grant execute on function public.vencer_solicitudes() to authenticated;

-- 4 · Peticiones atendidas en esta entrega
update public.peticiones p
   set estado = 'lista', respuesta = r.respuesta, entrega = 'Lote 9 – 23 dic'
  from (values
    (81, 'Listo: una solicitud ya puede estar 48 horas en «Pendientes mesa» y un crédito autorizado tiene 48 horas para entregarse (no cuentan sábado ni domingo). Los dos tiempos los puedes cambiar tú en Administración → Parámetros.'),
    (84, 'El contrato firmado queda guardado en la solicitud: ábrela desde Solicitudes (bandeja «Historial de desembolsadas») y entra a la pestaña de documentos; ahí está como «Contrato firmado», junto al video de entrega. También sale en el expediente en PDF. No se borra.'),
    (85, 'Los gastos administrativos entran a la caja del asesor el día que entrega el crédito y, al cierre de caja, pasan solos a la caja de su gerente junto con la cobranza. El crédito sale completo de la caja del gerente. Por eso, antes del cierre, la caja del gerente se ve con ese dinero de menos: todavía está en la caja del asesor. Se ve día por día en Cajas → «Gastos administrativos».'),
    (86, 'Listo: a las 6 pm el traslado al gerente se hace igual y la caja se cierra: ya no deja registrar pagos, entregar créditos, capturar solicitudes ni enviarlas a mesa. Se abre sola a las 12 de la noche. El atraso y la normalidad ya no se mueven a las 6: cambian hasta las 12 de la noche. La hora de cierre la puedes cambiar en Administración → Parámetros.')
  ) as r(id, respuesta)
 where p.id = r.id and p.estado in ('nueva', 'en_proceso');

-- Verificación (sólo lee)
select (select count(*) from pg_trigger where not tgisinternal and tgname = 'caja_abierta_solicitud') as candado_solicitudes,
       (select count(*) from pg_proc where proname = 'corregir_en_revision' and prosrc like '%is distinct from to_jsonb(old)%') as reenvio_no_regresa,
       (select valor from public.parametros where clave = 'horas_mesa') as horas_mesa,
       (select valor from public.parametros where clave = 'horas_para_entregar') as horas_para_entregar,
       (select count(*) from public.peticiones where id in (81, 84, 85, 86) and estado = 'lista' and entrega = 'Lote 9 – 23 dic') as peticiones_marcadas,
       (select count(*) from public.peticiones where estado in ('nueva', 'en_proceso')) as peticiones_pendientes,
       (select string_agg(estado || ' ' || n, ' · ' order by estado) from (select estado, count(*) as n from public.solicitudes group by estado) x) as solicitudes_por_estado;
