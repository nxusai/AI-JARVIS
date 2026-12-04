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

-- Para revisar: quién quedó en la mesa de los dueños y cuántos invitados hay.
select a.nombre, a.empresa from public.fiesta_asientos s join public.fiesta_asistentes a on a.id = s.asistente_id where s.mesa = 1 order by a.nombre;
select empresa, count(*) as invitados from public.fiesta_asistentes group by empresa order by empresa;
