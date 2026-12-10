-- Sistema de crédito y cobranza · Sistema en blanco (NXUS AI)
-- A petición del dueño: borra TODO lo capturado, también lo que él armó, para empezar de cero:
-- clientes, solicitudes, créditos, pagos, tesorería, cuentas bancarias, regiones, zonas,
-- gerencias, rutas, personal, proyecciones, modalidades por gerencia y la bitácora.
-- También se BORRAN los usuarios (todos menos el dueño y soporte): el dueño los vuelve a dar de alta
-- con «Invitar usuario» y a cada quien le llega su acceso al correo.
-- NO toca: la cuenta del dueño ni la de soporte, permisos por cargo, parámetros generales,
-- modalidades generales, reglas de comisiones ni las peticiones.
begin;

alter table public.pagos disable trigger bitacora;
alter table public.solicitudes disable trigger bitacora;
alter table public.creditos disable trigger bitacora;
alter table public.clientes disable trigger bitacora;
alter table public.movimientos_tesoreria disable trigger bitacora;
alter table public.condiciones disable trigger bitacora;
alter table public.perfiles disable trigger bitacora;
alter table public.permisos_usuario disable trigger bitacora;

-- 1 · Operación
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

-- 2 · Estructura, personal, cuentas y proyecciones: todo
delete from public.proyecciones;
delete from public.comisiones_oficina;
delete from public.condiciones where gerencia_id is not null;
delete from public.rutas;
delete from public.oficinas;
delete from public.gerencias;
delete from public.zonas;
delete from public.regiones;
delete from public.personal;
delete from public.cuentas_bancarias;

-- 3 · Usuarios: se borran todos menos el dueño y soporte.
--     Lo que quede a su nombre (por ejemplo, una petición que escribieron) pasa al dueño; el texto y el
--     nombre de quien la escribió no cambian.
create temp table _fuera on commit drop as select id from public.perfiles where rol not in ('dueno', 'soporte');
do $$
declare k record; v_dueno uuid := (select id from public.perfiles where rol = 'dueno' and activo order by creado limit 1);
begin
  if v_dueno is null then raise exception 'No encontré la cuenta del dueño: no se borra nada.'; end if;
  for k in
    select c.conrelid::regclass as tabla, a.attname as col, a.attnotnull as obligatorio
      from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
     where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.confdeltype <> 'c' and c.connamespace = 'public'::regnamespace
  loop
    if k.obligatorio then
      execute format('update %s set %I = $1 where %I in (select id from _fuera)', k.tabla, k.col, k.col) using v_dueno;
    else
      execute format('update %s set %I = null where %I in (select id from _fuera)', k.tabla, k.col, k.col);
    end if;
  end loop;
end $$;
delete from public.permisos_usuario where usuario in (select id from _fuera);
delete from auth.users where id in (select id from _fuera);

-- 4 · Bitácora en blanco, con una sola nota
delete from public.bitacora;

alter table public.pagos enable trigger bitacora;
alter table public.solicitudes enable trigger bitacora;
alter table public.creditos enable trigger bitacora;
alter table public.clientes enable trigger bitacora;
alter table public.movimientos_tesoreria enable trigger bitacora;
alter table public.condiciones enable trigger bitacora;
alter table public.perfiles enable trigger bitacora;
alter table public.permisos_usuario enable trigger bitacora;

insert into public.bitacora (usuario, accion, tabla, registro, detalle)
values (null, 'Sistema en blanco', 'sistema', null, 'A petición del dueño se borró todo lo capturado y los usuarios para empezar de cero.');

-- 5 · Folios de clientes, créditos, solicitudes, pagos y tesorería vuelven a empezar en 1.
--     (Las regiones, zonas, gerencias y rutas no reinician su número interno; no se ve en pantalla.)
do $$
declare t text; s text; hay boolean;
begin
  foreach t in array array['clientes', 'creditos', 'solicitudes', 'pagos', 'gestiones', 'documentos', 'solicitud_mensajes',
                           'reversos', 'movimientos_tesoreria', 'retiros_utilidad', 'proyecciones', 'personal', 'cuentas_bancarias'] loop
    s := pg_get_serial_sequence('public.' || t, 'id');
    execute format('select exists (select 1 from public.%I)', t) into hay;
    if s is not null and not hay then perform setval(s, 1, false); end if;
  end loop;
end $$;

commit;

-- Verificación: todo en 0 menos usuarios_activos (dueño y soporte) y peticiones (igual que antes)
select (select count(*) from public.clientes) + (select count(*) from public.creditos) + (select count(*) from public.solicitudes)
         + (select count(*) from public.pagos) as operacion,
       (select count(*) from public.movimientos_tesoreria) + (select count(*) from public.cuentas_bancarias) as tesoreria,
       (select count(*) from public.regiones) + (select count(*) from public.zonas) + (select count(*) from public.gerencias)
         + (select count(*) from public.oficinas) + (select count(*) from public.rutas) as estructura,
       (select count(*) from public.personal) as personal,
       (select string_agg(nombre || ' (' || rol || ')', ', ') from public.perfiles where activo) as usuarios_activos,
       (select count(*) from public.perfiles where rol not in ('dueno', 'soporte')) as otros_usuarios,
       (select count(*) from public.peticiones) as peticiones;
