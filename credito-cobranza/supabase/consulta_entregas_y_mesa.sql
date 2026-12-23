-- Consulta de SÓLO LECTURA (no cambia nada): qué pasó con las entregas y con mesa de control en los últimos 2 días.
-- Sirve para revisar reportes como «no se guardó el video» o «mesa no agarra mi solicitud».
--   1 · Entregas: solicitudes autorizadas o desembolsadas, con cuántos videos y contratos tienen guardados.
--   2 · Videos sueltos: videos que sí llegaron al almacén pero no quedaron anotados en el expediente.
--   3 · En mesa: solicitudes que siguen «Pendiente mesa», desde cuándo y quién las tomó.
--   4 · Personal de mesa: si la cuenta está activa y cuándo entró por última vez.
--   5 · Movimientos de hoy en solicitudes (bitácora).
with mx as (select (now() at time zone 'America/Mexico_City') as ahora),
doc as (
  select d.entidad_id as sol,
         count(*) filter (where d.categoria = 'Video de entrega') as videos,
         count(*) filter (where d.categoria = 'Contrato firmado' and d.reemplazado is null) as contratos,
         max(d.creado) filter (where d.categoria = 'Video de entrega') as ultimo_video
    from public.documentos d where d.tipo = 'solicitud' group by d.entidad_id
),
t1 as (
  select 1 as orden, '1 · Entregas' as seccion, s.id as solicitud, coalesce(p.nombre, '—') as asesor, coalesce(r.nombre, s.ruta_id::text) as ruta,
         s.estado, to_char(coalesce(s.desembolsado, s.autorizado) at time zone 'America/Mexico_City', 'DD/MM HH24:MI') as cuando,
         'autorizada ' || coalesce(to_char(s.autorizado at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), '—')
           || ' · videos guardados: ' || coalesce(d.videos, 0)
           || case when d.ultimo_video is not null then ' (último ' || to_char(d.ultimo_video at time zone 'America/Mexico_City', 'DD/MM HH24:MI') || ')' else '' end
           || ' · contratos: ' || coalesce(d.contratos, 0)
           || case when s.estado = 'autorizada' and coalesce(d.videos, 0) > 0 then ' · OJO: tiene video pero NO se desembolsó' else '' end
           || case when s.credito_id is not null then ' · crédito #' || s.credito_id else '' end as detalle,
         coalesce(s.desembolsado, s.autorizado) as t
    from public.solicitudes s
    left join public.perfiles p on p.id = s.creado_por
    left join public.rutas r on r.id = s.ruta_id
    left join doc d on d.sol = s.id
   where s.estado = 'autorizada' or (s.estado = 'desembolsada' and s.desembolsado >= now() - interval '2 days')
),
t2 as (
  select 2, '2 · Videos sueltos', nullif(split_part(o.name, '/', 2), '')::integer, '—', '—', coalesce(s.estado, '—'),
         to_char(o.created_at at time zone 'America/Mexico_City', 'DD/MM HH24:MI'),
         'archivo en el almacén sin anotar en el expediente · ' || round(coalesce((o.metadata ->> 'size')::numeric, 0) / 1048576, 1) || ' MB · ' || o.name, o.created_at
    from storage.objects o
    left join public.solicitudes s on s.id = nullif(split_part(o.name, '/', 2), '')::integer
   where o.bucket_id = 'expedientes' and o.name ~ '^solicitud/[0-9]+/[^/]*video' and o.created_at >= now() - interval '2 days'
     and not exists (select 1 from public.documentos d where d.path = o.name)
),
t3 as (
  select 3, '3 · En mesa', s.id, coalesce(p.nombre, '—'), coalesce(r.nombre, s.ruta_id::text), s.estado,
         to_char(s.estado_desde at time zone 'America/Mexico_City', 'DD/MM HH24:MI'),
         'esperando ' || round(extract(epoch from (now() - s.estado_desde)) / 3600, 1) || ' h · '
           || case when s.revision_por is null then 'NADIE la ha tomado'
                   else 'la tomó ' || coalesce(m.nombre, 'mesa') || ' el ' || to_char(s.revision_inicio at time zone 'America/Mexico_City', 'DD/MM HH24:MI') end
           || ' · fotos y documentos: ' || (select count(*) from public.documentos d where d.tipo = 'solicitud' and d.entidad_id = s.id and d.reemplazado is null), s.estado_desde
    from public.solicitudes s
    left join public.perfiles p on p.id = s.creado_por
    left join public.perfiles m on m.id = s.revision_por
    left join public.rutas r on r.id = s.ruta_id
   where s.estado in ('revision', 'excepcion')
),
t4 as (
  select 4, '4 · Personal de mesa', null::integer, coalesce(p.nombre, '—'), '—', case when p.activo then 'activa' else 'INACTIVA' end,
         coalesce(to_char(u.last_sign_in_at at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), 'nunca'),
         'última entrada al sistema · resolvió hoy: ' || (select count(*) from public.solicitudes s where s.revisado_por = p.id and (s.revisado at time zone 'America/Mexico_City')::date = (select ahora::date from mx))
           || ' · autorizó hoy: ' || (select count(*) from public.solicitudes s where s.autorizado_por = p.id and (s.autorizado at time zone 'America/Mexico_City')::date = (select ahora::date from mx)), u.last_sign_in_at
    from public.perfiles p left join auth.users u on u.id = p.id
   where p.rol = 'mesa'
),
t5 as (
  select 5, '5 · Bitácora de hoy', nullif(regexp_replace(coalesce(b.registro, ''), '[^0-9]', '', 'g'), '')::bigint::integer, coalesce(p.nombre, '—'), '—', '—',
         to_char(b.cuando at time zone 'America/Mexico_City', 'DD/MM HH24:MI'), b.accion, b.cuando
    from public.bitacora b left join public.perfiles p on p.id = b.usuario
   where (b.cuando at time zone 'America/Mexico_City')::date = (select ahora::date from mx)
     and (b.accion ilike 'Solicitud%' or b.accion ilike 'Crédito desembolsado%')
)
select seccion, solicitud, asesor, ruta, estado, cuando, detalle
  from (select * from t1 union all select * from t2 union all select * from t3 union all select * from t4 union all select * from t5) x
 order by orden, t desc nulls last;
