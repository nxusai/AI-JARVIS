-- Sistema de crédito y cobranza · Lote 4 (peticiones P-024 a P-047) (NXUS AI)
--
-- Se corre DESPUÉS de 17_peticiones_lote2.sql. Se puede volver a correr sin perder nada.

-- ---------------------------------------------------------------------------
-- P-037 · Foto del cliente, comprobante, carta de ingresos y fotos de mercancía también son obligatorios
-- (en renovación, la foto, la INE y el comprobante reciente se toman solos del crédito anterior)
-- ---------------------------------------------------------------------------
create or replace function public.documentos_obligatorios() returns text[]
language sql immutable as $$
  select array['INE (frente)', 'INE (reverso)', 'Foto del cliente', 'Comprobante de domicilio', 'Carta de declaración de ingresos', 'Fotos de mercancía',
               'Domicilio (frente)', 'Domicilio (lado derecho)', 'Domicilio (lado izquierdo)',
               'Negocio (frente)', 'Negocio (lado derecho)', 'Negocio (lado izquierdo)', 'Negocio interior 1', 'Negocio interior 2',
               'Video del negocio (15 s)', 'Solicitud firmada'];
$$;

-- ---------------------------------------------------------------------------
-- P-044 · La fecha de un movimiento de tesorería es la del día en que se registra (no se puede cambiar);
-- la bitácora guarda fecha y hora exactas
-- ---------------------------------------------------------------------------
create or replace function public.fecha_movimiento_hoy() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.fecha := (now() at time zone 'America/Mexico_City')::date; end if;
  return new;
end $$;
drop trigger if exists fecha_movimiento_hoy on public.movimientos_tesoreria;
create trigger fecha_movimiento_hoy before insert on public.movimientos_tesoreria
  for each row execute function public.fecha_movimiento_hoy();

-- ---------------------------------------------------------------------------
-- P-046 · Cada pago guarda dónde se registró (para el mapa de cobros) y la hora
-- ---------------------------------------------------------------------------
alter table public.pagos add column if not exists lat numeric(9, 6);
alter table public.pagos add column if not exists lng numeric(9, 6);
alter table public.pagos add column if not exists precision_m integer;
create or replace view public.v_pagos with (security_invoker = true) as
select p.id, p.credito_id, p.fecha, p.monto, p.tipo, p.observacion, p.creado, p.lat, p.lng, p.precision_m
from public.pagos p
where p.fecha >= current_date - 800;
grant select on public.v_pagos to authenticated;

-- ---------------------------------------------------------------------------
-- P-029 · Comisiones por normalidad, configurables por el dueño
-- (asesor y gerente, diario y semanal: tramos de normalidad → % de lo cobrado, garantía semanal,
--  monto por cliente nuevo y % de lo entregado en renovaciones)
-- ---------------------------------------------------------------------------
create table if not exists public.comision_esquemas (
  clave text primary key check (clave in ('asesor_diario', 'asesor_semanal', 'gerente_diario', 'gerente_semanal')),
  config jsonb not null,
  actualizado timestamptz not null default now(),
  actualizado_por uuid default auth.uid()
);
alter table public.comision_esquemas enable row level security;
drop policy if exists leer on public.comision_esquemas;
create policy leer on public.comision_esquemas for select to authenticated using (public.usuario_activo());
drop policy if exists editar on public.comision_esquemas;
create policy editar on public.comision_esquemas for all to authenticated using (public.es_administrador()) with check (public.es_administrador());
grant select, insert, update, delete on public.comision_esquemas to authenticated;
revoke all on public.comision_esquemas from anon;
-- Lo que mandó el dueño para el asesor del diario (producto 30 días). Los demás los configura él.
insert into public.comision_esquemas (clave, config) values
  ('asesor_diario', '{"tramos": [[95, 7], [90, 5], [85, 3]], "garantia": 2000, "nuevo": null, "ren": 0}')
on conflict (clave) do nothing;
