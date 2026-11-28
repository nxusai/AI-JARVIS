-- Bloque nuevo del 28 nov 2026 (ya está también al final de esquema.sql).
-- Supabase → SQL Editor → New query → pegar todo → Run. Se puede correr varias veces.

-- ============================================================================
-- La puerta a todo (28 nov 2026): accesos por persona, enlaces, mapa,
-- contenido para vender y las vendedoras.
--
-- · accesos: lo que cada persona puede abrir desde "Accesos" (Abuelito GO, los
--   inventarios, Etiquetas, el mapa, los websites, el contenido para vender y
--   el ranking de vendedoras). Lo prende el admin en Usuarios; el admin lo ve todo.
-- · vendedora: un rol nuevo que SOLO ve "Contenido para vender". Su cuenta la
--   crea el sistema la primera vez que entra desde Abuelito GO (ag_id = su
--   usuario allá). No ve tareas, biblioteca, parrilla, leads, fiesta ni personas.
-- Se puede correr varias veces sin romper nada.
-- ============================================================================

alter table public.perfiles add column if not exists accesos text[] not null default '{}';
alter table public.perfiles add column if not exists ag_usuario text check (ag_usuario is null or ag_usuario ~ '^[a-z0-9._-]{2,30}$');
alter table public.perfiles add column if not exists inv_correo text check (inv_correo is null or inv_correo ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
alter table public.perfiles add column if not exists ag_id uuid;
create unique index if not exists perfiles_ag_id on public.perfiles (ag_id) where ag_id is not null;
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin', 'equipo', 'cliente', 'vendedora'));

create or replace function public.es_vendedora() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(yo_rol() = 'vendedora', false)
$$;

-- Si tengo un acceso ('abuelito_go', 'inv_abuelito', 'inv_semago', 'etiquetas',
-- 'mapa', 'webs', 'contenido', 'vendedoras'). El admin, todos.
create or replace function public.tengo_acceso(que text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol <> 'vendedora'
      and (p.rol = 'admin' or que = any (p.accesos))
  )
$$;

-- Las secciones de siempre: la vendedora no ve ninguna.
create or replace function public.veo(seccion text, empresa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol <> 'vendedora'
      and (
        p.rol = 'admin'
        or (
          (p.empresas is null or empresa = any (p.empresas))
          and case seccion
            when 'tareas' then p.ve_tareas
            when 'biblioteca' then p.ve_biblioteca
            when 'catalogos' then p.ve_catalogos
            when 'parrilla' then p.ve_parrilla
            else false
          end
        )
      )
  )
$$;

-- La vendedora no ve la fiesta ni la lista de personas (solo a sí misma).
drop policy if exists fiesta_ver on public.fiesta_asistentes;
create policy fiesta_ver on public.fiesta_asistentes for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
drop policy if exists fiesta_empresas_ver on public.fiesta_empresas;
create policy fiesta_empresas_ver on public.fiesta_empresas for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
create or replace function public.personas() returns table (id uuid, nombre text, rol text, activo boolean, creador boolean)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.nombre, ''), split_part(coalesce(p.correo, ''), '@', 1), 'Sin nombre'), p.rol, p.activo, coalesce(p.dueno, false)
  from perfiles p
  where auth.uid() is not null and not coalesce(p.eliminado, false)
    and (coalesce(yo_rol(), '') <> 'vendedora' or p.id = auth.uid())
$$;

-- Ultron no es para las vendedoras.
create or replace function public.hablo_con_ultron() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and rol <> 'vendedora' and (ultron or rol = 'admin'))
$$;

-- ---------------------------------------------------------------------------
-- Enlaces: a dónde lleva cada botón de Accesos. Los cambia solo el admin.
-- ---------------------------------------------------------------------------
create table if not exists public.enlaces (
  clave text primary key check (clave ~ '^[a-z0-9_]{2,40}$'),
  url text not null default '' check (url = '' or url ~ '^https://'),
  actualizado timestamptz not null default now()
);
insert into public.enlaces (clave, url) values
  ('abuelito_go', 'https://abuelito-go.netlify.app'),
  ('inv_semago', 'https://inventario-mi-semago.netlify.app'),
  ('etiquetas', ''),
  ('web_semago', 'https://misemago.com'),
  ('web_abuelito', 'https://abuelitocheese.com')
on conflict (clave) do nothing;
alter table public.enlaces enable row level security;
drop policy if exists enlaces_ver on public.enlaces;
create policy enlaces_ver on public.enlaces for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
drop policy if exists enlaces_admin on public.enlaces;
create policy enlaces_admin on public.enlaces for update to authenticated using (es_admin()) with check (es_admin());
drop trigger if exists crm_bitacora on public.enlaces;

-- ---------------------------------------------------------------------------
-- Mapa: los puntos que se agregan a mano (los clientes de Mi Semago). Los de
-- El Abuelito salen de Abuelito GO (función de Netlify "mapa", solo lectura).
-- ---------------------------------------------------------------------------
create table if not exists public.mapa_puntos (
  id uuid primary key default gen_random_uuid(),
  marca text not null check (marca in ('mi-semago', 'abuelito')),
  tipo text not null default 'cliente' check (tipo in ('cliente', 'distribuidor', 'prospecto')),
  nombre text not null check (char_length(nombre) between 1 and 120),
  ciudad text not null default '' check (char_length(ciudad) <= 80),
  estado text not null check (estado ~ '^[A-Z]{2}$'),
  lat double precision check (lat is null or lat between 15 and 72),
  lng double precision check (lng is null or lng between -180 and -60),
  notas text not null default '' check (char_length(notas) <= 500),
  creado_por uuid references public.perfiles (id) on delete set null,
  creado timestamptz not null default now()
);
alter table public.mapa_puntos enable row level security;
drop policy if exists mapa_ver on public.mapa_puntos;
create policy mapa_ver on public.mapa_puntos for select to authenticated using (tengo_acceso('mapa'));
drop policy if exists mapa_agregar on public.mapa_puntos;
create policy mapa_agregar on public.mapa_puntos for insert to authenticated with check (tengo_acceso('mapa') and es_equipo());
drop policy if exists mapa_cambiar on public.mapa_puntos;
create policy mapa_cambiar on public.mapa_puntos for update to authenticated using (tengo_acceso('mapa') and es_equipo()) with check (tengo_acceso('mapa') and es_equipo());
drop policy if exists mapa_borrar on public.mapa_puntos;
create policy mapa_borrar on public.mapa_puntos for delete to authenticated using (es_admin());
create or replace function public.antes_mapa() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.creado := now(); new.creado_por := auth.uid();
  else new.creado := old.creado; new.creado_por := old.creado_por; end if;
  return new;
end $$;
drop trigger if exists crm_antes_mapa on public.mapa_puntos;
create trigger crm_antes_mapa before insert or update on public.mapa_puntos for each row execute function public.antes_mapa();
drop trigger if exists crm_bitacora on public.mapa_puntos;
create trigger crm_bitacora after insert or update or delete on public.mapa_puntos for each row execute function public.anotar_cambio();

-- ---------------------------------------------------------------------------
-- Contenido para vender: cada pieza dice para quién es (redes, vendedoras o
-- las dos), qué tipo es y cuándo vence. La vendedora solo ve lo de vendedoras
-- (o las dos), de sus empresas y sin vencer. Lo sube el equipo; borra el admin.
-- ---------------------------------------------------------------------------
create table if not exists public.piezas (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.empresas (id),
  titulo text not null check (char_length(titulo) between 1 and 160),
  texto text not null default '' check (char_length(texto) <= 3000),
  tipo text not null default 'promo' check (tipo in ('promo', 'precio', 'producto', 'video', 'otro')),
  para text not null default 'ambas' check (para in ('redes', 'vendedoras', 'ambas')),
  vence date,
  activa boolean not null default true,
  pedido_id uuid,
  creado_por uuid references public.perfiles (id) on delete set null,
  creada timestamptz not null default now()
);
create index if not exists piezas_creada on public.piezas (creada desc);

create or replace function public.veo_pieza(p_para text, p_empresa text, p_vence date, p_activa boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo
      and (
        (p.rol <> 'vendedora' and (p.rol = 'admin' or 'contenido' = any (p.accesos) or 'vendedoras' = any (p.accesos)))
        or (
          p.rol = 'vendedora' and p_activa and p_para in ('vendedoras', 'ambas')
          and (p_vence is null or p_vence >= (now() at time zone 'America/New_York')::date)
          and (p.empresas is null or p_empresa = any (p.empresas))
        )
      )
  )
$$;
-- Sube y cambia contenido: el admin, y el equipo con el acceso "contenido".
create or replace function public.subo_contenido() returns boolean
language sql stable security definer set search_path = public as $$
  select es_admin() or (es_equipo() and tengo_acceso('contenido'))
$$;

alter table public.piezas enable row level security;
drop policy if exists piezas_ver on public.piezas;
create policy piezas_ver on public.piezas for select to authenticated using (veo_pieza(para, empresa_id, vence, activa));
drop policy if exists piezas_subir on public.piezas;
create policy piezas_subir on public.piezas for insert to authenticated with check (subo_contenido());
drop policy if exists piezas_cambiar on public.piezas;
create policy piezas_cambiar on public.piezas for update to authenticated using (subo_contenido()) with check (subo_contenido());
drop policy if exists piezas_borrar on public.piezas;
create policy piezas_borrar on public.piezas for delete to authenticated using (es_admin());
create or replace function public.antes_pieza() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then new.creada := now(); new.creado_por := auth.uid();
  else new.creada := old.creada; new.creado_por := old.creado_por; end if;
  return new;
end $$;
drop trigger if exists crm_antes_pieza on public.piezas;
create trigger crm_antes_pieza before insert or update on public.piezas for each row execute function public.antes_pieza();
drop trigger if exists crm_bitacora on public.piezas;
create trigger crm_bitacora after insert or update or delete on public.piezas for each row execute function public.anotar_cambio();

-- Los archivos de cada pieza (imagen, video o PDF), en su propio cajón "piezas".
create table if not exists public.piezas_archivos (
  id uuid primary key default gen_random_uuid(),
  pieza_id uuid not null references public.piezas (id) on delete cascade,
  ruta text not null unique,
  nombre text not null default '',
  tipo_mime text not null default '',
  tamano bigint not null default 0,
  creado timestamptz not null default now()
);
alter table public.piezas_archivos enable row level security;
drop policy if exists piezas_archivos_ver on public.piezas_archivos;
create policy piezas_archivos_ver on public.piezas_archivos for select to authenticated using (exists (select 1 from piezas x where x.id = pieza_id));
drop policy if exists piezas_archivos_subir on public.piezas_archivos;
create policy piezas_archivos_subir on public.piezas_archivos for insert to authenticated with check (subo_contenido());
drop policy if exists piezas_archivos_borrar on public.piezas_archivos;
create policy piezas_archivos_borrar on public.piezas_archivos for delete to authenticated using (es_admin());

insert into storage.buckets (id, name, public, file_size_limit)
values ('piezas', 'piezas', false, 104857600)
on conflict (id) do nothing;
drop policy if exists piezas_bajar on storage.objects;
create policy piezas_bajar on storage.objects for select to authenticated using (
  bucket_id = 'piezas' and exists (select 1 from public.piezas_archivos a where a.ruta = objects.name)
);
drop policy if exists piezas_guardar on storage.objects;
create policy piezas_guardar on storage.objects for insert to authenticated with check (bucket_id = 'piezas' and public.subo_contenido());
drop policy if exists piezas_quitar on storage.objects;
create policy piezas_quitar on storage.objects for delete to authenticated using (bucket_id = 'piezas' and public.es_admin());

-- Lo que hace cada quien con una pieza (la prueba): la hora la pone el servidor.
create table if not exists public.pieza_usos (
  id bigserial primary key,
  pieza_id uuid not null references public.piezas (id) on delete cascade,
  quien uuid not null references public.perfiles (id) on delete cascade,
  accion text not null check (accion in ('vio', 'descargo', 'compartio', 'copio', 'sirvio', 'no_sirvio')),
  cuando timestamptz not null default now()
);
create index if not exists pieza_usos_quien on public.pieza_usos (quien, cuando desc);
create or replace function public.antes_uso() returns trigger
language plpgsql as $$
begin
  new.quien := auth.uid();
  new.cuando := now();
  return new;
end $$;
drop trigger if exists crm_antes_uso on public.pieza_usos;
create trigger crm_antes_uso before insert on public.pieza_usos for each row execute function public.antes_uso();
alter table public.pieza_usos enable row level security;
drop policy if exists usos_anotar on public.pieza_usos;
create policy usos_anotar on public.pieza_usos for insert to authenticated with check (exists (select 1 from piezas x where x.id = pieza_id));
drop policy if exists usos_ver on public.pieza_usos;
create policy usos_ver on public.pieza_usos for select to authenticated using (quien = auth.uid() or tengo_acceso('vendedoras'));

-- Lo que piden las vendedoras: Pedido → En proceso → Listo.
create table if not exists public.pedidos_contenido (
  id uuid primary key default gen_random_uuid(),
  pedido_por uuid not null references public.perfiles (id) on delete cascade,
  empresa_id text references public.empresas (id),
  tipo text not null default 'otro' check (tipo in ('promo', 'precio', 'producto', 'video', 'otro')),
  que text not null check (char_length(que) between 3 and 1000),
  para_cuando text not null default '' check (char_length(para_cuando) <= 80),
  estado text not null default 'pedido' check (estado in ('pedido', 'en_proceso', 'listo')),
  respuesta text not null default '' check (char_length(respuesta) <= 1000),
  pieza_id uuid references public.piezas (id) on delete set null,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create or replace function public.antes_pedido_contenido() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.pedido_por := auth.uid(); new.creado := now(); new.estado := 'pedido'; new.respuesta := ''; new.pieza_id := null;
  else
    new.pedido_por := old.pedido_por; new.creado := old.creado; new.que := old.que; new.tipo := old.tipo; new.para_cuando := old.para_cuando;
  end if;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists crm_antes_pedido_contenido on public.pedidos_contenido;
create trigger crm_antes_pedido_contenido before insert or update on public.pedidos_contenido for each row execute function public.antes_pedido_contenido();
drop trigger if exists crm_bitacora on public.pedidos_contenido;
create trigger crm_bitacora after insert or update or delete on public.pedidos_contenido for each row execute function public.anotar_cambio();
alter table public.pedidos_contenido enable row level security;
drop policy if exists pedidos_c_pedir on public.pedidos_contenido;
create policy pedidos_c_pedir on public.pedidos_contenido for insert to authenticated with check (es_vendedora());
drop policy if exists pedidos_c_ver on public.pedidos_contenido;
create policy pedidos_c_ver on public.pedidos_contenido for select to authenticated using (pedido_por = auth.uid() or subo_contenido() or tengo_acceso('vendedoras'));
drop policy if exists pedidos_c_mover on public.pedidos_contenido;
create policy pedidos_c_mover on public.pedidos_contenido for update to authenticated using (subo_contenido()) with check (subo_contenido());
drop policy if exists pedidos_c_borrar on public.pedidos_contenido;
create policy pedidos_c_borrar on public.pedidos_contenido for delete to authenticated using (es_admin());

-- El ranking de vendedoras (admin y quien tenga el acceso "vendedoras"):
-- cuánto usa cada una el contenido, cuánto pide y cuándo entró por última vez.
-- Cada vez que alguien abre el sistema (lo anota la página; "ver como" no cuenta).
create table if not exists public.entradas (
  id bigserial primary key,
  quien uuid not null references public.perfiles (id) on delete cascade,
  cuando timestamptz not null default now()
);
create index if not exists entradas_quien on public.entradas (quien, cuando desc);
create or replace function public.antes_entrada() returns trigger
language plpgsql as $$
begin
  new.quien := auth.uid();
  new.cuando := now();
  return new;
end $$;
drop trigger if exists crm_antes_entrada on public.entradas;
create trigger crm_antes_entrada before insert on public.entradas for each row execute function public.antes_entrada();
alter table public.entradas enable row level security;
drop policy if exists entradas_anotar on public.entradas;
create policy entradas_anotar on public.entradas for insert to authenticated with check (yo_rol() is not null);
drop policy if exists entradas_ver on public.entradas;
create policy entradas_ver on public.entradas for select to authenticated using (quien = auth.uid() or es_admin() or tengo_acceso('vendedoras'));

create or replace function public.vendedoras_ranking()
returns table (id uuid, nombre text, activo boolean, ultimo_acceso timestamptz, vio int, descargo int, compartio int, copio int, sirvio int, no_sirvio int, pedidos int, ultima_accion timestamptz)
language sql stable security definer set search_path = public as $$
  select p.id, p.nombre, p.activo, (select max(e.cuando) from entradas e where e.quien = p.id),
    count(*) filter (where x.accion = 'vio')::int,
    count(*) filter (where x.accion = 'descargo')::int,
    count(*) filter (where x.accion = 'compartio')::int,
    count(*) filter (where x.accion = 'copio')::int,
    count(*) filter (where x.accion = 'sirvio')::int,
    count(*) filter (where x.accion = 'no_sirvio')::int,
    (select count(*)::int from pedidos_contenido c where c.pedido_por = p.id),
    max(x.cuando)
  from perfiles p
  left join pieza_usos x on x.quien = p.id
  where p.rol = 'vendedora' and not p.eliminado and tengo_acceso('vendedoras')
  group by p.id, p.nombre, p.activo
$$;
revoke all on function public.vendedoras_ranking() from public, anon;
grant execute on function public.vendedoras_ranking() to authenticated;

-- Los admins y quien ve el ranking leen los nombres de las vendedoras en el historial.
drop policy if exists perfiles_ver on public.perfiles;
create policy perfiles_ver on public.perfiles for select to authenticated using (
  id = auth.uid() or es_equipo() or (rol = 'vendedora' and tengo_acceso('vendedoras'))
);

-- Los accesos y a qué cuenta de Abuelito GO / Inventario entra cada quien: solo
-- los cambia el administrador principal (o el sistema, al crear una vendedora).
create or replace function public.cuidar_accesos() returns trigger
language plpgsql as $$
begin
  if es_consola() or es_sistema() then return new; end if;
  if (new.accesos is distinct from old.accesos or new.ag_usuario is distinct from old.ag_usuario
      or new.inv_correo is distinct from old.inv_correo or new.ag_id is distinct from old.ag_id)
     and not es_dueno() then
    raise exception 'Los accesos solo los cambia el administrador principal';
  end if;
  if new.rol = 'vendedora' and old.rol <> 'vendedora' and not es_dueno() then
    raise exception 'Las vendedoras las crea el sistema al entrar desde Abuelito GO';
  end if;
  return new;
end $$;
drop trigger if exists crm_cuidar_accesos on public.perfiles;
create trigger crm_cuidar_accesos before update on public.perfiles
  for each row execute function public.cuidar_accesos();
