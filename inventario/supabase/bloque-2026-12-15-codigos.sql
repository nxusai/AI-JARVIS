
-- ============================================================================
-- Entrar con código (15 dic 2026) y la puerta a las Etiquetas Zebra.
--
-- · Cada persona puede entrar solo con su código de 6 números (sin correo ni
--   contraseña). El código se lo pone el administrador en Personas. No se
--   guarda el código: se guarda su huella, en una tabla que nadie puede leer
--   desde la página. El administrador sigue entrando con correo y contraseña.
-- · Los intentos se anotan para frenar a quien pruebe códigos al azar.
-- · perfiles.etiquetas: si la persona entra a las Etiquetas Zebra desde aquí
--   ('no', 'ver' = ver e imprimir, 'editar' = además crear y cambiar).
-- Se puede correr varias veces.
-- ============================================================================
alter table public.perfiles add column if not exists etiquetas text not null default 'no';
alter table public.perfiles drop constraint if exists perfiles_etiquetas_check;
alter table public.perfiles add constraint perfiles_etiquetas_check check (etiquetas in ('no', 'ver', 'editar'));
alter table public.perfiles add column if not exists con_codigo boolean not null default false;

create table if not exists public.codigos (
  perfil_id uuid primary key references public.perfiles (id) on delete cascade,
  huella text not null unique,
  puesto timestamptz not null default now()
);
create table if not exists public.codigo_intentos (
  id bigint generated always as identity primary key,
  ip text not null,
  bien boolean not null,
  cuando timestamptz not null default now()
);
create index if not exists codigo_intentos_cuando on public.codigo_intentos (cuando);

-- Sin reglas de lectura: solo el servidor (la función "codigo") las toca.
alter table public.codigos enable row level security;
alter table public.codigo_intentos enable row level security;
revoke all on public.codigos, public.codigo_intentos from anon, authenticated;

-- El código y el permiso de etiquetas solo los cambia el administrador (o el servidor).
create or replace function public.cuidar_perfil() returns trigger
language plpgsql as $$
begin
  if es_sistema() then return new; end if;
  if new.id <> old.id then raise exception 'No se puede cambiar el id'; end if;
  if old.id = auth.uid() and (new.rol <> old.rol or not new.activo) then
    raise exception 'No te puedes quitar tu propio acceso de admin';
  end if;
  if new.con_codigo is distinct from old.con_codigo then
    raise exception 'El código se pone desde Personas';
  end if;
  return new;
end $$;
