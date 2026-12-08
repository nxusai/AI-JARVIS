-- Sistema de crédito y cobranza · Empezar en limpio (NXUS AI)
-- Borra los datos de ejemplo y todas las pruebas (clientes, solicitudes, créditos, pagos,
-- tesorería) para que Emmanuel empiece a capturar clientes reales.
-- NO toca: usuarios y sus accesos, permisos, parámetros, modalidades generales,
-- reglas de comisiones, peticiones ni la estructura que no sea de ejemplo.
-- Los folios (clientes, créditos, solicitudes) vuelven a empezar en 1.
begin;

-- Mientras se borra, la bitácora no anota miles de «Pago borrado»; al final queda una sola nota
alter table public.pagos disable trigger bitacora;
alter table public.solicitudes disable trigger bitacora;
alter table public.creditos disable trigger bitacora;
alter table public.clientes disable trigger bitacora;
alter table public.movimientos_tesoreria disable trigger bitacora;
alter table public.condiciones disable trigger bitacora;

-- 1 · Operación: todo es de prueba porque todavía no se opera con clientes reales
delete from public.solicitud_mensajes;
delete from public.documentos;
delete from public.gestiones;
delete from public.pagos;
delete from public.reversos;
delete from public.solicitudes;
delete from public.creditos;
delete from public.clientes;
delete from public.movimientos_tesoreria;
delete from public.retiros_utilidad;

-- 2 · Estructura, cuentas, personal y proyecciones de ejemplo (y lo que haya quedado colgado de ellas)
create temp table _reg on commit drop as select id from public.regiones where es_demo;
create temp table _zon on commit drop as select id from public.zonas where es_demo or region_id in (select id from _reg);
create temp table _ger on commit drop as select id from public.gerencias where es_demo or zona_id in (select id from _zon);
create temp table _ofi on commit drop as select id from public.oficinas where es_demo or gerencia_id in (select id from _ger);
delete from public.proyecciones where es_demo or oficina_id in (select id from _ofi);
delete from public.condiciones where gerencia_id in (select id from _ger);
delete from public.rutas where es_demo or oficina_id in (select id from _ofi);
delete from public.oficinas where id in (select id from _ofi);
delete from public.gerencias where id in (select id from _ger);
delete from public.zonas where id in (select id from _zon);
delete from public.regiones where id in (select id from _reg);
delete from public.personal where es_demo;
delete from public.cuentas_bancarias where es_demo;

-- 3 · La bitácora conserva usuarios, permisos y parámetros; se quitan sólo los movimientos de prueba
delete from public.bitacora where tabla in ('pagos', 'solicitudes', 'creditos', 'clientes', 'movimientos_tesoreria');
insert into public.bitacora (usuario, accion, tabla, registro, detalle)
values (null, 'Inicio en limpio', 'sistema', null, 'Se borraron los datos de ejemplo y de prueba para empezar con clientes reales.');

alter table public.pagos enable trigger bitacora;
alter table public.solicitudes enable trigger bitacora;
alter table public.creditos enable trigger bitacora;
alter table public.clientes enable trigger bitacora;
alter table public.movimientos_tesoreria enable trigger bitacora;
alter table public.condiciones enable trigger bitacora;

-- 4 · Los folios vuelven a empezar en 1 en cada tabla que quedó vacía
do $$
declare t text; s text; hay boolean;
begin
  foreach t in array array['clientes', 'creditos', 'solicitudes', 'pagos', 'gestiones', 'documentos', 'solicitud_mensajes',
                           'reversos', 'movimientos_tesoreria', 'retiros_utilidad', 'proyecciones', 'personal',
                           'cuentas_bancarias', 'rutas', 'oficinas', 'gerencias', 'zonas', 'regiones'] loop
    s := pg_get_serial_sequence('public.' || t, 'id');
    execute format('select exists (select 1 from public.%I)', t) into hay;
    if s is not null and not hay then perform setval(s, 1, false); end if;
  end loop;
end $$;

commit;

-- Verificación: clientes, créditos, solicitudes, pagos, tesorería y estructura de ejemplo en 0
select (select count(*) from public.clientes) as clientes,
       (select count(*) from public.creditos) as creditos,
       (select count(*) from public.solicitudes) as solicitudes,
       (select count(*) from public.pagos) as pagos,
       (select count(*) from public.movimientos_tesoreria) as tesoreria,
       (select count(*) from public.regiones where es_demo) + (select count(*) from public.rutas where es_demo) as ejemplo,
       (select count(*) from public.rutas) as rutas_que_quedan,
       (select count(*) from public.perfiles where activo) as usuarios,
       (select count(*) from public.peticiones) as peticiones,
       (select count(*) from public.perfiles p where p.activo and exists (
          select 1 from unnest(string_to_array(coalesce(p.ambito, ''), ',')) a
           where (a like 'ruta:%' and not exists (select 1 from public.rutas r where r.id = split_part(a, ':', 2)::int))
              or (a like 'gerencia:%' and not exists (select 1 from public.gerencias g where g.id = split_part(a, ':', 2)::int))
              or (a like 'zona:%' and not exists (select 1 from public.zonas z where z.id = split_part(a, ':', 2)::int))
              or (a like 'region:%' and not exists (select 1 from public.regiones x where x.id = split_part(a, ':', 2)::int)))) as usuarios_por_reasignar;
