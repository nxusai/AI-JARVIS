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
