-- Sistema de crédito y cobranza · Empezar en limpio (NXUS AI)
-- Borra los datos de ejemplo y todas las pruebas (clientes, solicitudes, créditos, pagos,
-- tesorería) para que Emmanuel empiece a capturar clientes reales.
-- NO toca: usuarios y sus accesos, permisos, parámetros, modalidades generales,
-- reglas de comisiones ni peticiones. De la estructura conserva todo lo que Emmanuel
-- armó o cambió (aunque cuelgue de algo de ejemplo) y lo que tiene usuarios asignados.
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

-- 2 · Estructura: se conserva todo lo que Emmanuel armó o cambió.
--     Sólo se borra lo de ejemplo que sigue tal cual se cargó (mismo nombre), que no tiene nada
--     suyo colgado y que ningún usuario tiene asignado. Lo que se conserva deja de contar como ejemplo.
create temp table _semilla (tabla text, id int, nombre text) on commit drop;
insert into _semilla values
  ('regiones', 1, 'Región Valle de México'),
  ('zonas', 1, 'Zona Ecatepec'), ('zonas', 2, 'Zona Tecámac'),
  ('gerencias', 1, 'Gerencia Ecatepec'), ('gerencias', 2, 'Gerencia Coacalco'), ('gerencias', 3, 'Gerencia Tecámac'), ('gerencias', 4, 'Gerencia Tultitlán'),
  ('rutas', 1, 'Ecatepec Centro 1'), ('rutas', 2, 'Ecatepec Centro 2'), ('rutas', 3, 'Sur Ecatepec 1'), ('rutas', 4, 'Sur Ecatepec 2'),
  ('rutas', 5, 'Coacalco 1'), ('rutas', 6, 'Coacalco 2'), ('rutas', 7, 'Tecámac 1'), ('rutas', 8, 'Tecámac 2'),
  ('rutas', 9, 'Tecámac Sur 1'), ('rutas', 10, 'Tultitlán 1'), ('rutas', 11, 'Tultitlán 2'), ('rutas', 12, 'Tultitlán 3');
create temp table _asignado on commit drop as
  select distinct trim(a) as amb from public.perfiles p, unnest(string_to_array(coalesce(p.ambito, ''), ',')) a;

delete from public.rutas r
 where r.es_demo and (r.id, r.nombre) in (select id, nombre from _semilla where tabla = 'rutas')
   and 'ruta:' || r.id not in (select amb from _asignado);
create temp table _ofi on commit drop as
  select o.id from public.oficinas o where o.es_demo and not exists (select 1 from public.rutas r where r.oficina_id = o.id)
     and 'oficina:' || o.id not in (select amb from _asignado);
delete from public.proyecciones where es_demo or oficina_id in (select id from _ofi);
delete from public.oficinas where id in (select id from _ofi);
create temp table _ger on commit drop as
  select g.id from public.gerencias g where g.es_demo and (g.id, g.nombre) in (select id, nombre from _semilla where tabla = 'gerencias')
     and not exists (select 1 from public.oficinas o where o.gerencia_id = g.id) and 'gerencia:' || g.id not in (select amb from _asignado);
delete from public.condiciones where gerencia_id in (select id from _ger);
delete from public.gerencias where id in (select id from _ger);
delete from public.zonas z
 where z.es_demo and (z.id, z.nombre) in (select id, nombre from _semilla where tabla = 'zonas')
   and not exists (select 1 from public.gerencias g where g.zona_id = z.id) and 'zona:' || z.id not in (select amb from _asignado);
delete from public.regiones x
 where x.es_demo and (x.id, x.nombre) in (select id, nombre from _semilla where tabla = 'regiones')
   and not exists (select 1 from public.zonas z where z.region_id = x.id) and 'region:' || x.id not in (select amb from _asignado);

-- Lo que se conserva ya es de Emmanuel: deja de ser ejemplo y pierde los responsables «(ejemplo)»
update public.regiones set es_demo = false, responsable = case when responsable like '%(ejemplo)%' then null else responsable end where es_demo or responsable like '%(ejemplo)%';
update public.zonas set es_demo = false, responsable = case when responsable like '%(ejemplo)%' then null else responsable end where es_demo or responsable like '%(ejemplo)%';
update public.gerencias set es_demo = false, responsable = case when responsable like '%(ejemplo)%' then null else responsable end where es_demo or responsable like '%(ejemplo)%';
update public.oficinas set es_demo = false where es_demo;
update public.rutas set es_demo = false where es_demo;

-- Personal y cuentas de ejemplo (las que siguen con «(ejemplo)» en el nombre); si alguna se cambió, se conserva
delete from public.personal where es_demo and nombre like '%(ejemplo)%';
update public.personal set es_demo = false where es_demo;
delete from public.cuentas_bancarias where es_demo and alias like '%(ejemplo)%';
update public.cuentas_bancarias set es_demo = false where es_demo;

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
       (select count(*) from public.regiones where es_demo) + (select count(*) from public.zonas where es_demo) + (select count(*) from public.gerencias where es_demo) + (select count(*) from public.rutas where es_demo) as ejemplo,
       (select string_agg(x, ' · ') from (
          select 'Región ' || nombre as x from public.regiones union all select 'Zona ' || nombre from public.zonas
          union all select 'Gerencia ' || nombre from public.gerencias union all select 'Ruta ' || nombre from public.rutas) q) as estructura_que_queda,
       (select count(*) from public.perfiles where activo) as usuarios,
       (select count(*) from public.peticiones) as peticiones,
       (select count(*) from public.perfiles p where p.activo and exists (
          select 1 from unnest(string_to_array(coalesce(p.ambito, ''), ',')) a
           where (a like 'ruta:%' and not exists (select 1 from public.rutas r where r.id = split_part(a, ':', 2)::int))
              or (a like 'gerencia:%' and not exists (select 1 from public.gerencias g where g.id = split_part(a, ':', 2)::int))
              or (a like 'zona:%' and not exists (select 1 from public.zonas z where z.id = split_part(a, ':', 2)::int))
              or (a like 'region:%' and not exists (select 1 from public.regiones x where x.id = split_part(a, ':', 2)::int)))) as usuarios_por_reasignar;
