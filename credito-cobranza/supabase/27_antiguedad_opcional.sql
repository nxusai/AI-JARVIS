-- Sistema de crédito y cobranza · La antigüedad del negocio ya no frena el envío a mesa de control (NXUS AI)
-- La antigüedad del negocio queda como dato opcional de la solicitud. Este archivo sólo quita el candado que
-- impedía mandar a mesa una solicitud sin ese dato. No borra ni cambia clientes, créditos, pagos ni documentos.
-- Se puede volver a correr sin problema.

do $$
declare
  src text;
  linea text := E'    if new.antiguedad_negocio_meses is null then raise exception ''Falta capturar la antigüedad del negocio.''; end if;\n';
begin
  if to_regprocedure('public.aval_antes()') is null then
    raise exception 'Primero hay que correr el archivo 26_aval.sql.';
  end if;
  select pg_get_functiondef('public.aval_antes()'::regprocedure) into src;
  if position('Falta capturar la antigüedad del negocio' in src) = 0 then return; end if;   -- ya estaba quitado
  if position(linea in src) = 0 then
    raise exception 'No encontré el candado de la antigüedad tal como se instaló. No cambié nada.';
  end if;
  execute replace(src, linea, '');
end $$;

-- Verificación
select (select count(*) from pg_proc where pronamespace = 'public'::regnamespace and proname = 'aval_antes'
          and position('Falta capturar la antigüedad del negocio' in pg_get_functiondef(oid)) > 0) as pide_antiguedad,
       (select count(*) from pg_trigger where tgname = 'aval_antes' and not tgisinternal) as candado_del_aval,
       (select count(*) from public.solicitudes where estado in ('borrador', 'observada') and antiguedad_negocio_meses is null) as pendientes_sin_antiguedad,
       (select count(*) from public.solicitudes where estado in ('borrador', 'observada')) as pendientes_de_enviar,
       (select count(*) from public.solicitudes) as solicitudes;
