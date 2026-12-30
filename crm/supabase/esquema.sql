-- Centro de trabajo Mi Semago · Abuelito
--
-- Se pega una sola vez en Supabase → SQL Editor → Run. Crea las tablas, los
-- candados (quién puede ver y tocar qué) y el lugar de los archivos.
--
-- Las reglas viven aquí, en la base de datos, no en la página: aunque alguien
-- se brincara la página, la base de datos no le deja.
--
--   cliente  pide tareas y correcciones, aprueba, ve y descarga.
--            Solo ve SUS tareas (Senen no ve las de Gerardo, ni al revés).
--            Lo que escribe no lo puede cambiar nadie.
--   equipo   mueve estatus y fecha compromiso, sube los PDFs, organiza la
--            biblioteca y los catálogos. No puede cambiar lo que escribió el
--            cliente ni aprobar por él.
--   admin    lo mismo que el equipo, más usuarios, bitácora y borrar.
--
-- Nada se reemplaza: cada PDF nuevo (entrega, corrección, versión) se guarda
-- junto a los anteriores. Lo que pidió el cliente no se cambia: si cambia de
-- idea, agrega una actualización (texto y/o archivos) dentro de la misma tarea.
-- Borrar solo lo puede el admin.
--
-- Se puede volver a correr completo sin perder nada (así se aplican mejoras).

-- ---------------------------------------------------------------------------
-- Empresas
-- ---------------------------------------------------------------------------

create table if not exists public.empresas (
  id text primary key,
  nombre text not null,
  grupo text,
  orden int not null default 0,
  activa boolean not null default true
);

insert into public.empresas (id, nombre, grupo, orden, activa) values
  ('abuelito-cheese', 'Abuelito Cheese', 'Abuelito INC', 1, true),
  ('abuelito-meat', 'Abuelito Meat', 'Abuelito INC', 2, true),
  ('abuelito-corn', 'Abuelito Corn', 'Abuelito INC', 3, true),
  ('mi-semago', 'Mi Semago', null, 4, true),
  ('vayro', 'VAYRO', null, 5, false)
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Personas
-- ---------------------------------------------------------------------------

create table if not exists public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  correo text not null default '',
  rol text not null default 'cliente' check (rol in ('admin', 'equipo', 'cliente')),
  activo boolean not null default false,
  empresas text[], -- null = todas
  ve_tareas boolean not null default true,
  ve_biblioteca boolean not null default true,
  ve_catalogos boolean not null default true,
  telegram text,
  creado timestamptz not null default now()
);

-- Quién habla con Ultron (la dirección). Lo prende el admin en Usuarios.
alter table public.perfiles add column if not exists ultron boolean not null default false;
-- Parrilla: si la ve, y si puede pedir contenidos extra del mes (lo decide el admin).
alter table public.perfiles add column if not exists ve_parrilla boolean not null default true;
alter table public.perfiles add column if not exists pide_extras boolean not null default false;
-- Leads de Mi Semago (los que llegan de WhatsApp y llama Ana Sofi): quién los ve.
alter table public.perfiles add column if not exists ve_leads boolean not null default false;

-- El dueño (Eduardo): a su perfil y a su acceso solo los toca él. Hay uno solo.
alter table public.perfiles add column if not exists dueno boolean not null default false;
-- La contraseña la puso el admin: al entrar se le ofrece cambiarla por una suya.
alter table public.perfiles add column if not exists clave_temporal boolean not null default false;
create unique index if not exists perfiles_un_dueno on public.perfiles (dueno) where dueno;
-- Con este nombre entra la persona (por ejemplo "senen"); el correo es aparte y opcional.
alter table public.perfiles add column if not exists usuario text;
create unique index if not exists perfiles_usuario_unico on public.perfiles (usuario) where usuario is not null;
-- Eliminado por el dueño. Si no tenía historial se borra de verdad; si pidió o
-- subió algo, su cuenta de entrada se cierra para siempre y su nombre se queda
-- solo para que sus tareas y archivos sigan diciendo de quién son.
alter table public.perfiles add column if not exists eliminado boolean not null default false;

-- Quién soy, según la sesión. "security definer" para que las reglas de
-- perfiles no se muerdan la cola.
create or replace function public.yo_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from perfiles where id = auth.uid() and activo
$$;

create or replace function public.es_equipo() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(yo_rol() in ('admin', 'equipo'), false)
$$;

create or replace function public.es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(yo_rol() = 'admin', false)
$$;

-- Si puedo ver una empresa en una sección ('tareas', 'biblioteca', 'catalogos',
-- 'parrilla'). El admin ve todo; el equipo y los clientes, según sus permisos
-- (empresas y secciones que el admin les prende en Usuarios).
create or replace function public.veo(seccion text, empresa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo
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

-- Lo hace el sistema (aprobar, fechas automáticas), no una persona a mano.
create or replace function public.es_sistema() returns boolean
language sql stable as $$
  select auth.uid() is null or coalesce(current_setting('crm.sistema', true), '') = '1'
$$;

-- Eduardo directo en Supabase (SQL Editor o el panel). Es la única puerta para
-- cambiar al dueño desde fuera de su propia sesión. "session_user" no cambia
-- dentro de funciones ni con la llave de servicio (esa entra como authenticator).
create or replace function public.es_consola() returns boolean
language sql stable as $$
  select session_user in ('postgres', 'supabase_admin')
$$;

create or replace function public.es_dueno() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select dueno from perfiles where id = auth.uid() and activo), false)
$$;

-- Cada usuario nuevo nace con su perfil. El primero de todos es el admin; los
-- demás nacen apagados hasta que el admin los acomoda (los crea el admin desde
-- la página, nadie se puede registrar solo).
create or replace function public.nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into perfiles (id, nombre, correo, rol, activo, dueno)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'nombre', ''),
    coalesce(new.email, ''),
    case when exists (select 1 from perfiles where rol = 'admin') then 'cliente' else 'admin' end,
    not exists (select 1 from perfiles where rol = 'admin'),
    not exists (select 1 from perfiles where rol = 'admin' or dueno)
  )
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists crm_nuevo_usuario on auth.users;
create trigger crm_nuevo_usuario after insert on auth.users
  for each row execute function public.nuevo_usuario();

-- Los candados de las personas:
-- · Al dueño solo lo cambia él mismo (ni otro admin ni la llave de servicio);
--   desde fuera, solo Eduardo directo en Supabase.
-- · Nadie nombra administradores más que el dueño.
-- · El usuario y el correo se cambian solo por Usuarios → Editar (para que el
--   de entrar y el del perfil no se desacomoden).
-- · El admin no se puede quitar a sí mismo lo de admin (para no quedarse fuera).
create or replace function public.cuidar_perfil() returns trigger
language plpgsql as $$
begin
  if es_consola() then return new; end if;
  if new.id <> old.id then raise exception 'No se puede cambiar el id'; end if;
  if new.dueno is distinct from old.dueno then
    raise exception 'El administrador principal solo se cambia directo en Supabase';
  end if;
  if old.dueno and auth.uid() is distinct from old.id then
    raise exception 'El acceso del administrador principal solo lo cambia él';
  end if;
  if new.rol = 'admin' and old.rol <> 'admin' and not es_dueno() then
    raise exception 'Solo el administrador principal nombra administradores';
  end if;
  if old.eliminado and (new.activo or not new.eliminado or new.usuario is not null) then
    raise exception 'Ese usuario ya fue eliminado';
  end if;
  if es_sistema() then return new; end if;
  if new.eliminado is distinct from old.eliminado then
    raise exception 'Para eliminar usa Usuarios → Eliminar';
  end if;
  if new.correo is distinct from old.correo or new.usuario is distinct from old.usuario then
    raise exception 'El usuario y el correo se cambian en Usuarios → Editar';
  end if;
  if old.id = auth.uid() and (new.rol <> old.rol or not new.activo) then
    raise exception 'No te puedes quitar tu propio acceso de admin';
  end if;
  return new;
end $$;

drop trigger if exists crm_cuidar_perfil on public.perfiles;
create trigger crm_cuidar_perfil before update on public.perfiles
  for each row execute function public.cuidar_perfil();

-- Al dueño no lo borra nadie (tampoco borrando su cuenta de entrada, que
-- arrastraría su perfil). Solo Eduardo directo en Supabase.
create or replace function public.cuidar_dueno() returns trigger
language plpgsql as $$
begin
  if old.dueno and not es_consola() then
    raise exception 'Al administrador principal no lo puede borrar nadie';
  end if;
  return old;
end $$;

drop trigger if exists crm_cuidar_dueno on public.perfiles;
create trigger crm_cuidar_dueno before delete on public.perfiles
  for each row execute function public.cuidar_dueno();

-- Nadie nace dueño ni admin por fuera (los perfiles los crea crm_nuevo_usuario).
create or replace function public.cuidar_alta() returns trigger
language plpgsql as $$
begin
  if es_consola() or current_user = 'postgres' then return new; end if;
  if new.dueno or new.rol = 'admin' then
    raise exception 'Solo el administrador principal nombra administradores';
  end if;
  return new;
end $$;

drop trigger if exists crm_cuidar_alta on public.perfiles;
create trigger crm_cuidar_alta before insert on public.perfiles
  for each row execute function public.cuidar_alta();

-- El dueño es el primer admin que hubo (se marca una vez; correrlo de nuevo no cambia nada).
update public.perfiles set dueno = true
where id = (select id from public.perfiles where rol = 'admin' order by creado limit 1)
  and not exists (select 1 from public.perfiles where dueno);

-- Ya puse mi propia contraseña: se apaga el aviso de "cámbiala".
create or replace function public.ya_cambie_mi_clave() returns void
language sql security definer set search_path = public as $$
  update perfiles set clave_temporal = false where id = auth.uid() and clave_temporal
$$;
revoke all on function public.ya_cambie_mi_clave() from public, anon;
grant execute on function public.ya_cambie_mi_clave() to authenticated;

-- ---------------------------------------------------------------------------
-- Tareas y correcciones
-- ---------------------------------------------------------------------------

create table if not exists public.tareas (
  id uuid primary key default gen_random_uuid(),
  folio serial unique,
  -- Del cliente (nadie más lo cambia)
  cliente_id uuid not null references public.perfiles (id),
  empresa_id text not null references public.empresas (id),
  titulo text not null check (char_length(titulo) between 1 and 200),
  descripcion text not null default '' check (char_length(descripcion) <= 5000),
  urgente boolean not null default false,
  pedida timestamptz not null default now(),
  creada_por uuid references public.perfiles (id),
  -- Del equipo
  estatus text not null default 'recibida'
    check (estatus in ('recibida', 'en-proceso', 'entregada', 'en-correccion', 'aprobada')),
  compromiso date,
  -- Del sistema
  entregada timestamptz,
  aprobada timestamptz,
  actualizada timestamptz not null default now()
);

create index if not exists tareas_cliente on public.tareas (cliente_id, pedida desc);
create index if not exists tareas_pedida on public.tareas (pedida desc);

create table if not exists public.correcciones (
  id uuid primary key default gen_random_uuid(),
  tarea_id uuid not null references public.tareas (id) on delete cascade,
  n int not null,
  -- Del cliente
  instrucciones text not null check (char_length(instrucciones) between 1 and 5000),
  pedida timestamptz not null default now(),
  pedida_por uuid references public.perfiles (id),
  -- Del equipo
  estatus text not null default 'pedida' check (estatus in ('pedida', 'en-proceso', 'entregada')),
  -- Del sistema
  entregada timestamptz,
  unique (tarea_id, n)
);

create or replace function public.antes_tarea() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.pedida := now();
    new.creada_por := auth.uid();
    new.entregada := null;
    new.aprobada := null;
    new.tomada_por := null;
    new.tomada := null;
    new.actualizada := now();
    if not es_equipo() then
      -- El cliente pide; lo demás lo pone el equipo.
      new.estatus := 'recibida';
      new.compromiso := null;
    elsif new.estatus not in ('recibida', 'en-proceso') then
      new.estatus := 'recibida';
    end if;
    return new;
  end if;

  if es_sistema() then
    new.actualizada := now();
    return new;
  end if;
  if not es_equipo() then
    raise exception 'Solo el equipo puede cambiar una tarea';
  end if;
  -- Lo del cliente no se toca.
  if new.cliente_id is distinct from old.cliente_id
    or new.empresa_id is distinct from old.empresa_id
    or new.titulo is distinct from old.titulo
    or new.descripcion is distinct from old.descripcion
    or new.urgente is distinct from old.urgente
    or new.pedida is distinct from old.pedida
    or new.creada_por is distinct from old.creada_por then
    raise exception 'Lo que escribió el cliente no se puede cambiar';
  end if;
  -- Las fechas automáticas y la aprobación no se ponen a mano.
  if new.entregada is distinct from old.entregada or new.aprobada is distinct from old.aprobada then
    raise exception 'Esa fecha se pone sola';
  end if;
  if old.estatus = 'aprobada' and new.estatus is distinct from old.estatus then
    raise exception 'La tarea ya está aprobada';
  end if;
  if new.estatus = 'aprobada' and old.estatus <> 'aprobada' then
    raise exception 'Solo el cliente aprueba';
  end if;
  -- Quién la tomó (el que la pasó de "Pedida" a trabajarla) y cuándo: se pone solo.
  if new.tomada_por is distinct from old.tomada_por or new.tomada is distinct from old.tomada then
    raise exception 'Esa fecha se pone sola';
  end if;
  if old.estatus = 'recibida' and new.estatus <> 'recibida' and old.tomada_por is null then
    new.tomada_por := auth.uid();
    new.tomada := now();
  end if;
  -- Si el equipo la marca "Entregada" a mano (sin subir el PDF con el botón), la
  -- fecha de entrega se pone sola: así el cliente la puede aprobar o corregir.
  if new.estatus = 'entregada' and new.entregada is null then
    new.entregada := now();
  end if;
  new.actualizada := now();
  return new;
end $$;

drop trigger if exists crm_antes_tarea on public.tareas;
create trigger crm_antes_tarea before insert or update on public.tareas
  for each row execute function public.antes_tarea();

create or replace function public.antes_correccion() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    perform 1 from tareas where id = new.tarea_id for update;
    select coalesce(max(n), 0) + 1 into new.n from correcciones where tarea_id = new.tarea_id;
    new.pedida := now();
    new.pedida_por := auth.uid();
    new.estatus := 'pedida';
    new.entregada := null;
    return new;
  end if;

  if es_sistema() then return new; end if;
  if not es_equipo() then
    raise exception 'Solo el equipo puede cambiar una corrección';
  end if;
  if new.tarea_id is distinct from old.tarea_id
    or new.n is distinct from old.n
    or new.instrucciones is distinct from old.instrucciones
    or new.pedida is distinct from old.pedida
    or new.pedida_por is distinct from old.pedida_por then
    raise exception 'Lo que escribió el cliente no se puede cambiar';
  end if;
  if new.entregada is distinct from old.entregada then
    raise exception 'Esa fecha se pone sola';
  end if;
  return new;
end $$;

drop trigger if exists crm_antes_correccion on public.correcciones;
create trigger crm_antes_correccion before insert or update on public.correcciones
  for each row execute function public.antes_correccion();

-- Al pedir una corrección, la tarea pasa a "en corrección".
create or replace function public.despues_correccion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('crm.sistema', '1', true);
  update tareas set estatus = 'en-correccion' where id = new.tarea_id and estatus <> 'aprobada';
  perform set_config('crm.sistema', '', true);
  return new;
end $$;

drop trigger if exists crm_despues_correccion on public.correcciones;
create trigger crm_despues_correccion after insert on public.correcciones
  for each row execute function public.despues_correccion();

-- El botón "Aprobado": el cliente dueño de la tarea (o el admin, que ve todo y
-- puede aprobar por él), y solo si ya hay algo entregado.
create or replace function public.aprobar(p_tarea uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t tareas;
begin
  select * into t from tareas where id = p_tarea for update;
  if not found or not ((t.cliente_id = auth.uid() and yo_rol() = 'cliente') or yo_rol() = 'admin') then
    raise exception 'Solo quien pidió la tarea (o el administrador) la puede aprobar';
  end if;
  if t.estatus = 'aprobada' then return; end if;
  if t.entregada is null and t.estatus <> 'entregada' then
    raise exception 'Todavía no hay nada entregado para aprobar';
  end if;
  perform set_config('crm.sistema', '1', true);
  update tareas set estatus = 'aprobada', aprobada = now() where id = p_tarea;
  perform set_config('crm.sistema', '', true);
end $$;

-- Actualizaciones: el cliente no cambia lo que pidió; si cambió de idea, agrega
-- instrucciones nuevas (y archivos) a la misma tarea. Quedan todas, con fecha.
create table if not exists public.notas (
  id uuid primary key default gen_random_uuid(),
  tarea_id uuid not null references public.tareas (id) on delete cascade,
  texto text not null default '' check (char_length(texto) <= 5000),
  creada timestamptz not null default now(),
  autor uuid references public.perfiles (id)
);

create index if not exists notas_tarea on public.notas (tarea_id, creada);

create or replace function public.antes_nota() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.creada := now();
    new.autor := auth.uid();
    return new;
  end if;
  if es_sistema() then return new; end if;
  raise exception 'Las actualizaciones no se cambian; se agrega una nueva';
end $$;

drop trigger if exists crm_antes_nota on public.notas;
create trigger crm_antes_nota before insert or update on public.notas
  for each row execute function public.antes_nota();

-- ---------------------------------------------------------------------------
-- Biblioteca y archivos
-- ---------------------------------------------------------------------------

create table if not exists public.carpetas (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.empresas (id),
  padre_id uuid references public.carpetas (id) on delete restrict,
  nombre text not null check (char_length(nombre) between 1 and 120),
  creada timestamptz not null default now(),
  unique nulls not distinct (empresa_id, padre_id, nombre)
);

create table if not exists public.archivos (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('referencia', 'entrega', 'biblioteca', 'catalogo', 'contenido')),
  empresa_id text not null references public.empresas (id),
  tarea_id uuid references public.tareas (id) on delete cascade,
  correccion_id uuid references public.correcciones (id) on delete cascade,
  carpeta_id uuid references public.carpetas (id) on delete restrict,
  nombre text not null check (char_length(nombre) between 1 and 200),
  ruta text not null,
  tamano bigint not null default 0,
  tipo_mime text not null default '',
  subido timestamptz not null default now(),
  subido_por uuid references public.perfiles (id),
  anterior_id uuid references public.archivos (id) on delete set null,
  vigente boolean not null default true,
  notas text not null default ''
);

create index if not exists archivos_tarea on public.archivos (tarea_id);
create index if not exists archivos_carpeta on public.archivos (carpeta_id);

-- Los archivos de una actualización van pegados a ella.
alter table public.archivos add column if not exists nota_id uuid references public.notas (id) on delete cascade;

create or replace function public.antes_archivo() returns trigger
language plpgsql as $$
declare t tareas; prev archivos;
begin
  if tg_op = 'INSERT' then
    new.subido := now();
    new.subido_por := auth.uid();
    new.vigente := true;
    if new.tipo in ('referencia', 'entrega') then
      select * into t from tareas where id = new.tarea_id;
      if not found then raise exception 'Falta la tarea'; end if;
      new.empresa_id := t.empresa_id;
      new.carpeta_id := null;
      if new.correccion_id is not null
        and not exists (select 1 from correcciones where id = new.correccion_id and tarea_id = new.tarea_id) then
        raise exception 'Esa corrección no es de esta tarea';
      end if;
      if new.tipo = 'referencia' then
        new.correccion_id := null;
        if new.nota_id is not null
          and not exists (select 1 from notas where id = new.nota_id and tarea_id = new.tarea_id) then
          raise exception 'Esa actualización no es de esta tarea';
        end if;
      else
        new.nota_id := null;
      end if;
    else
      new.tarea_id := null;
      new.correccion_id := null;
      new.nota_id := null;
      if new.tipo = 'biblioteca' and new.carpeta_id is not null then
        select empresa_id into new.empresa_id from carpetas where id = new.carpeta_id;
      end if;
      if new.tipo = 'catalogo' then new.carpeta_id := null; end if;
      -- El material de la parrilla va pegado a su contenido y es de su empresa.
      if new.tipo = 'contenido' then
        new.carpeta_id := null;
        select empresa_id into new.empresa_id from contenidos where id = new.contenido_id;
        if not found then raise exception 'Falta el contenido'; end if;
      else
        new.contenido_id := null;
      end if;
    end if;
    -- Una versión nueva: hereda el lugar de la anterior.
    if new.anterior_id is not null then
      select * into prev from archivos where id = new.anterior_id;
      if not found or prev.tipo <> new.tipo or prev.tipo not in ('biblioteca', 'catalogo') then
        raise exception 'Solo la biblioteca y los catálogos tienen versiones';
      end if;
      new.empresa_id := prev.empresa_id;
      new.carpeta_id := prev.carpeta_id;
    end if;
    return new;
  end if;

  if es_sistema() then return new; end if;
  if not es_equipo() then raise exception 'Solo el equipo puede cambiar archivos'; end if;
  if new.tipo is distinct from old.tipo
    or new.tarea_id is distinct from old.tarea_id
    or new.correccion_id is distinct from old.correccion_id
    or new.ruta is distinct from old.ruta
    or new.subido is distinct from old.subido
    or new.subido_por is distinct from old.subido_por
    or new.anterior_id is distinct from old.anterior_id
    or new.vigente is distinct from old.vigente
    or new.nota_id is distinct from old.nota_id
    or new.contenido_id is distinct from old.contenido_id then
    raise exception 'De un archivo solo se cambia el nombre, la carpeta y las notas';
  end if;
  if old.tipo in ('referencia', 'entrega') and (new.nombre is distinct from old.nombre or new.carpeta_id is distinct from old.carpeta_id) then
    raise exception 'Los archivos de una tarea se quedan como se subieron';
  end if;
  if new.carpeta_id is distinct from old.carpeta_id and new.carpeta_id is not null then
    select empresa_id into new.empresa_id from carpetas where id = new.carpeta_id;
  elsif new.empresa_id is distinct from old.empresa_id and new.carpeta_id is not null then
    raise exception 'El archivo está dentro de una carpeta de otra empresa';
  end if;
  return new;
end $$;

drop trigger if exists crm_antes_archivo on public.archivos;
create trigger crm_antes_archivo before insert or update on public.archivos
  for each row execute function public.antes_archivo();

-- Al subir una entrega: la fecha de entrega se pone sola y el estatus cambia.
-- Al subir una versión: la anterior deja de ser la vigente (no se borra).
create or replace function public.despues_archivo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform set_config('crm.sistema', '1', true);
  if new.tipo = 'entrega' then
    if new.correccion_id is not null then
      update correcciones set estatus = 'entregada', entregada = new.subido where id = new.correccion_id;
    end if;
    update tareas t set
      entregada = new.subido,
      estatus = case
        when t.estatus = 'aprobada' then t.estatus
        when exists (select 1 from correcciones c where c.tarea_id = t.id and c.estatus <> 'entregada') then 'en-correccion'
        else 'entregada'
      end
    where t.id = new.tarea_id;
  end if;
  if new.anterior_id is not null then
    update archivos set vigente = false where id = new.anterior_id;
  end if;
  perform set_config('crm.sistema', '', true);
  return new;
end $$;

drop trigger if exists crm_despues_archivo on public.archivos;
create trigger crm_despues_archivo after insert on public.archivos
  for each row execute function public.despues_archivo();

-- ---------------------------------------------------------------------------
-- Bitácora: quién hizo qué y cuándo (solo la ve el admin)
-- ---------------------------------------------------------------------------

create table if not exists public.bitacora (
  id bigserial primary key,
  cuando timestamptz not null default now(),
  quien uuid,
  accion text not null,
  tabla text not null default '',
  fila text,
  detalle jsonb not null default '{}'::jsonb
);

create index if not exists bitacora_cuando on public.bitacora (cuando desc);

create or replace function public.anotar_cambio() returns trigger
language plpgsql security definer set search_path = public as $$
declare viejo jsonb; nuevo jsonb; cambios jsonb := '{}'::jsonb; k text;
begin
  if tg_op = 'DELETE' then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'borró', tg_table_name, (to_jsonb(old) ->> 'id'), to_jsonb(old));
    return old;
  end if;
  nuevo := to_jsonb(new);
  if tg_op = 'INSERT' then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'creó', tg_table_name, nuevo ->> 'id', nuevo - 'descripcion' - 'instrucciones');
    return new;
  end if;
  viejo := to_jsonb(old);
  for k in select jsonb_object_keys(nuevo) loop
    if k <> 'actualizada' and nuevo -> k is distinct from viejo -> k then
      cambios := cambios || jsonb_build_object(k, jsonb_build_array(viejo -> k, nuevo -> k));
    end if;
  end loop;
  if cambios <> '{}'::jsonb then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'cambió', tg_table_name, nuevo ->> 'id', cambios);
  end if;
  return new;
end $$;

do $$
declare t text;
begin
  foreach t in array array['tareas', 'correcciones', 'notas', 'archivos', 'carpetas', 'perfiles', 'empresas'] loop
    execute format('drop trigger if exists crm_bitacora on public.%I', t);
    execute format('create trigger crm_bitacora after insert or update or delete on public.%I for each row execute function public.anotar_cambio()', t);
  end loop;
end $$;

-- Descargas y envíos por correo, que no cambian nada pero conviene saber.
-- Corre como quien la llama: solo anota archivos que esa persona puede ver.
create or replace function public.anotar(p_accion text, p_archivo uuid) returns void
language sql security invoker set search_path = public as $$
  insert into bitacora (quien, accion, tabla, fila) values (auth.uid(), p_accion, 'archivos', p_archivo::text)
$$;

grant execute on function public.anotar(text, uuid) to authenticated;
grant execute on function public.aprobar(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Candados (Row Level Security)
-- ---------------------------------------------------------------------------

alter table public.empresas enable row level security;
alter table public.perfiles enable row level security;
alter table public.tareas enable row level security;
alter table public.correcciones enable row level security;
alter table public.notas enable row level security;
alter table public.carpetas enable row level security;
alter table public.archivos enable row level security;
alter table public.bitacora enable row level security;

-- Empresas: todos los que entran las ven; el admin las prende o apaga.
drop policy if exists empresas_ver on public.empresas;
create policy empresas_ver on public.empresas for select to authenticated using (yo_rol() is not null);
drop policy if exists empresas_admin on public.empresas;
create policy empresas_admin on public.empresas for update to authenticated using (es_admin()) with check (es_admin());

-- Perfiles: cada quien ve el suyo; el equipo ve a todos; solo el admin cambia.
drop policy if exists perfiles_ver on public.perfiles;
create policy perfiles_ver on public.perfiles for select to authenticated using (id = auth.uid() or es_equipo());
drop policy if exists perfiles_admin on public.perfiles;
create policy perfiles_admin on public.perfiles for update to authenticated using (es_admin()) with check (es_admin());

-- Tareas: el cliente solo las suyas; el equipo las de las empresas que le tocan.
drop policy if exists tareas_ver on public.tareas;
create policy tareas_ver on public.tareas for select to authenticated
  using (veo('tareas', empresa_id) and (es_equipo() or cliente_id = auth.uid()));
drop policy if exists tareas_pedir on public.tareas;
create policy tareas_pedir on public.tareas for insert to authenticated
  with check (
    (cliente_id = auth.uid() and yo_rol() = 'cliente' and veo('tareas', empresa_id))
    -- El equipo registra a nombre de un cliente que pueda entrar (no apagado ni eliminado).
    or (es_equipo() and veo('tareas', empresa_id) and exists (select 1 from perfiles p where p.id = cliente_id and p.rol = 'cliente' and p.activo and not p.eliminado))
  );
drop policy if exists tareas_equipo on public.tareas;
create policy tareas_equipo on public.tareas for update to authenticated using (es_equipo() and veo('tareas', empresa_id)) with check (es_equipo() and veo('tareas', empresa_id));
drop policy if exists tareas_borrar on public.tareas;
create policy tareas_borrar on public.tareas for delete to authenticated using (es_admin());

-- Correcciones: se ven si se ve la tarea; las pide el cliente dueño de una
-- tarea ya entregada y no aprobada.
drop policy if exists correcciones_ver on public.correcciones;
create policy correcciones_ver on public.correcciones for select to authenticated
  using (exists (select 1 from tareas t where t.id = tarea_id));
drop policy if exists correcciones_pedir on public.correcciones;
create policy correcciones_pedir on public.correcciones for insert to authenticated
  with check (
    yo_rol() in ('cliente', 'admin')
    and exists (
      select 1 from tareas t
      where t.id = tarea_id and (t.cliente_id = auth.uid() or yo_rol() = 'admin') and (t.entregada is not null or t.estatus = 'entregada') and t.estatus <> 'aprobada'
    )
  );
drop policy if exists correcciones_equipo on public.correcciones;
create policy correcciones_equipo on public.correcciones for update to authenticated using (es_equipo()) with check (es_equipo());
drop policy if exists correcciones_borrar on public.correcciones;
create policy correcciones_borrar on public.correcciones for delete to authenticated using (es_admin());

-- Actualizaciones: se ven si se ve la tarea; las agrega el cliente dueño (o el
-- equipo, a nombre de lo que el cliente pidió por otro lado) mientras la tarea
-- no esté aprobada. Nadie las cambia; solo el admin borra.
drop policy if exists notas_ver on public.notas;
create policy notas_ver on public.notas for select to authenticated
  using (exists (select 1 from tareas t where t.id = tarea_id));
drop policy if exists notas_agregar on public.notas;
create policy notas_agregar on public.notas for insert to authenticated
  with check (
    exists (
      select 1 from tareas t
      where t.id = tarea_id and t.estatus <> 'aprobada'
        and ((t.cliente_id = auth.uid() and yo_rol() = 'cliente') or es_equipo())
    )
  );
drop policy if exists notas_borrar on public.notas;
create policy notas_borrar on public.notas for delete to authenticated using (es_admin());

-- Carpetas: el cliente ve las de sus empresas; el equipo las arma; solo el
-- admin borra.
drop policy if exists carpetas_ver on public.carpetas;
create policy carpetas_ver on public.carpetas for select to authenticated using (veo('biblioteca', empresa_id));
drop policy if exists carpetas_crear on public.carpetas;
create policy carpetas_crear on public.carpetas for insert to authenticated with check (es_equipo() and veo('biblioteca', empresa_id));
drop policy if exists carpetas_cambiar on public.carpetas;
create policy carpetas_cambiar on public.carpetas for update to authenticated using (es_equipo() and veo('biblioteca', empresa_id)) with check (es_equipo() and veo('biblioteca', empresa_id));
drop policy if exists carpetas_borrar on public.carpetas;
create policy carpetas_borrar on public.carpetas for delete to authenticated using (es_admin());

-- Archivos: los de una tarea se ven si se ve la tarea; los de la biblioteca y
-- los catálogos según los permisos de cada quien.
drop policy if exists archivos_ver on public.archivos;
create policy archivos_ver on public.archivos for select to authenticated using (
  case tipo
    when 'biblioteca' then veo('biblioteca', empresa_id)
    when 'catalogo' then veo('catalogos', empresa_id)
    else exists (select 1 from tareas t where t.id = tarea_id)
  end
);
drop policy if exists archivos_subir on public.archivos;
create policy archivos_subir on public.archivos for insert to authenticated with check (
  case tipo
    when 'referencia' then
      exists (select 1 from tareas t where t.id = tarea_id and (t.cliente_id = auth.uid() or es_equipo()))
      and (es_equipo() or ruta like 'ref/' || auth.uid()::text || '/%')
    when 'biblioteca' then es_equipo() and veo('biblioteca', empresa_id)
    when 'catalogo' then es_equipo() and veo('catalogos', empresa_id)
    when 'contenido' then es_equipo() and veo('parrilla', empresa_id)
    else es_equipo() and exists (select 1 from tareas t where t.id = tarea_id)
  end
);
drop policy if exists archivos_cambiar on public.archivos;
create policy archivos_cambiar on public.archivos for update to authenticated using (es_equipo()) with check (es_equipo());
drop policy if exists archivos_borrar on public.archivos;
create policy archivos_borrar on public.archivos for delete to authenticated using (es_admin());

-- Bitácora: solo el admin la lee; los cambios los anota la base de datos sola,
-- y cada quien solo puede anotar que vio, bajó o se envió un archivo suyo.
drop policy if exists bitacora_ver on public.bitacora;
create policy bitacora_ver on public.bitacora for select to authenticated using (es_admin());
drop policy if exists bitacora_lecturas on public.bitacora;
create policy bitacora_lecturas on public.bitacora for insert to authenticated with check (
  quien = auth.uid()
  and accion in ('descargó', 'envió por correo', 'vio')
  and tabla = 'archivos'
  and exists (select 1 from archivos a where a.id::text = fila)
);

-- ---------------------------------------------------------------------------
-- Ultron: el buzón con la dirección
-- ---------------------------------------------------------------------------
--
-- La página deja aquí la pregunta; Ultron (que corre en el cerebro, con la
-- llave de servicio) la toma, contesta y deja su respuesta y su voz. Cada
-- quien ve solo su conversación; nadie la cambia a mano.

create or replace function public.hablo_con_ultron() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and (ultron or rol = 'admin'))
$$;

create table if not exists public.ultron_mensajes (
  id bigserial primary key,
  persona uuid not null references public.perfiles (id) on delete cascade,
  canal text not null check (canal in ('crm', 'consola')),
  pregunta text not null check (char_length(pregunta) between 1 and 2000),
  respuesta text,
  acciones jsonb not null default '[]'::jsonb,
  voz text,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'pensando', 'listo', 'error')),
  creado timestamptz not null default now(),
  respondido timestamptz
);

create index if not exists ultron_mensajes_pendientes on public.ultron_mensajes (estado, creado);
create index if not exists ultron_mensajes_persona on public.ultron_mensajes (persona, creado desc);

create or replace function public.antes_ultron() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' and not es_sistema() then
    new.persona := auth.uid();
    new.estado := 'pendiente';
    new.respuesta := null;
    new.acciones := '[]'::jsonb;
    new.voz := null;
    new.creado := now();
    new.respondido := null;
    if (select count(*) from ultron_mensajes where persona = auth.uid() and creado > now() - interval '1 minute') >= 15 then
      raise exception 'Demasiados mensajes seguidos; espera un minuto';
    end if;
    return new;
  end if;
  if tg_op = 'UPDATE' and not es_sistema() then
    raise exception 'Solo Ultron contesta';
  end if;
  return new;
end $$;

drop trigger if exists crm_antes_ultron on public.ultron_mensajes;
create trigger crm_antes_ultron before insert or update on public.ultron_mensajes
  for each row execute function public.antes_ultron();

-- Lo que Ultron recuerda: instrucciones vigentes para él y sus IAs. Las de
-- mayor rango (oculta) no las ve la dirección.
create table if not exists public.ultron_memoria (
  id bigserial primary key,
  texto text not null check (char_length(texto) between 1 and 2000),
  para text not null default 'ultron',
  oculta boolean not null default false,
  activa boolean not null default true,
  autor uuid references public.perfiles (id) on delete set null,
  creada timestamptz not null default now()
);

-- El tablero de la consola (IAs, empresas, departamentos, hoy en corto),
-- que Ultron mantiene al día.
create table if not exists public.ultron_tablero (
  id text primary key,
  datos jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);

alter table public.ultron_mensajes enable row level security;
alter table public.ultron_memoria enable row level security;
alter table public.ultron_tablero enable row level security;

drop policy if exists ultron_ver on public.ultron_mensajes;
create policy ultron_ver on public.ultron_mensajes for select to authenticated using (persona = auth.uid() or es_admin());
drop policy if exists ultron_preguntar on public.ultron_mensajes;
create policy ultron_preguntar on public.ultron_mensajes for insert to authenticated with check (hablo_con_ultron());
drop policy if exists ultron_borrar on public.ultron_mensajes;
create policy ultron_borrar on public.ultron_mensajes for delete to authenticated using (es_admin());

drop policy if exists memoria_ver on public.ultron_memoria;
create policy memoria_ver on public.ultron_memoria for select to authenticated using ((hablo_con_ultron() and not oculta) or es_admin());
drop policy if exists memoria_admin on public.ultron_memoria;
create policy memoria_admin on public.ultron_memoria for update to authenticated using (es_admin()) with check (es_admin());

drop policy if exists tablero_ver on public.ultron_tablero;
create policy tablero_ver on public.ultron_tablero for select to authenticated using (hablo_con_ultron());

-- Sin sesión no se ve nada.
revoke all on all tables in schema public from anon;

-- ---------------------------------------------------------------------------
-- Dónde viven los archivos (Supabase Storage)
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('archivos', 'archivos', false, 52428800)
on conflict (id) do nothing;

-- Un archivo se puede bajar si su ficha se puede ver (mismas reglas de arriba).
drop policy if exists crm_bajar on storage.objects;
create policy crm_bajar on storage.objects for select to authenticated using (
  bucket_id = 'archivos' and exists (select 1 from public.archivos a where a.ruta = objects.name)
);
-- El equipo sube a cualquier lado; el cliente solo sus referencias.
drop policy if exists crm_subir on storage.objects;
create policy crm_subir on storage.objects for insert to authenticated with check (
  bucket_id = 'archivos'
  and (
    public.es_equipo()
    or ((storage.foldername(name))[1] = 'ref' and (storage.foldername(name))[2] = auth.uid()::text)
  )
);
drop policy if exists crm_borrar on storage.objects;
create policy crm_borrar on storage.objects for delete to authenticated using (bucket_id = 'archivos' and public.es_admin());

-- La voz de Ultron: cada quien oye solo sus respuestas (carpeta = su id).
insert into storage.buckets (id, name, public, file_size_limit)
values ('ultron', 'ultron', false, 10485760)
on conflict (id) do nothing;
drop policy if exists ultron_oir on storage.objects;
create policy ultron_oir on storage.objects for select to authenticated using (
  bucket_id = 'ultron' and (storage.foldername(name))[1] = auth.uid()::text
);

-- ---------------------------------------------------------------------------
-- Parrilla de contenidos para las vendedoras
-- ---------------------------------------------------------------------------
-- Lo que las vendedoras publican o mandan cada día, por empresa. Todos los que
-- entran la ven (de sus empresas); solo el admin y el equipo la llenan y la
-- cambian; solo el admin borra. Después la IA se los manda por Telegram
-- (enviado = cuándo se mandó).

create table if not exists public.contenidos (
  id uuid primary key default gen_random_uuid(),
  empresa_id text not null references public.empresas (id),
  fecha date not null,
  hora time,
  canal text not null default 'whatsapp' check (canal in ('whatsapp', 'estado', 'instagram', 'facebook', 'tiktok', 'otro')),
  titulo text not null check (char_length(titulo) between 1 and 200),
  texto text not null default '' check (char_length(texto) <= 4000),
  enlace text not null default '' check (enlace = '' or enlace ~ '^https://'),
  estado text not null default 'borrador' check (estado in ('borrador', 'listo', 'enviado')),
  enviado timestamptz,
  creado_por uuid references public.perfiles (id) on delete set null,
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now()
);
create index if not exists contenidos_fecha on public.contenidos (fecha, empresa_id);

create or replace function public.antes_contenido() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.creada := now();
    new.creado_por := auth.uid();
  else
    new.creada := old.creada;
    new.creado_por := old.creado_por;
  end if;
  new.actualizada := now();
  return new;
end $$;

drop trigger if exists crm_antes_contenido on public.contenidos;
create trigger crm_antes_contenido before insert or update on public.contenidos
  for each row execute function public.antes_contenido();

drop trigger if exists crm_bitacora on public.contenidos;
create trigger crm_bitacora after insert or update or delete on public.contenidos
  for each row execute function public.anotar_cambio();

alter table public.contenidos enable row level security;

-- Los ve todo el que entra, de las empresas que le tocan.
drop policy if exists contenidos_ver on public.contenidos;
create policy contenidos_ver on public.contenidos for select to authenticated using (veo('parrilla', empresa_id));
-- Solo el admin y el equipo (de esas empresas) los ponen y los cambian.
drop policy if exists contenidos_crear on public.contenidos;
create policy contenidos_crear on public.contenidos for insert to authenticated with check (es_equipo() and veo('parrilla', empresa_id));
drop policy if exists contenidos_cambiar on public.contenidos;
create policy contenidos_cambiar on public.contenidos for update to authenticated using (es_equipo() and veo('parrilla', empresa_id)) with check (es_equipo() and veo('parrilla', empresa_id));
-- Borrar, solo el admin.
drop policy if exists contenidos_borrar on public.contenidos;
create policy contenidos_borrar on public.contenidos for delete to authenticated using (es_admin());

-- El material de cada contenido (imágenes y videos): va en "archivos", pegado
-- al contenido. Lo ve quien ve el contenido, lo sube el equipo y lo borra el
-- admin (las reglas de archivos ya lo dicen así).
alter table public.archivos add column if not exists contenido_id uuid references public.contenidos (id) on delete cascade;
create index if not exists archivos_contenido on public.archivos (contenido_id);
alter table public.archivos drop constraint if exists archivos_tipo_check;
alter table public.archivos add constraint archivos_tipo_check check (tipo in ('referencia', 'entrega', 'biblioteca', 'catalogo', 'contenido'));

drop policy if exists archivos_ver on public.archivos;
create policy archivos_ver on public.archivos for select to authenticated using (
  case tipo
    when 'biblioteca' then veo('biblioteca', empresa_id)
    when 'catalogo' then veo('catalogos', empresa_id)
    when 'contenido' then exists (select 1 from contenidos c where c.id = contenido_id)
    else exists (select 1 from tareas t where t.id = tarea_id)
  end
);

-- ---------------------------------------------------------------------------
-- Lo que se espera cada mes en la Parrilla (el plan)
-- ---------------------------------------------------------------------------
-- Por marca: "abuelito" (Cheese, Meat y Corn juntas) y "mi-semago". Cada cosa
-- del plan tiene su color; en el calendario, cada contenido lleva el punto de
-- la cosa del plan que cumple (contenidos.plan_clave).
-- · Fijos: los pone, cambia y quita solo el administrador principal. Cambiar
--   uno cuenta desde el mes en curso; los meses pasados se quedan como
--   estaban (cada cambio es una versión nueva con la misma "clave").
-- · Extras: los pide quien tenga el permiso "pide extras", para este mes o el
--   siguiente; queda quién lo pidió. Solo el administrador principal los cambia
--   o los borra.

alter table public.empresas add column if not exists marca text;
update public.empresas set marca = case when id like 'abuelito-%' then 'abuelito' else id end where marca is null;

create or replace function public.mes_actual() returns date
language sql stable as $$
  select date_trunc('month', now() at time zone 'America/New_York')::date
$$;

create table if not exists public.plan (
  id uuid primary key default gen_random_uuid(),
  clave uuid not null default gen_random_uuid(),
  marca text not null check (marca in ('abuelito', 'mi-semago')),
  fijo boolean not null default false,
  nombre text not null check (char_length(nombre) between 1 and 80),
  detalle text not null default '' check (char_length(detalle) <= 500),
  cantidad int not null default 1 check (cantidad between 1 and 100),
  color text not null default '#868e96' check (color ~ '^#[0-9a-f]{6}$'),
  orden int not null default 0,
  desde date not null,
  hasta date,
  pedido_por uuid references public.perfiles (id) on delete set null,
  creado timestamptz not null default now(),
  check (hasta is null or hasta >= desde)
);
create index if not exists plan_marca on public.plan (marca, desde);
-- El nombre de quien lo pidió, para que todos lo vean (los clientes no leen perfiles ajenos).
alter table public.plan add column if not exists pedido_nombre text not null default '';

-- Los colores: los fijos con los primeros; los extras con los que siguen.
create or replace function public.plan_color(p_marca text, p_desde date, p_fijo boolean) returns text
language sql stable security definer set search_path = public as $$
  select coalesce(
    (select c from unnest(case when p_fijo
        then array['#2f9e44', '#f08c00', '#1c7ed6', '#7048e8', '#e03131', '#e8b100', '#0c8599', '#d6336c']
        else array['#d6336c', '#0c8599', '#8d5a3b', '#5c940d', '#364fc7', '#ae3ec9', '#c2255c', '#087f5b'] end) with ordinality as x(c, n)
     where not exists (
       select 1 from plan p where p.marca = p_marca and p.color = x.c
         and (case when p_fijo then p.fijo and p.hasta is null else not p.fijo and p.desde = p_desde end)
     )
     order by n limit 1),
    '#868e96')
$$;

create or replace function public.antes_plan() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.creado := now();
    new.desde := date_trunc('month', new.desde)::date;
    if not new.fijo then
      new.clave := new.id;
      new.hasta := (new.desde + interval '1 month')::date;
      if not es_consola() then
        new.pedido_por := auth.uid();
        new.pedido_nombre := coalesce((select nombre from perfiles where id = auth.uid()), '');
      end if;
      if not es_consola() and not es_dueno() and new.desde not in (mes_actual(), (mes_actual() + interval '1 month')::date) then
        raise exception 'Los extras se piden para este mes o el siguiente';
      end if;
      if new.color = '#868e96' then new.color := plan_color(new.marca, new.desde, false); end if;
    end if;
  else
    if not es_consola() then
      new.id := old.id; new.clave := old.clave; new.marca := old.marca; new.fijo := old.fijo;
      new.pedido_por := old.pedido_por; new.pedido_nombre := old.pedido_nombre; new.creado := old.creado;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists crm_antes_plan on public.plan;
create trigger crm_antes_plan before insert or update on public.plan
  for each row execute function public.antes_plan();

drop trigger if exists crm_bitacora on public.plan;
create trigger crm_bitacora after insert or update or delete on public.plan
  for each row execute function public.anotar_cambio();

alter table public.plan enable row level security;

create or replace function public.veo_marca(p_marca text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from empresas e where e.marca = p_marca and e.activa and veo('parrilla', e.id))
$$;

create or replace function public.pido_extras() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and not eliminado and pide_extras)
$$;

drop policy if exists plan_ver on public.plan;
create policy plan_ver on public.plan for select to authenticated using (veo_marca(marca));
drop policy if exists plan_dueno on public.plan;
create policy plan_dueno on public.plan for all to authenticated using (es_dueno()) with check (es_dueno());
drop policy if exists plan_pedir on public.plan;
create policy plan_pedir on public.plan for insert to authenticated with check (not fijo and pido_extras() and veo_marca(marca));

-- El administrador principal pone o cambia un fijo (cuenta desde este mes).
create or replace function public.plan_fijo_guardar(p_clave uuid, p_marca text, p_nombre text, p_cantidad int, p_detalle text default '')
returns uuid language plpgsql as $$
declare
  mes date := mes_actual();
  v public.plan;
begin
  if not es_dueno() then raise exception 'Solo el administrador principal cambia lo fijo'; end if;
  if p_clave is null then
    insert into plan (marca, fijo, nombre, detalle, cantidad, color, orden, desde)
    values (p_marca, true, p_nombre, coalesce(p_detalle, ''), p_cantidad, plan_color(p_marca, mes, true),
            coalesce((select max(orden) + 1 from plan where marca = p_marca and fijo), 1), mes)
    returning * into v;
    return v.clave;
  end if;
  select * into v from plan where clave = p_clave and fijo and (hasta is null or hasta > mes) order by desde desc limit 1;
  if v.id is null then raise exception 'Eso ya no está en el plan'; end if;
  if v.desde >= mes then
    update plan set nombre = p_nombre, detalle = coalesce(p_detalle, ''), cantidad = p_cantidad where id = v.id;
  else
    update plan set hasta = mes where id = v.id;
    insert into plan (clave, marca, fijo, nombre, detalle, cantidad, color, orden, desde, hasta)
    values (v.clave, v.marca, true, p_nombre, coalesce(p_detalle, ''), p_cantidad, v.color, v.orden, mes, v.hasta);
  end if;
  return v.clave;
end $$;

-- Quitar un fijo: deja de salir desde el mes siguiente (este mes se queda,
-- porque ya puede tener contenidos programados).
create or replace function public.plan_fijo_quitar(p_clave uuid) returns void
language plpgsql as $$
declare
  sig date := (mes_actual() + interval '1 month')::date;
begin
  if not es_dueno() then raise exception 'Solo el administrador principal cambia lo fijo'; end if;
  delete from plan where clave = p_clave and fijo and desde >= sig;
  update plan set hasta = sig where clave = p_clave and fijo and (hasta is null or hasta > sig);
end $$;

-- Lo fijo de cada marca, una sola vez (correr el esquema otra vez no lo repite).
insert into public.plan (marca, fijo, nombre, cantidad, color, orden, desde)
select m.marca, true, f.nombre, f.cantidad, f.color, f.orden, public.mes_actual()
from (values ('abuelito'), ('mi-semago')) as m(marca),
     (values ('Stupid content', 1, '#2f9e44', 1), ('Chef Saúl', 2, '#f08c00', 2), ('Imágenes IA', 8, '#1c7ed6', 3),
             ('Imágenes reales', 8, '#7048e8', 4), ('Video IA', 1, '#e03131', 5), ('ADS', 3, '#e8b100', 6)) as f(nombre, cantidad, color, orden)
where not exists (select 1 from public.plan p where p.marca = m.marca and p.fijo);

-- Cada contenido puede decir qué cosa del plan cumple (su punto de color).
alter table public.contenidos add column if not exists plan_clave uuid;

create or replace function public.cuidar_plan_contenido() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.plan_clave is null then return new; end if;
  if not exists (
    select 1 from plan p join empresas e on e.marca = p.marca
    where p.clave = new.plan_clave and e.id = new.empresa_id
      and p.desde <= date_trunc('month', new.fecha)::date
      and (p.hasta is null or p.hasta > date_trunc('month', new.fecha)::date)
  ) then
    raise exception 'Eso no está en lo que se espera de esa marca en ese mes';
  end if;
  return new;
end $$;

drop trigger if exists crm_plan_contenido on public.contenidos;
create trigger crm_plan_contenido before insert or update on public.contenidos
  for each row execute function public.cuidar_plan_contenido();

-- ============================================================================
-- Fiesta de empleados (4 de diciembre de 2026): quién confirmó asistencia.
-- Los empleados confirman desde la invitación pública (/fiesta). Esa página no
-- toca la base directo: manda los datos a la función de Netlify "fiesta", que
-- revisa todo y guarda con la llave de servicio. Aquí, dentro del Centro de
-- trabajo, cualquier usuario activo ve la lista; solo el admin borra.
-- ============================================================================
create table if not exists public.fiesta_asistentes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  telefono text not null unique check (telefono ~ '^[0-9]{10,15}$'),
  empresa text not null check (empresa in ('MI SEMAGO', 'ABUELITO CORN', 'ABUELITO MEAT', 'ABUELITO CHEESE')),
  creada timestamptz not null default now(),
  actualizada timestamptz not null default now()
);
create index if not exists fiesta_asistentes_creada on public.fiesta_asistentes (creada desc);

alter table public.fiesta_asistentes enable row level security;
drop policy if exists fiesta_ver on public.fiesta_asistentes;
create policy fiesta_ver on public.fiesta_asistentes for select to authenticated using (yo_rol() is not null);
drop policy if exists fiesta_borrar on public.fiesta_asistentes;
create policy fiesta_borrar on public.fiesta_asistentes for delete to authenticated using (es_admin());
-- Sin políticas de insert/update: nadie escribe directo, solo la función con la llave de servicio.

drop trigger if exists crm_bitacora on public.fiesta_asistentes;
create trigger crm_bitacora after insert or update or delete on public.fiesta_asistentes
  for each row execute function public.anotar_cambio();

-- ---------------------------------------------------------------------------
-- Leads de Mi Semago
-- ---------------------------------------------------------------------------
-- Llegan de WhatsApp (ManyChat): nombre, negocio, ciudad, su número y el
-- permiso por escrito para que le llamen. Ana Sofi les llama desde la
-- computadora del sistema (con la llave de servicio, que no pasa por estas
-- reglas), los califica, les da precios, pide su correo y, si quieren, agenda
-- el Google Meet con Eduardo.
-- Los ve quien tenga "Ve Leads" (y el admin). Todos ellos agregan notas; solo
-- el administrador principal cambia la etapa o borra.

create table if not exists public.leads (
  id uuid primary key default gen_random_uuid(),
  manychat_id text unique,
  origen text not null default 'manychat' check (origen in ('manychat', 'sheet', 'manual')),
  nombre text not null default '' check (char_length(nombre) <= 80),
  negocio text not null default '' check (char_length(negocio) <= 120),
  ciudad text not null default '' check (char_length(ciudad) <= 80),
  telefono text not null default '' check (char_length(telefono) <= 30),
  correo text not null default '' check (char_length(correo) <= 120),
  idioma text not null default 'es' check (idioma in ('es', 'en')),
  hora_pedida text not null default '' check (char_length(hora_pedida) <= 200),
  zona text not null default '' check (char_length(zona) <= 60),
  -- El permiso por escrito para que una IA le llame (en EE.UU. es ley). Una vez guardado, no se cambia.
  permiso_llamada boolean not null default false,
  permiso_fecha timestamptz,
  permiso_texto text not null default '' check (char_length(permiso_texto) <= 500),
  etapa text not null default 'nuevo' check (etapa in ('nuevo', 'programada', 'no_contesto', 'hablo', 'meet', 'cerrado', 'no_califica', 'no_llamar')),
  -- Lo que saca Ana Sofi en la llamada.
  calificacion text not null default '' check (calificacion in ('', 'caliente', 'medio', 'frio')),
  tipo_negocio text not null default '' check (char_length(tipo_negocio) <= 200),
  quesos text not null default '' check (char_length(quesos) <= 300),
  libras text not null default '' check (char_length(libras) <= 120),
  frecuencia text not null default '' check (char_length(frecuencia) <= 120),
  marca_propia text not null default '' check (char_length(marca_propia) <= 200),
  precios text not null default '' check (char_length(precios) <= 500),
  resumen text not null default '' check (char_length(resumen) <= 4000),
  transcripcion text not null default '' check (char_length(transcripcion) <= 60000),
  -- Las llamadas.
  llamada_programada timestamptz,
  intentos int not null default 0 check (intentos >= 0),
  ultima_llamada timestamptz,
  llamada_estado text not null default '' check (llamada_estado in ('', 'marcando', 'en_llamada', 'termino', 'no_salio')),
  llamada_id text not null default '' check (char_length(llamada_id) <= 120),
  -- El Google Meet con Eduardo.
  meet_inicio timestamptz,
  meet_link text not null default '' check (meet_link = '' or meet_link ~ '^https://'),
  meet_evento text not null default '' check (char_length(meet_evento) <= 200),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);
create index if not exists leads_etapa on public.leads (etapa, creado desc);

create table if not exists public.leads_notas (
  id uuid primary key default gen_random_uuid(),
  lead_id uuid not null references public.leads (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 2000),
  autor uuid references public.perfiles (id) on delete set null,
  autor_nombre text not null default '',
  creada timestamptz not null default now()
);
create index if not exists leads_notas_lead on public.leads_notas (lead_id, creada);
-- De qué anuncio o campaña llegó (lo marca ManyChat, p. ej. "Anuncio · Capacidad").
alter table public.leads add column if not exists fuente text not null default '' check (char_length(fuente) <= 120);

create or replace function public.antes_lead() returns trigger
language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    new.creado := now();
    if new.permiso_llamada and new.permiso_fecha is null then new.permiso_fecha := now(); end if;
  else
    new.id := old.id; new.creado := old.creado;
    if old.permiso_llamada and not es_consola() then
      new.permiso_llamada := old.permiso_llamada; new.permiso_fecha := old.permiso_fecha; new.permiso_texto := old.permiso_texto;
    elsif new.permiso_llamada and new.permiso_fecha is null then
      new.permiso_fecha := now();
    end if;
  end if;
  new.actualizado := now();
  return new;
end $$;

drop trigger if exists crm_antes_lead on public.leads;
create trigger crm_antes_lead before insert or update on public.leads
  for each row execute function public.antes_lead();

-- En la Bitácora: cuándo llega, cambios de etapa y de Meet, y si se borra (sin la conversación completa).
create or replace function public.anotar_lead() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'creó', 'leads', new.id::text, jsonb_build_object('nombre', new.nombre, 'negocio', new.negocio, 'origen', new.origen));
  elsif tg_op = 'DELETE' then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'borró', 'leads', old.id::text, jsonb_build_object('nombre', old.nombre, 'negocio', old.negocio, 'etapa', old.etapa));
    return old;
  elsif new.etapa is distinct from old.etapa or new.meet_inicio is distinct from old.meet_inicio then
    insert into bitacora (quien, accion, tabla, fila, detalle)
    values (auth.uid(), 'cambió', 'leads', new.id::text,
      jsonb_build_object('nombre', new.nombre, 'etapa', jsonb_build_array(old.etapa, new.etapa), 'meet', jsonb_build_array(old.meet_inicio, new.meet_inicio)));
  end if;
  return new;
end $$;

drop trigger if exists crm_bitacora on public.leads;
create trigger crm_bitacora after insert or update or delete on public.leads
  for each row execute function public.anotar_lead();

create or replace function public.antes_nota_lead() returns trigger
language plpgsql as $$
begin
  new.creada := now();
  if not es_consola() and auth.uid() is not null then
    new.autor := auth.uid();
    new.autor_nombre := coalesce((select nombre from perfiles where id = auth.uid()), '');
  end if;
  return new;
end $$;

drop trigger if exists crm_antes_nota_lead on public.leads_notas;
create trigger crm_antes_nota_lead before insert on public.leads_notas
  for each row execute function public.antes_nota_lead();

drop trigger if exists crm_bitacora on public.leads_notas;
create trigger crm_bitacora after insert or update or delete on public.leads_notas
  for each row execute function public.anotar_cambio();

create or replace function public.veo_leads() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and not eliminado and (rol = 'admin' or ve_leads))
$$;

alter table public.leads enable row level security;
alter table public.leads_notas enable row level security;

drop policy if exists leads_ver on public.leads;
create policy leads_ver on public.leads for select to authenticated using (veo_leads());
drop policy if exists leads_dueno on public.leads;
create policy leads_dueno on public.leads for all to authenticated using (es_dueno()) with check (es_dueno());

drop policy if exists leads_notas_ver on public.leads_notas;
create policy leads_notas_ver on public.leads_notas for select to authenticated using (veo_leads());
drop policy if exists leads_notas_agregar on public.leads_notas;
create policy leads_notas_agregar on public.leads_notas for insert to authenticated with check (veo_leads());
drop policy if exists leads_notas_borrar on public.leads_notas;
create policy leads_notas_borrar on public.leads_notas for delete to authenticated using (es_dueno());

-- ---------------------------------------------------------------------------
-- Website leads: las solicitudes del formulario «Cotizar / Get a quote» de
-- misemago.com (aparte de los Leads de WhatsApp que llama Ana Sofi).
-- ---------------------------------------------------------------------------
-- El sitio no toca la base directo: manda los datos a la función de Netlify
-- "leads", que revisa todo y guarda con la llave de servicio. Los ve quien ve
-- Leads (el admin y quien tenga "Ve Leads"); ellos cambian el estatus y las
-- notas. Lo que escribió la persona en el sitio no se cambia. Solo el admin borra.

create table if not exists public.website_leads (
  id uuid primary key default gen_random_uuid(),
  folio serial unique,
  creada timestamptz not null default now(),
  nombre text not null check (length(btrim(nombre)) between 2 and 80),
  empresa text not null default '' check (char_length(empresa) <= 120),
  correo text not null check (char_length(correo) <= 160),
  telefono text not null default '' check (char_length(telefono) <= 40),
  tipo text,
  intereses text[] not null default '{}',
  mensaje text not null default '' check (char_length(mensaje) <= 4000),
  propuesta text not null default '' check (char_length(propuesta) <= 2000),
  idioma text not null default 'es' check (idioma in ('es', 'en')),
  origen text not null default '',
  estatus text not null default 'nuevo' check (estatus in ('nuevo', 'contactado', 'cotizado', 'ganado', 'perdido')),
  notas text not null default '' check (char_length(notas) <= 5000),
  actualizada timestamptz not null default now()
);
create index if not exists website_leads_creada on public.website_leads (creada desc);

create or replace function public.cuidar_website_lead() returns trigger
language plpgsql as $$
begin
  if not es_sistema()
    and row(new.folio, new.creada, new.nombre, new.empresa, new.correo, new.telefono, new.tipo, new.intereses, new.mensaje, new.propuesta, new.idioma, new.origen)
      is distinct from row(old.folio, old.creada, old.nombre, old.empresa, old.correo, old.telefono, old.tipo, old.intereses, old.mensaje, old.propuesta, old.idioma, old.origen) then
    raise exception 'Lo que escribió la persona en el sitio no se puede cambiar';
  end if;
  new.actualizada := now();
  return new;
end $$;

drop trigger if exists crm_cuidar_website_lead on public.website_leads;
create trigger crm_cuidar_website_lead before update on public.website_leads
  for each row execute function public.cuidar_website_lead();

alter table public.website_leads enable row level security;
drop policy if exists website_leads_ver on public.website_leads;
create policy website_leads_ver on public.website_leads for select to authenticated using (veo_leads());
drop policy if exists website_leads_cambiar on public.website_leads;
create policy website_leads_cambiar on public.website_leads for update to authenticated using (veo_leads()) with check (veo_leads());
drop policy if exists website_leads_borrar on public.website_leads;
create policy website_leads_borrar on public.website_leads for delete to authenticated using (es_admin());
-- Sin política de insert: nadie escribe directo, solo la función con la llave de servicio.
revoke all on public.website_leads from anon;

drop trigger if exists crm_bitacora on public.website_leads;
create trigger crm_bitacora after insert or update or delete on public.website_leads
  for each row execute function public.anotar_cambio();

-- Los website leads que piden que les llamen también entran a Leads (origen
-- 'web') para que Ana Sofi les llame; website_leads guarda a cuál.
alter table public.leads drop constraint if exists leads_origen_check;
alter table public.leads add constraint leads_origen_check check (origen in ('manychat', 'sheet', 'manual', 'web'));
alter table public.website_leads add column if not exists lead_id uuid references public.leads (id) on delete set null;
notify pgrst, 'reload schema';

-- Tareas que el equipo marcó "Entregada" a mano antes del arreglo (sin fecha de
-- entrega): se les pone la fecha para que el cliente las pueda aprobar.
do $$
begin
  perform set_config('crm.sistema', '1', true);
  update public.tareas set entregada = coalesce(actualizada, now()) where estatus = 'entregada' and entregada is null;
  perform set_config('crm.sistema', '', true);
end $$;

-- Quién tomó cada tarea (el que la recibió para trabajarla). Se pone solo.
alter table public.tareas add column if not exists tomada_por uuid references public.perfiles (id);
alter table public.tareas add column if not exists tomada timestamptz;

-- Los nombres y el papel de cada persona del Centro de trabajo (solo eso, nada
-- más de su perfil), para que la página y Ultron digan "la pidió Senen (cliente)"
-- o "la entregó Diseñador 1 (equipo)". Cualquiera con sesión los puede leer.
create or replace function public.personas() returns table (id uuid, nombre text, rol text, activo boolean, creador boolean)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.nombre, ''), split_part(coalesce(p.correo, ''), '@', 1), 'Sin nombre'), p.rol, p.activo, coalesce(p.dueno, false)
  from perfiles p
  where auth.uid() is not null and not coalesce(p.eliminado, false)
$$;
revoke all on function public.personas() from public, anon;
grant execute on function public.personas() to authenticated;

-- ============================================================================
-- Anuncios de Mi Semago (18 nov 2026): la foto semanal de cada anuncio y lo
-- aprendido. Las escriben las funciones de Netlify anuncios-semana y
-- anuncios-reporte (llave de servicio). SOLO las lee el creador del sistema
-- (es_dueno): ni los administradores ni el cliente. Se ven en "Anuncios".
-- Se puede correr varias veces sin romper nada.
-- ============================================================================
create table if not exists public.anuncios_semanas (
  semana date not null,                -- primer día de la semana (lunes)
  hasta date not null,
  camp text not null check (camp ~ '^[A-Z]{2,12}$'),          -- mercado: "OESTE"
  anuncio text not null check (char_length(anuncio) <= 20),   -- "R1-A", "R2-B"
  nombre text not null default '' check (char_length(nombre) <= 200),
  campana text not null default '' check (char_length(campana) <= 200),
  estado text not null default '' check (char_length(estado) <= 40),
  moneda text not null default 'USD' check (char_length(moneda) <= 5),
  gasto numeric(12, 2) not null default 0,
  impresiones int not null default 0,
  alcance int not null default 0,
  vistas3s int not null default 0,
  thruplays int not null default 0,
  clics int not null default 0,
  conversaciones int not null default 0,
  frecuencia numeric(8, 2) not null default 0,
  leads int not null default 0,        -- entraron al Centro de trabajo
  reales int not null default 0,       -- dieron permiso de llamada
  hablo int not null default 0,        -- Ana Sofi habló con ellos
  buenos int not null default 0,       -- calificados caliente o medio
  agendo int not null default 0,       -- Meet agendado
  cliente int not null default 0,      -- cerrados
  creado timestamptz not null default now(),
  primary key (semana, camp, anuncio)
);
alter table public.anuncios_semanas enable row level security;
drop policy if exists an_sem_ver on public.anuncios_semanas;
create policy an_sem_ver on public.anuncios_semanas for select to authenticated using (es_dueno());

create table if not exists public.anuncios_aprendizajes (
  id uuid primary key default gen_random_uuid(),
  fecha date not null default current_date,
  tipo text not null default 'semana' check (tipo in ('regla', 'ronda', 'semana', 'hipotesis', 'competencia')),
  estado text not null default 'confirmado' check (estado in ('confirmado', 'pendiente', 'descartado', 'recomendacion')),
  titulo text not null check (char_length(titulo) between 1 and 200),
  texto text not null default '' check (char_length(texto) <= 6000),
  fuente text not null default '' check (char_length(fuente) <= 200),
  creado timestamptz not null default now(),
  unique (titulo)
);
alter table public.anuncios_aprendizajes enable row level security;
drop policy if exists an_apr_ver on public.anuncios_aprendizajes;
create policy an_apr_ver on public.anuncios_aprendizajes for select to authenticated using (es_dueno());

-- Lo que ya se sabe al arrancar (no se repite si ya está).
insert into public.anuncios_aprendizajes (fecha, tipo, estado, titulo, texto, fuente) values
  ('2026-11-06', 'regla', 'confirmado', 'Público con límites fijos, sin Advantage+',
   'Campaña manual, presupuesto en el conjunto con tope total, edad fija (30–65) sin "Use as a suggestion", sin intereses, zonas por código postal, ubicaciones manuales (Facebook e Instagram: Feed, Stories y Reels) y todas las mejoras de Advantage+ creative apagadas. Con público abierto y mejoras prendidas llegaron solo respuestas automáticas de otros negocios.',
   'Lección de los anuncios de NXUS (6 nov 2026): $210 USD y 0 personas reales'),
  ('2026-11-06', 'regla', 'confirmado', 'ManyChat con frase exacta, nunca "contiene"',
   'Cada anuncio lleva su mensaje prellenado distinto y ManyChat arranca solo con "Message is" (frase exacta, con variantes sin punto y sin acentos). Con "contains" el bot les contestaba a robots de otros negocios.',
   'Lección de los anuncios de NXUS (6 nov 2026)'),
  ('2026-11-09', 'regla', 'confirmado', 'Se juzga por leads buenos y Meets, no por costo por mensaje',
   'Un anuncio se mide por cuántos leads calificó Ana Sofi como caliente o medio y cuántos agendaron Meet. 7 días sin tocar nada aunque diga "Learning limited".',
   'docs/estado-ana-sofi.md'),
  ('2026-11-09', 'ronda', 'pendiente', 'Ronda 1 · Distribuidores Oeste (9–16 nov 2026): faltan los números',
   'Campaña "Mi Semago · Distribuidores Oeste · WhatsApp · Prueba 7 días": $25 al día, tope $175, Click-to-WhatsApp, 30–65 sin intereses, códigos postales de bodegas y mayoreo del oeste + Chicago. 4 anuncios: A Capacidad 500k lb, B Tu marca, C Logística 40°F, D Carrusel planta real. Falta escribir el cierre con los números reales de Meta y del Centro de trabajo (se hace al conectar la llave de Meta).',
   'docs/ads/mi-semago-distribuidores-oeste/')
on conflict (titulo) do nothing;

-- Competencia de Mi Semago en la Biblioteca de Anuncios (informe del 18 nov 2026) y las hipótesis que salen de ahí.
insert into public.anuncios_aprendizajes (fecha, tipo, estado, titulo, texto, fuente) values
  ('2026-11-18', 'competencia', 'confirmado', 'Competencia · 18 nov 2026: ninguna quesera le anuncia a negocios',
   $t$De las marcas de queso hispano revisadas, las que anuncian (LALA USA ~70 anuncios, V&V Supremo ~33, Los Altos ~33, El Abuelito 1) le hablan SOLO al consumidor: recetas, influencers, "ya llegó a tu súper", rifas.
Sin anuncios activos: Cacique, V&V Supremo Food Service, Tropical Cheese, La Vaquita, La Chona, Nuestro Queso, Tío Francisco, Queso Campesino, FUD USA, Karoun. No apareció la página de: El Mexicano, Rizo Bros, Don Francisco, Ochoa, El Viajero, La Ricura, Specialty Cheese Company, Mi Ranchito.
No se encontró NINGÚN anuncio de marca propia o maquila de queso, ni en EE. UU. ni en México. "private label cheese", "distribuidor de quesos" y "wholesale Hispanic foods" dieron 0 resultados.
Qué significa: Mi Semago no compite contra otros anuncios de queso para distribuidores. Tampoco hay un anuncio de la categoría que copiar: las ideas se toman de otros fabricantes de comida que sí le venden a negocios.
Límites del informe: la Biblioteca no muestra gasto ni resultados; ⭐ solo dice que el anuncio lleva mucho tiempo prendido; no se reprodujeron los videos; se revisaron unos 25–30 anuncios por página.$t$,
   'Biblioteca de Anuncios de Meta, informe de la extensión (18 nov 2026)'),
  ('2026-11-18', 'competencia', 'confirmado', 'Competencia · 18 nov 2026: cómo anuncian los que le venden comida a negocios',
   $t$25 anunciantes revisados (EE. UU. y México).
BOTÓN: el más usado es WhatsApp; luego formulario o cotización (Get quote), web (Shop now / Learn more) y Messenger. Nadie usa "Call now". Ningún fabricante usa "escribe esta palabra".
FORMATO: video e imagen casi parejo (17 videos y 15 imágenes en las 6 páginas abiertas). Videos de 0:10 a 0:56. Carrusel casi no hay.
GANCHOS que llevan más de 30 días prendidos: nombran al comprador y lo que vende o busca. "Si vendes carne seca esto te interesa!!!" (El Sabor Mexicano, desde 16 jul) · "¿Buscas proveedor para tu negocio?" (El Molino, desde 30 jun) · "¿Buscas un proveedor confiable que mantenga el sabor y la calidad en cada entrega?" (Tortillerías Campos, desde 18 may) · "Maicitos con tu propia marca" (Botanas Blofis, desde 14 jun) · "Un pedido. Toda tu ruta." (Que Chulada, desde 29 ago) · "Looking for high-demand, high-margin sauces for your US distribution network or restaurant chain?" (MR WINGS, desde 30 sep) · "Ask Your Co-Packer This One Question" (NOBL, desde 15 ago).
OFERTAS que se repiten: envío (gratis, incluido o "a todo EE. UU."), mínimo bajo para empezar (desde 1 lb, desde 1 rueda), descuento por volumen, "un solo proveedor". Muestra gratis: solo El Sabor Mexicano. Marca propia explicada en pasos: Botanas Blofis ("diseñamos, fabricamos, empacamos y pegamos las etiquetas").
LO QUE NADIE DICE: certificaciones o planta registrada (FDA, USDA, SQF, Kosher), pedido mínimo en libras, envío refrigerado, capacidad de producción (solo un fabricante de empaques). Casi nadie publica precio. Solo un anuncio va en español e inglés en el mismo texto (Crescent).
PRIMER PASO: WhatsApp de un toque, o dejar datos "en 20 segundos" (formulario de Que Chulada). Los que mandan a una web piden más pasos.$t$,
   'Biblioteca de Anuncios de Meta, informe de la extensión (18 nov 2026)'),
  ('2026-11-18', 'hipotesis', 'pendiente', '¿Un video corto de la planta trae más leads buenos que la imagen?',
   $t$La ronda 1 fue solo imágenes y un carrusel. Los fabricantes que le venden a negocios usan video e imagen casi por igual, con videos de 10 a 56 segundos, y el carrusel casi no aparece.
Cómo se prueba: en la ronda 2, cada idea en video corto (10–20 s, pregunta grande desde el segundo 0) y en imagen. Se compara por leads buenos y Meets, no por chats.$t$,
   'Interpretación del asesor sobre el informe de competencia del 18 nov 2026'),
  ('2026-11-18', 'hipotesis', 'pendiente', '¿Decir "planta registrada ante la FDA" y la capacidad nos distingue?',
   $t$Ningún anuncio de alimentos para negocios menciona certificaciones, planta registrada, envío refrigerado ni capacidad. Mi Semago tiene las cuatro cosas. Que nadie lo diga no prueba que funcione: puede ser un hueco o puede ser que al comprador no le importe en el anuncio.
Cómo se prueba: una idea de la ronda 2 con la planta y la FDA como mensaje principal contra una idea de "tu marca". En la ronda 1 ya hubo "Capacidad 500k lb" y "Logística 40°F": falta ver sus números.$t$,
   'Interpretación del asesor sobre el informe de competencia del 18 nov 2026'),
  ('2026-11-18', 'hipotesis', 'pendiente', '¿Un primer paso más fácil (catálogo o muestra) sube los leads buenos?',
   $t$Los anuncios que llevan más tiempo prendidos bajan la barrera: muestra gratis, "desde 1 lb", catálogo por WhatsApp, datos "en 20 segundos". Mi Semago abre con pedido mínimo de 1,500 lb, que filtra pero también puede espantar a un distribuidor que sí sirve.
Cómo se prueba: una idea que ofrezca el catálogo y la lista de precios por WhatsApp (el mínimo se dice después, en la llamada de Ana Sofi) contra una que diga el mínimo desde el anuncio. Decidido el 18 nov 2026 (Eduardo): Mi Semago SÍ manda muestras a distribuidores. Condiciones (Eduardo, 18 nov 2026): la muestra es gratis con el envío incluido, a todo EE. UU., y solo se manda después de que Ana Sofi lo calificó bien y es candidato fuerte a cliente. En el anuncio se dice como "muestra gratis para distribuidores que califiquen", nunca como muestra para cualquiera.$t$,
   'Interpretación del asesor sobre el informe de competencia del 18 nov 2026'),
  ('2026-11-18', 'hipotesis', 'pendiente', '¿Explicar la marca propia en pasos convierte mejor que solo "tu marca"?',
   $t$El único anuncio de marca propia de comida que lleva meses prendido (Botanas Blofis, desde 14 jun) dice qué hace el fabricante: "diseñamos, fabricamos, empacamos y pegamos las etiquetas". No hay ningún anuncio de marca propia de queso.
Cómo se prueba: versión de "Tu marca" que diga los pasos (receta, etiqueta, producción, envío refrigerado a tu almacén) contra la versión actual.$t$,
   'Interpretación del asesor sobre el informe de competencia del 18 nov 2026'),
  ('2026-11-18', 'hipotesis', 'pendiente', '¿Una versión en inglés alcanza distribuidores que hoy no vemos?',
   $t$Los anuncios para distribuidores y cadenas en EE. UU. están casi todos en inglés (MR WINGS, NOBL, Crescent); los de tiendas y rutas latinas, en español. Los de Mi Semago van solo en español y ManyChat ya tiene rama en inglés.
Cómo se prueba: el mismo anuncio en inglés como anuncio aparte (con su propia fuente en ManyChat), no mezclado en el mismo texto.$t$,
   'Interpretación del asesor sobre el informe de competencia del 18 nov 2026')
on conflict (titulo) do nothing;

-- ---------------------------------------------------------------------------
-- Fiesta: empresas que se agregan a mano e invitados agregados desde el CRM
-- (19 nov 2026). Las empresas viven en su tabla; los invitados que agrega el
-- admin no necesitan teléfono y quedan marcados como "agregado en el CRM".
-- ---------------------------------------------------------------------------
create table if not exists public.fiesta_empresas (
  nombre text primary key check (length(btrim(nombre)) between 2 and 60),
  orden int not null default 100,
  creada timestamptz not null default now()
);
insert into public.fiesta_empresas (nombre, orden) values
  ('MI SEMAGO', 1), ('ABUELITO CORN', 2), ('ABUELITO MEAT', 3), ('ABUELITO CHEESE', 4)
on conflict (nombre) do nothing;
-- Por si alguien confirmó con una empresa que no está en la lista.
insert into public.fiesta_empresas (nombre)
  select distinct empresa from public.fiesta_asistentes where empresa is not null
on conflict (nombre) do nothing;

create or replace function public.antes_fiesta_empresa() returns trigger
language plpgsql as $$
begin
  new.nombre := upper(regexp_replace(btrim(new.nombre), '\s+', ' ', 'g'));
  return new;
end $$;
drop trigger if exists crm_antes_fiesta_empresa on public.fiesta_empresas;
create trigger crm_antes_fiesta_empresa before insert or update on public.fiesta_empresas
  for each row execute function public.antes_fiesta_empresa();

alter table public.fiesta_empresas enable row level security;
drop policy if exists fiesta_empresas_ver on public.fiesta_empresas;
create policy fiesta_empresas_ver on public.fiesta_empresas for select to authenticated using (yo_rol() is not null);
drop policy if exists fiesta_empresas_admin on public.fiesta_empresas;
create policy fiesta_empresas_admin on public.fiesta_empresas for all to authenticated using (es_admin()) with check (es_admin());
drop trigger if exists crm_bitacora on public.fiesta_empresas;
create trigger crm_bitacora after insert or update or delete on public.fiesta_empresas
  for each row execute function public.anotar_cambio();

-- La empresa del invitado ya no es una lista fija: tiene que existir en fiesta_empresas.
alter table public.fiesta_asistentes drop constraint if exists fiesta_asistentes_empresa_check;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'fiesta_asistentes_empresa_existe') then
    alter table public.fiesta_asistentes add constraint fiesta_asistentes_empresa_existe
      foreign key (empresa) references public.fiesta_empresas (nombre) on update cascade;
  end if;
end $$;
-- Los que agrega el admin pueden ir sin teléfono.
alter table public.fiesta_asistentes alter column telefono drop not null;
alter table public.fiesta_asistentes add column if not exists origen text not null default 'invitacion' check (origen in ('invitacion', 'crm'));
alter table public.fiesta_asistentes add column if not exists agregado_por uuid references public.perfiles (id);

create or replace function public.antes_fiesta_asistente() returns trigger
language plpgsql as $$
begin
  new.nombre := regexp_replace(btrim(new.nombre), '\s+', ' ', 'g');
  new.empresa := upper(regexp_replace(btrim(new.empresa), '\s+', ' ', 'g'));
  new.telefono := nullif(btrim(coalesce(new.telefono, '')), '');
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.origen := 'crm';
    new.agregado_por := auth.uid();
  end if;
  new.actualizada := now();
  return new;
end $$;
drop trigger if exists crm_antes_fiesta_asistente on public.fiesta_asistentes;
create trigger crm_antes_fiesta_asistente before insert or update on public.fiesta_asistentes
  for each row execute function public.antes_fiesta_asistente();

drop policy if exists fiesta_agregar on public.fiesta_asistentes;
create policy fiesta_agregar on public.fiesta_asistentes for insert to authenticated with check (es_admin());
drop policy if exists fiesta_editar on public.fiesta_asistentes;
create policy fiesta_editar on public.fiesta_asistentes for update to authenticated using (es_admin()) with check (es_admin());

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
-- ============================================================================
-- Fiesta → Mesas (4 dic 2026): el acomodo de mesas se guarda aquí para que
-- todos los que lo editan vean lo mismo. Editan: el admin y quien tenga el
-- acceso "mesas" (Usuarios → 🔓 Accesos). Lo ven todos los que ven la fiesta.
-- También agrega a la banda (Banda 1 a 18), a Gaby Torres y sienta a los
-- dueños juntos en la mesa 1 ("Dueños"). Se puede correr varias veces.
-- ============================================================================

-- Quién puede editar las mesas.
create or replace function public.edito_mesas() returns boolean
language sql stable security definer set search_path = public as $$
  select es_admin() or tengo_acceso('mesas')
$$;

-- Cuántas mesas y sillas (una sola fila).
create table if not exists public.fiesta_ajustes (
  id int primary key default 1 check (id = 1),
  mesas int not null default 17 check (mesas between 1 and 80),
  sillas int not null default 8 check (sillas between 2 and 20),
  actualizado timestamptz not null default now()
);
insert into public.fiesta_ajustes (id) values (1) on conflict (id) do nothing;

-- El nombre de cada mesa ("Dueños", "Banda"…), opcional.
create table if not exists public.fiesta_mesas (
  numero int primary key check (numero between 1 and 80),
  nombre text not null default '' check (char_length(nombre) <= 40)
);

-- A qué mesa va cada quien cuando se fija a mano (los demás los acomoda el sistema).
create table if not exists public.fiesta_asientos (
  asistente_id uuid primary key references public.fiesta_asistentes (id) on delete cascade,
  mesa int not null check (mesa between 1 and 80),
  actualizado timestamptz not null default now(),
  por uuid references public.perfiles (id) on delete set null
);
create or replace function public.antes_asiento() returns trigger
language plpgsql as $$
begin
  new.actualizado := now();
  new.por := auth.uid();
  return new;
end $$;
drop trigger if exists crm_antes_asiento on public.fiesta_asientos;
create trigger crm_antes_asiento before insert or update on public.fiesta_asientos
  for each row execute function public.antes_asiento();

alter table public.fiesta_ajustes enable row level security;
alter table public.fiesta_mesas enable row level security;
alter table public.fiesta_asientos enable row level security;
drop policy if exists ajustes_ver on public.fiesta_ajustes;
create policy ajustes_ver on public.fiesta_ajustes for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
drop policy if exists ajustes_editar on public.fiesta_ajustes;
create policy ajustes_editar on public.fiesta_ajustes for update to authenticated using (edito_mesas()) with check (edito_mesas());
drop policy if exists mesas_ver on public.fiesta_mesas;
create policy mesas_ver on public.fiesta_mesas for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
drop policy if exists mesas_editar on public.fiesta_mesas;
create policy mesas_editar on public.fiesta_mesas for all to authenticated using (edito_mesas()) with check (edito_mesas());
drop policy if exists asientos_ver on public.fiesta_asientos;
create policy asientos_ver on public.fiesta_asientos for select to authenticated using (yo_rol() in ('admin', 'equipo', 'cliente'));
drop policy if exists asientos_editar on public.fiesta_asientos;
create policy asientos_editar on public.fiesta_asientos for all to authenticated using (edito_mesas()) with check (edito_mesas());

-- La banda: 18 lugares sin nombre (Banda 1 … Banda 18).
insert into public.fiesta_empresas (nombre, orden) values ('BANDA', 6) on conflict (nombre) do nothing;
insert into public.fiesta_asistentes (nombre, empresa, origen)
select 'Banda ' || n, 'BANDA', 'crm'
from generate_series(1, 18) as n
where not exists (select 1 from public.fiesta_asistentes a where a.empresa = 'BANDA' and a.nombre = 'Banda ' || n);

-- Los dueños juntos en la mesa 1. Si alguno no está en la lista, se agrega
-- (con la empresa de Miguel Torres, o ABUELITO CHEESE si no se encuentra).
insert into public.fiesta_mesas (numero, nombre) values (1, 'Dueños')
on conflict (numero) do update set nombre = excluded.nombre;
do $$
declare
  d record;
  v_id uuid;
  v_emp text;
begin
  select empresa into v_emp from public.fiesta_asistentes
    where translate(lower(nombre), 'áéíóúüñ', 'aeiouun') like '%miguel%torres%' limit 1;
  v_emp := coalesce(v_emp, 'ABUELITO CHEESE');
  for d in select * from (values ('senen', 'Senen Torres'), ('marisol', 'Marisol Torres'), ('gonzalo', 'Gonzalo Torres'), ('miguel', 'Miguel Torres'), ('gaby', 'Gaby Torres')) as x(primero, completo) loop
    v_id := null;
    select id into v_id from public.fiesta_asistentes
      where translate(lower(nombre), 'áéíóúüñ', 'aeiouun') like '%' || d.primero || '%torres%' limit 1;
    if v_id is null then
      select id into v_id from public.fiesta_asistentes
        where translate(lower(btrim(nombre)), 'áéíóúüñ', 'aeiouun') = d.primero limit 1;
    end if;
    if v_id is null then
      insert into public.fiesta_asistentes (nombre, empresa, origen) values (d.completo, v_emp, 'crm') returning id into v_id;
      raise notice 'Agregado: %', d.completo;
    end if;
    insert into public.fiesta_asientos (asistente_id, mesa) values (v_id, 1)
    on conflict (asistente_id) do update set mesa = 1;
  end loop;
end $$;

-- Agregar invitados y borrar siguen siendo solo del admin. Se puede correr varias veces.
drop policy if exists fiesta_editar on public.fiesta_asistentes;
create policy fiesta_editar on public.fiesta_asistentes for update to authenticated
  using (es_admin() or edito_mesas()) with check (es_admin() or edito_mesas());

-- Fiesta: permisos por persona (5 dic 2026)
drop policy if exists fiesta_editar on public.fiesta_asistentes;
create policy fiesta_editar on public.fiesta_asistentes for update to authenticated
  using (es_admin() or tengo_acceso('fiesta_editar')) with check (es_admin() or tengo_acceso('fiesta_editar'));
drop policy if exists fiesta_agregar on public.fiesta_asistentes;
create policy fiesta_agregar on public.fiesta_asistentes for insert to authenticated
  with check (es_admin() or tengo_acceso('fiesta_agregar'));
drop policy if exists fiesta_empresas_agregar on public.fiesta_empresas;
create policy fiesta_empresas_agregar on public.fiesta_empresas for insert to authenticated
  with check (es_admin() or tengo_acceso('fiesta_agregar'));

-- Quien ya organizaba las mesas (Senen y Marisol) sigue pudiendo corregir la lista.
update public.perfiles set accesos = array_append(accesos, 'fiesta_editar')
where 'mesas' = any (accesos) and not ('fiesta_editar' = any (accesos));

-- Tareas: nunca dos veces (5 dic 2026)
alter table public.tareas add column if not exists clave_envio uuid;
create unique index if not exists tareas_clave_envio on public.tareas (clave_envio) where clave_envio is not null;

create or replace function public.evitar_tarea_doble() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_folio int;
begin
  select folio into v_folio from tareas
  where cliente_id = new.cliente_id and empresa_id = new.empresa_id
    and lower(btrim(titulo)) = lower(btrim(new.titulo))
    and pedida > now() - interval '3 minutes'
  order by pedida desc limit 1;
  if v_folio is not null then
    raise exception 'TAREA_REPETIDA:%', v_folio using hint = 'Esa tarea ya se registró hace un momento';
  end if;
  return new;
end $$;
drop trigger if exists crm_evitar_tarea_doble on public.tareas;
create trigger crm_evitar_tarea_doble before insert on public.tareas
  for each row execute function public.evitar_tarea_doble();

-- ============================================================================
-- Etiquetas Zebra en el Centro de trabajo (8 dic 2026).
-- · etiquetas_sets: una fila por empresa con su set completo (el mismo JSON que
--   guarda Ana Sofi en el cerebro). El cerebro (llave de servicio) sube cada
--   cambio y baja lo que se agregue aquí; nada se pierde: cada versión anterior
--   queda en etiquetas_historial.
-- · Accesos (Usuarios → 🔓 Accesos): "etiquetas" = ver; "etiquetas_editar" =
--   agregar empresas y productos. Quitar una empresa: solo el administrador.
-- · etiquetas_grupo: la clave del link de solo ver para el grupo de Ana Sofi.
-- · etiquetas_impresiones: el botón 🖨️ Imprimir (y Ultron). Lo pide quien ve
--   las etiquetas; el cerebro lo manda a la computadora de la Zebra, igual que
--   cuando se lo piden a Ana Sofi. etiquetas_estado: cuándo se vio al cerebro.
-- Se puede correr varias veces.
-- ============================================================================

create table if not exists public.etiquetas_sets (
  id text primary key check (id ~ '^[a-z0-9][a-z0-9-]{1,39}$'),
  nombre text not null check (char_length(nombre) between 1 and 80),
  tipo text not null check (tipo in ('gs1', 'traza')),
  datos jsonb not null,
  version int not null default 1,
  actualizado timestamptz not null default now(),
  quien text not null default '',
  que text not null default '',
  origen text not null default 'cerebro' check (origen in ('cerebro', 'crm')),
  borrado boolean not null default false
);

create table if not exists public.etiquetas_historial (
  id bigserial primary key,
  set_id text not null,
  version int not null,
  datos jsonb not null,
  quien text not null default '',
  que text not null default '',
  origen text not null default '',
  cuando timestamptz not null default now()
);
create index if not exists etiquetas_historial_set on public.etiquetas_historial (set_id, version desc);

create or replace function public.veo_etiquetas() returns boolean
language sql stable security definer set search_path = public as $$
  select tengo_acceso('etiquetas') or tengo_acceso('etiquetas_editar')
$$;
create or replace function public.edito_etiquetas() returns boolean
language sql stable security definer set search_path = public as $$
  select es_admin() or tengo_acceso('etiquetas_editar')
$$;

create or replace function public.antes_etiquetas_set() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_nombre text;
begin
  if new.id = 'depensa' then raise exception 'Esa empresa está retirada de las etiquetas'; end if;
  if coalesce(jsonb_typeof(new.datos), '') <> 'object' or coalesce(jsonb_typeof(new.datos -> 'productos'), '') <> 'array' then
    raise exception 'El set de etiquetas no está completo (faltan los productos)';
  end if;
  -- El JSON manda: id, nombre y tipo salen de él (y el id no cambia).
  if coalesce(new.datos ->> 'id', '') <> new.id then raise exception 'El id del set no coincide'; end if;
  new.nombre := coalesce(nullif(btrim(new.datos ->> 'nombre'), ''), new.nombre);
  new.tipo := coalesce(new.datos ->> 'tipo', new.tipo);
  if auth.uid() is not null then
    -- Desde la página: queda a nombre de quien lo hizo.
    select nombre into v_nombre from perfiles where id = auth.uid();
    new.origen := 'crm';
    new.quien := coalesce(nullif(v_nombre, ''), 'Centro de trabajo');
    if tg_op = 'UPDATE' and new.borrado is distinct from old.borrado and not es_admin() then
      raise exception 'Solo el administrador quita o regresa una empresa';
    end if;
    if tg_op = 'INSERT' and new.borrado then raise exception 'No se puede crear quitada'; end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.id <> old.id then raise exception 'El id no se cambia'; end if;
    new.version := old.version + 1;
  else
    new.version := 1;
  end if;
  new.actualizado := now();
  return new;
end $$;
drop trigger if exists crm_antes_etiquetas_set on public.etiquetas_sets;
create trigger crm_antes_etiquetas_set before insert or update on public.etiquetas_sets
  for each row execute function public.antes_etiquetas_set();

-- Cada versión anterior se guarda (nada se borra).
create or replace function public.despues_etiquetas_set() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into etiquetas_historial (set_id, version, datos, quien, que, origen, cuando)
  values (old.id, old.version, old.datos, old.quien, old.que, old.origen, old.actualizado);
  return new;
end $$;
drop trigger if exists crm_despues_etiquetas_set on public.etiquetas_sets;
create trigger crm_despues_etiquetas_set after update on public.etiquetas_sets
  for each row when (old.datos is distinct from new.datos or old.borrado is distinct from new.borrado)
  execute function public.despues_etiquetas_set();

alter table public.etiquetas_sets enable row level security;
alter table public.etiquetas_historial enable row level security;
drop policy if exists etiquetas_ver on public.etiquetas_sets;
create policy etiquetas_ver on public.etiquetas_sets for select to authenticated using (veo_etiquetas());
drop policy if exists etiquetas_agregar on public.etiquetas_sets;
create policy etiquetas_agregar on public.etiquetas_sets for insert to authenticated with check (edito_etiquetas());
drop policy if exists etiquetas_cambiar on public.etiquetas_sets;
create policy etiquetas_cambiar on public.etiquetas_sets for update to authenticated using (edito_etiquetas()) with check (edito_etiquetas());
drop policy if exists etiquetas_historial_ver on public.etiquetas_historial;
create policy etiquetas_historial_ver on public.etiquetas_historial for select to authenticated using (veo_etiquetas());

-- El link de solo ver para el grupo de Ana Sofi (lo cambia el admin para cortarlo).
create table if not exists public.etiquetas_grupo (
  id int primary key default 1 check (id = 1),
  clave text not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  actualizado timestamptz not null default now()
);
-- La dirección de la página (la deja el admin al ver el link): Ana Sofi arma el link con ella.
alter table public.etiquetas_grupo add column if not exists web text not null default '';
insert into public.etiquetas_grupo (id) values (1) on conflict (id) do nothing;
alter table public.etiquetas_grupo enable row level security;
drop policy if exists etiquetas_grupo_ver on public.etiquetas_grupo;
create policy etiquetas_grupo_ver on public.etiquetas_grupo for select to authenticated using (es_admin());
drop policy if exists etiquetas_grupo_cambiar on public.etiquetas_grupo;
create policy etiquetas_grupo_cambiar on public.etiquetas_grupo for update to authenticated using (es_admin()) with check (es_admin());

-- Imprimir desde el Centro de trabajo (el botón y Ultron). Lo atiende el cerebro.
create table if not exists public.etiquetas_impresiones (
  id bigserial primary key,
  set_id text not null references public.etiquetas_sets (id),
  code text not null check (code ~ '^[A-Za-z0-9_.-]{1,20}$'),
  cantidad int not null check (cantidad between 1 and 500),
  fecha date not null,
  logo text not null default '' check (char_length(logo) <= 20),
  persona uuid default auth.uid(),
  quien text not null default '',
  por text not null default 'boton' check (por in ('boton', 'ultron')),
  estado text not null default 'pendiente' check (estado in ('pendiente', 'enviada', 'error')),
  nota text not null default '',
  creada timestamptz not null default now(),
  atendida timestamptz
);
create index if not exists etiquetas_impresiones_pendientes on public.etiquetas_impresiones (id) where estado = 'pendiente';

create or replace function public.antes_etiquetas_impresion() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_datos jsonb; v_borrado boolean; v_nombre text; v_hoy date := (now() at time zone 'America/New_York')::date;
begin
  if auth.uid() is null then raise exception 'Solo se imprime desde el Centro de trabajo'; end if;
  select datos, borrado into v_datos, v_borrado from etiquetas_sets where id = new.set_id;
  if v_datos is null or v_borrado then raise exception 'Esa empresa ya no está en las etiquetas'; end if;
  if not exists (select 1 from jsonb_array_elements(v_datos -> 'productos') p where p ->> 'code' = new.code) then
    raise exception 'Ese producto ya no está en %', v_datos ->> 'nombre';
  end if;
  if new.fecha < v_hoy - 60 or new.fecha > v_hoy + 60 then raise exception 'La fecha de producción no se ve bien'; end if;
  if (select count(*) from etiquetas_impresiones where persona = auth.uid() and creada > now() - interval '1 minute') >= 20 then
    raise exception 'Demasiados pedidos seguidos: espera un minuto';
  end if;
  select nombre into v_nombre from perfiles where id = auth.uid();
  new.persona := auth.uid();
  new.quien := coalesce(nullif(v_nombre, ''), 'Centro de trabajo');
  new.estado := 'pendiente';
  new.nota := '';
  new.creada := now();
  new.atendida := null;
  return new;
end $$;
drop trigger if exists antes_etiquetas_impresion on public.etiquetas_impresiones;
create trigger antes_etiquetas_impresion before insert on public.etiquetas_impresiones
  for each row execute function public.antes_etiquetas_impresion();

alter table public.etiquetas_impresiones enable row level security;
drop policy if exists etiquetas_impresiones_pedir on public.etiquetas_impresiones;
create policy etiquetas_impresiones_pedir on public.etiquetas_impresiones for insert to authenticated with check (veo_etiquetas() or es_admin());
drop policy if exists etiquetas_impresiones_ver on public.etiquetas_impresiones;
create policy etiquetas_impresiones_ver on public.etiquetas_impresiones for select to authenticated using (persona = auth.uid() or es_admin());

-- Cuándo se vio al cerebro (el botón dice si la impresora está lista).
create table if not exists public.etiquetas_estado (
  id int primary key default 1 check (id = 1),
  cerebro timestamptz
);
insert into public.etiquetas_estado (id) values (1) on conflict (id) do nothing;
alter table public.etiquetas_estado enable row level security;
drop policy if exists etiquetas_estado_ver on public.etiquetas_estado;
create policy etiquetas_estado_ver on public.etiquetas_estado for select to authenticated using (veo_etiquetas() or es_admin());

-- ============================================================================
-- Etiquetas desde el Inventario Mi Semago (15 dic 2026).
--
-- El encargado de las etiquetas entra desde el Inventario (botón "Etiquetas
-- Zebra") y cae aquí, SOLO en las etiquetas. Su cuenta la crea el sistema la
-- primera vez (rol "etiquetero", función pase-etiquetas) y va ligada a su
-- persona del Inventario (inv_id). No ve tareas, leads, fiesta, personas ni
-- nada más: igual que la vendedora, pero con las etiquetas.
-- Se puede correr varias veces.
-- ============================================================================
alter table public.perfiles add column if not exists inv_id uuid;
create unique index if not exists perfiles_inv_id on public.perfiles (inv_id) where inv_id is not null;
alter table public.perfiles drop constraint if exists perfiles_rol_check;
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('admin', 'equipo', 'cliente', 'vendedora', 'etiquetero'));

-- Los accesos de la puerta. El etiquetero solo puede tener los de etiquetas.
create or replace function public.tengo_acceso(que text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol <> 'vendedora'
      and (p.rol = 'admin' or (que = any (p.accesos) and (p.rol <> 'etiquetero' or que in ('etiquetas', 'etiquetas_editar'))))
  )
$$;

-- Las secciones de siempre: ni la vendedora ni el etiquetero ven ninguna.
create or replace function public.veo(seccion text, empresa text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from perfiles p
    where p.id = auth.uid() and p.activo and p.rol not in ('vendedora', 'etiquetero')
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

-- No ven la lista de personas (solo a sí mismos) ni hablan con Ultron.
create or replace function public.personas() returns table (id uuid, nombre text, rol text, activo boolean, creador boolean)
language sql stable security definer set search_path = public as $$
  select p.id, coalesce(nullif(p.nombre, ''), split_part(coalesce(p.correo, ''), '@', 1), 'Sin nombre'), p.rol, p.activo, coalesce(p.dueno, false)
  from perfiles p
  where auth.uid() is not null and not coalesce(p.eliminado, false)
    and (coalesce(yo_rol(), '') not in ('vendedora', 'etiquetero') or p.id = auth.uid())
$$;
create or replace function public.hablo_con_ultron() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and rol not in ('vendedora', 'etiquetero') and (ultron or rol = 'admin'))
$$;

-- Los accesos, y quién es vendedora o etiquetero, no se cambian a mano.
create or replace function public.cuidar_accesos() returns trigger
language plpgsql as $$
begin
  if es_consola() or es_sistema() then return new; end if;
  if (new.accesos is distinct from old.accesos or new.ag_usuario is distinct from old.ag_usuario
      or new.inv_correo is distinct from old.inv_correo or new.ag_id is distinct from old.ag_id
      or new.inv_id is distinct from old.inv_id)
     and not es_dueno() then
    raise exception 'Los accesos solo los cambia el administrador principal';
  end if;
  if new.rol = 'vendedora' and old.rol <> 'vendedora' and not es_dueno() then
    raise exception 'Las vendedoras las crea el sistema al entrar desde Abuelito GO';
  end if;
  if new.rol = 'etiquetero' and old.rol <> 'etiquetero' and not es_dueno() then
    raise exception 'El encargado de etiquetas lo crea el sistema al entrar desde el Inventario';
  end if;
  return new;
end $$;

-- ============================================================================
-- 🔢 UPCs Generator (17 dic 2026)
-- · upc_empresas: la numeración de cada empresa (su prefijo GS1, el siguiente
--   número y el paso). La pone el administrador o quien tenga "upc_admin".
-- · upcs: el registro de TODOS los UPC, por empresa y con su nombre. Los que
--   se generan con el botón y los que ya venían en las etiquetas.
-- · Un UPC nunca se borra ni se vuelve a usar (regla de GS1): se "anula".
--   Cambiar el nombre o anular: solo el administrador o quien tenga el acceso
--   "upc_admin" (Senen). Nadie cambia el número.
-- Se puede correr varias veces.
-- ============================================================================

create or replace function public.upc_digito(d11 text) returns text
language sql immutable as $$
  select ((10 - ((
    3 * (substr(d11, 1, 1)::int + substr(d11, 3, 1)::int + substr(d11, 5, 1)::int + substr(d11, 7, 1)::int + substr(d11, 9, 1)::int + substr(d11, 11, 1)::int)
    + substr(d11, 2, 1)::int + substr(d11, 4, 1)::int + substr(d11, 6, 1)::int + substr(d11, 8, 1)::int + substr(d11, 10, 1)::int
  ) % 10)) % 10)::text
$$;

create or replace function public.administra_upc() returns boolean
language sql stable security definer set search_path = public as $$
  select es_admin() or tengo_acceso('upc_admin')
$$;

create table if not exists public.upc_empresas (
  set_id text primary key references public.etiquetas_sets (id),
  prefijo text not null check (prefijo ~ '^[0-9]{6,10}$'),
  siguiente bigint not null default 0 check (siguiente >= 0),
  paso int not null default 1 check (paso between 1 and 10),
  interno boolean not null default false,
  actualizado timestamptz not null default now(),
  quien text not null default ''
);

create table if not exists public.upcs (
  upc text primary key check (upc ~ '^[0-9]{12}$' and right(upc, 1) = upc_digito(left(upc, 11))),
  set_id text not null references public.etiquetas_sets (id),
  nombre text not null default '' check (char_length(nombre) <= 160),
  code text not null default '' check (char_length(code) <= 20),
  origen text not null default 'generado' check (origen in ('generado', 'etiqueta')),
  anulado boolean not null default false,
  quien text not null default '',
  creado timestamptz not null default now(),
  cambiado timestamptz,
  cambio_quien text not null default ''
);
create index if not exists upcs_set on public.upcs (set_id, upc);

-- Quién y cuándo; el número, la empresa y el origen no se cambian.
create or replace function public.antes_upc() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_nombre text;
begin
  if new.upc <> old.upc or new.set_id <> old.set_id or new.origen <> old.origen or new.creado <> old.creado or new.quien <> old.quien then
    raise exception 'El número de un UPC no se cambia: si está mal, se anula y se genera otro';
  end if;
  select nombre into v_nombre from perfiles where id = auth.uid();
  new.cambiado := now();
  new.cambio_quien := coalesce(nullif(v_nombre, ''), 'Administrador');
  return new;
end $$;
drop trigger if exists crm_antes_upc on public.upcs;
create trigger crm_antes_upc before update on public.upcs
  for each row execute function public.antes_upc();

create or replace function public.antes_upc_empresa() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_nombre text;
begin
  select nombre into v_nombre from perfiles where id = auth.uid();
  new.actualizado := now();
  new.quien := coalesce(nullif(v_nombre, ''), 'Administrador');
  return new;
end $$;
drop trigger if exists crm_antes_upc_empresa on public.upc_empresas;
create trigger crm_antes_upc_empresa before insert or update on public.upc_empresas
  for each row execute function public.antes_upc_empresa();

alter table public.upcs enable row level security;
alter table public.upc_empresas enable row level security;
drop policy if exists upcs_ver on public.upcs;
create policy upcs_ver on public.upcs for select to authenticated using (veo_etiquetas());
drop policy if exists upcs_cambiar on public.upcs;
create policy upcs_cambiar on public.upcs for update to authenticated using (administra_upc()) with check (administra_upc());
drop policy if exists upc_empresas_ver on public.upc_empresas;
create policy upc_empresas_ver on public.upc_empresas for select to authenticated using (veo_etiquetas());
drop policy if exists upc_empresas_poner on public.upc_empresas;
create policy upc_empresas_poner on public.upc_empresas for insert to authenticated with check (administra_upc());
drop policy if exists upc_empresas_cambiar on public.upc_empresas;
create policy upc_empresas_cambiar on public.upc_empresas for update to authenticated using (administra_upc()) with check (administra_upc());
-- Sin política de insert ni de delete en upcs: se crean con generar_upc() y nunca se borran.

-- Genera el siguiente UPC de la empresa y lo deja guardado a su nombre.
-- Si ya hay uno generado con ese mismo nombre que no está en ninguna etiqueta, regresa ese (no gasta otro).
create or replace function public.generar_upc(p_set text, p_nombre text, p_code text default '') returns public.upcs
language plpgsql security definer set search_path = public as $$
declare
  v_e upc_empresas;
  v_n text := upper(btrim(regexp_replace(coalesce(p_nombre, ''), '\s+', ' ', 'g')));
  v_quien text;
  v_cuerpo text;
  v_upc text;
  v_largo int;
  v_fila upcs;
begin
  if not edito_etiquetas() then raise exception 'No tienes permiso para generar UPC'; end if;
  if char_length(v_n) < 2 then raise exception 'Escribe primero el nombre del producto'; end if;
  select * into v_e from upc_empresas where set_id = p_set for update;
  if not found then raise exception 'Esta empresa todavía no tiene su numeración de UPC. Pídele a la oficina que la ponga en UPCs Generator.'; end if;
  select u.* into v_fila from upcs u
    where u.set_id = p_set and u.origen = 'generado' and not u.anulado and u.nombre = left(v_n, 160)
      and not exists (select 1 from etiquetas_sets s, jsonb_array_elements(s.datos -> 'productos') p where not s.borrado and p ->> 'upc' = u.upc)
    order by u.creado limit 1;
  if found then return v_fila; end if;
  select coalesce(nullif(nombre, ''), 'Centro de trabajo') into v_quien from perfiles where id = auth.uid();
  v_largo := 11 - char_length(v_e.prefijo);
  loop
    if char_length(v_e.siguiente::text) > v_largo then raise exception 'Se acabaron los números de ese prefijo. Avísale a la oficina.'; end if;
    v_cuerpo := v_e.prefijo || lpad(v_e.siguiente::text, v_largo, '0');
    v_upc := v_cuerpo || upc_digito(v_cuerpo);
    v_e.siguiente := v_e.siguiente + v_e.paso;
    exit when not exists (select 1 from upcs where upc = v_upc);
  end loop;
  insert into upcs (upc, set_id, nombre, code, origen, quien) values (v_upc, p_set, left(v_n, 160), left(upper(btrim(coalesce(p_code, ''))), 20), 'generado', coalesce(v_quien, 'Centro de trabajo'))
    returning * into v_fila;
  update upc_empresas set siguiente = v_e.siguiente where set_id = p_set;
  return v_fila;
end $$;
revoke all on function public.generar_upc(text, text, text) from public, anon;
grant execute on function public.generar_upc(text, text, text) to authenticated;

-- Los UPC escritos a mano en una etiqueta también quedan en el registro (sin pisar los que ya están).
create or replace function public.upcs_de_etiquetas() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.tipo = 'gs1' and not new.borrado then
    insert into upcs (upc, set_id, nombre, code, origen, quien)
    select p ->> 'upc', new.id, left(upper(btrim(concat_ws(' ', nullif(p ->> 'brand', ''), p ->> 'name1', nullif(p ->> 'name2', ''), nullif(p ->> 'pack', '')))), 160), left(coalesce(p ->> 'code', ''), 20), 'etiqueta', coalesce(nullif(new.quien, ''), 'Etiquetas')
    from jsonb_array_elements(new.datos -> 'productos') p
    where (p ->> 'upc') ~ '^[0-9]{12}$' and right(p ->> 'upc', 1) = upc_digito(left(p ->> 'upc', 11))
    on conflict (upc) do nothing;
  end if;
  return new;
end $$;
drop trigger if exists crm_upcs_de_etiquetas on public.etiquetas_sets;
create trigger crm_upcs_de_etiquetas after insert or update on public.etiquetas_sets
  for each row execute function public.upcs_de_etiquetas();

-- Lo que ya hay: los UPC de las etiquetas de hoy…
insert into public.upcs (upc, set_id, nombre, code, origen, quien)
select p ->> 'upc', s.id, left(upper(btrim(concat_ws(' ', nullif(p ->> 'brand', ''), p ->> 'name1', nullif(p ->> 'name2', ''), nullif(p ->> 'pack', '')))), 160), left(coalesce(p ->> 'code', ''), 20), 'etiqueta', 'Etiquetas'
from public.etiquetas_sets s, jsonb_array_elements(s.datos -> 'productos') p
where s.tipo = 'gs1' and not s.borrado and (p ->> 'upc') ~ '^[0-9]{12}$' and right(p ->> 'upc', 1) = upc_digito(left(p ->> 'upc', 11))
on conflict (upc) do nothing;

-- …y la numeración de las dos empresas que ya tienen UPC (sigue desde el último).
-- Diamond Rock va de dos en dos (…00991, 00993, 00995…); Mi Semago, de uno en uno.
insert into public.upc_empresas (set_id, prefijo, paso, siguiente)
select x.set_id, x.prefijo, x.paso,
  coalesce((select max(substr(u.upc, 7, 5)::bigint) from public.upcs u where u.upc like x.prefijo || '%'), 0) + x.paso
from (values ('diamond-rock', '815944', 2), ('mi-semago', '890237', 1)) as x(set_id, prefijo, paso)
where exists (select 1 from public.etiquetas_sets s where s.id = x.set_id)
on conflict (set_id) do nothing;

-- Senen también puede corregir o anular un UPC.
update public.perfiles set accesos = array_append(accesos, 'upc_admin')
where usuario = 'senen' and rol <> 'etiquetero' and not ('upc_admin' = any (accesos));

-- ============================================================================
-- Candidatos a vacantes de Mi Semago (28 dic 2026). Llegan del formulario
-- público /vacantes (función de Netlify "vacantes", llave de servicio), con su
-- currículum (résumé) en el almacén privado "curriculums". Los ven el creador
-- del sistema y quien tenga el permiso "Ve Candidatos" (el entrevistador), que
-- también cambia el estatus y escribe notas. Solo el creador borra.
-- A propósito no hay columnas de edad, sexo, nacionalidad ni estatus migratorio.
-- Se puede correr varias veces sin romper nada.
-- ============================================================================
alter table public.perfiles add column if not exists ve_candidatos boolean not null default false;

create or replace function public.veo_candidatos() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and activo and not eliminado and (dueno or ve_candidatos))
$$;

create table if not exists public.candidatos (
  id uuid primary key default gen_random_uuid(),
  vacante text not null check (char_length(vacante) between 3 and 40),
  idioma text not null default 'es' check (idioma in ('es', 'en')),
  nombre text not null check (char_length(nombre) between 3 and 80),
  telefono text not null check (char_length(telefono) between 10 and 15),
  correo text not null default '' check (char_length(correo) <= 120),
  ciudad text not null default '' check (char_length(ciudad) <= 80),
  experiencia text not null default '' check (char_length(experiencia) <= 20),
  areas text[] not null default '{}',
  detalle text not null default '' check (char_length(detalle) <= 1500),
  lunes_a_sabado boolean not null default false,
  inicio text not null default '' check (char_length(inicio) <= 120),
  contacto_pref text not null default 'llamada' check (contacto_pref in ('llamada', 'whatsapp', 'correo')),
  contacto_idioma text not null default 'es' check (contacto_idioma in ('es', 'en', 'ambos')),
  permiso_contacto boolean not null default false,
  fuente text not null default '' check (char_length(fuente) <= 120),
  cv_ruta text not null default '' check (char_length(cv_ruta) <= 200),
  cv_nombre text not null default '' check (char_length(cv_nombre) <= 80),
  estatus text not null default 'nuevo' check (estatus in ('nuevo', 'revisado', 'contactado', 'entrevista', 'contratado', 'descartado')),
  notas text not null default '' check (char_length(notas) <= 4000),
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  unique (vacante, telefono)
);
create index if not exists candidatos_vacante on public.candidatos (vacante, creado desc);

-- Quien ve candidatos solo puede cambiar el estatus y las notas; lo demás es lo que escribió la persona.
create or replace function public.antes_candidato() returns trigger
language plpgsql as $$
begin
  if auth.uid() is not null then
    new.id := old.id; new.vacante := old.vacante; new.idioma := old.idioma; new.nombre := old.nombre;
    new.telefono := old.telefono; new.correo := old.correo; new.ciudad := old.ciudad; new.experiencia := old.experiencia;
    new.areas := old.areas; new.detalle := old.detalle; new.lunes_a_sabado := old.lunes_a_sabado; new.inicio := old.inicio;
    new.contacto_pref := old.contacto_pref; new.contacto_idioma := old.contacto_idioma; new.permiso_contacto := old.permiso_contacto;
    new.fuente := old.fuente; new.cv_ruta := old.cv_ruta; new.cv_nombre := old.cv_nombre; new.creado := old.creado;
    new.actualizado := now();
  else
    -- La misma persona volvió a mandar el formulario: conserva lo que ya anotó el entrevistador.
    new.estatus := old.estatus; new.notas := old.notas; new.creado := old.creado;
  end if;
  return new;
end $$;
drop trigger if exists crm_antes_candidato on public.candidatos;
create trigger crm_antes_candidato before update on public.candidatos
  for each row execute function public.antes_candidato();

alter table public.candidatos enable row level security;
drop policy if exists candidatos_ver on public.candidatos;
create policy candidatos_ver on public.candidatos for select to authenticated using (veo_candidatos());
drop policy if exists candidatos_cambiar on public.candidatos;
create policy candidatos_cambiar on public.candidatos for update to authenticated using (veo_candidatos()) with check (veo_candidatos());
drop policy if exists candidatos_borrar on public.candidatos;
create policy candidatos_borrar on public.candidatos for delete to authenticated using (es_dueno());

-- Los currículums: almacén privado, 10 MB por archivo. Se suben con un permiso de un solo uso que da la
-- función "vacantes"; solo los baja quien ve candidatos.
insert into storage.buckets (id, name, public, file_size_limit)
values ('curriculums', 'curriculums', false, 10485760)
on conflict (id) do nothing;
drop policy if exists curriculums_bajar on storage.objects;
create policy curriculums_bajar on storage.objects for select to authenticated using (bucket_id = 'curriculums' and public.veo_candidatos());
drop policy if exists curriculums_borrar on storage.objects;
create policy curriculums_borrar on storage.objects for delete to authenticated using (bucket_id = 'curriculums' and public.es_dueno());
