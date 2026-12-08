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
