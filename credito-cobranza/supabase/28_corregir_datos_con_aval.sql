-- Sistema de crédito y cobranza · «Corregir datos» vuelve a guardar (permiso sobre los datos nuevos de la solicitud) (NXUS AI)
-- Al agregar el aval y la antigüedad del negocio (archivo 26) faltó permitir que esos tres datos se corrijan desde la página.
-- Por eso «Corregir datos» contestaba «Tu cuenta no tiene permiso para este cambio» a todos los cargos.
-- Este archivo sólo da ese permiso. No borra ni cambia clientes, créditos, pagos, documentos ni solicitudes.
-- La revisión del aval (autorizado, observado, rechazado) sigue cambiándola sólo mesa de control con sus botones.
-- Se puede volver a correr sin problema.

grant update (requiere_aval, aval, antiguedad_negocio_meses) on public.solicitudes to authenticated;

-- Verificación (sólo lee)
select (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'solicitudes'
          and column_name in ('requiere_aval', 'aval', 'antiguedad_negocio_meses')
          and has_column_privilege('authenticated', 'public.solicitudes', column_name, 'update')) as datos_que_ya_se_corrigen,
       (select count(*) from information_schema.columns where table_schema = 'public' and table_name = 'solicitudes'
          and column_name in ('aval_estado', 'aval_motivo', 'aval_revisado_por', 'aval_revisado', 'monto_autorizado', 'credito_id')
          and has_column_privilege('authenticated', 'public.solicitudes', column_name, 'update')) as candados_abiertos_por_error,
       (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'aval_antes'
          and position('Falta capturar la antigüedad del negocio' in pg_get_functiondef(oid)) > 0) as pide_antiguedad,
       (select coalesce(string_agg(estado || ' ' || n, ' · ' order by estado), 'ninguna') from (select estado, count(*) as n from public.solicitudes group by estado) e) as solicitudes_por_estado,
       (select count(*) from public.solicitudes where requiere_aval) as solicitudes_con_aval,
       (select coalesce(string_agg(rol || ' ' || n, ' · ' order by rol), 'nadie') from (select rol, count(*) as n from public.perfiles where activo group by rol) u) as usuarios_activos_por_cargo,
       (select coalesce(string_agg(rol, ', ' order by rol), 'ninguno') from public.permisos where permiso = 'resolver_solicitudes' and permitido) as cargos_que_revisan_en_mesa,
       (select count(*) from public.permisos_usuario where permiso = 'resolver_solicitudes' and permitido) as personas_con_permiso_de_mesa;
