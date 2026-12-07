-- Sistema de crédito y cobranza · seguimiento de peticiones (NXUS AI)
--
-- Se corre DESPUÉS de 15_datos_cliente.sql. Se puede volver a correr sin perder nada.
-- Para que las peticiones nuevas no se confundan con las ya atendidas:
--  · Folio fijo (P-001, P-002…) = el número de la petición.
--  · Respuesta de NXUS (qué se hizo y cómo usarlo) y la entrega en que quedó («Lote 3 – 30 nov»).
--  · El dueño confirma: «Ya quedó» o «No quedó» (si no quedó, vuelve a Nueva con su comentario).

alter table public.peticiones add column if not exists respuesta text check (respuesta is null or length(respuesta) <= 4000);
alter table public.peticiones add column if not exists entrega text check (entrega is null or length(entrega) <= 80);
alter table public.peticiones add column if not exists atendida timestamptz;
alter table public.peticiones add column if not exists confirmacion text check (confirmacion is null or confirmacion in ('confirmada', 'reabierta'));
alter table public.peticiones add column if not exists comentario_dueno text check (comentario_dueno is null or length(comentario_dueno) <= 2000);
alter table public.peticiones add column if not exists confirmada timestamptz;

-- El dueño (o quien la mandó) confirma una petición lista, o la regresa con un comentario
create or replace function public.confirmar_peticion(p_id bigint, p_ok boolean, p_comentario text default null) returns text
language plpgsql security definer set search_path = public as $$
declare x public.peticiones;
begin
  select * into x from public.peticiones where id = p_id for update;
  if x.id is null then raise exception 'La petición no existe.'; end if;
  if not (x.creado_por = auth.uid() or public.mi_rol() in ('dueno', 'soporte')) then raise exception 'Sólo el dueño o quien la mandó la puede confirmar.'; end if;
  if x.estado not in ('lista', 'descartada') then raise exception 'Esa petición todavía no está lista.'; end if;
  if p_ok then
    update public.peticiones set confirmacion = 'confirmada', confirmada = now(), comentario_dueno = nullif(trim(coalesce(p_comentario, '')), '') where id = p_id;
    return 'confirmada';
  end if;
  if length(trim(coalesce(p_comentario, ''))) < 3 then raise exception 'Escribe qué no quedó para que lo revisemos.'; end if;
  update public.peticiones set estado = 'nueva', confirmacion = 'reabierta', confirmada = now(), comentario_dueno = trim(p_comentario) where id = p_id;
  return 'reabierta';
end $$;
revoke all on function public.confirmar_peticion(bigint, boolean, text) from public, anon;
grant execute on function public.confirmar_peticion(bigint, boolean, text) to authenticated;

-- Al marcarla lista o «no aplica», se guarda cuándo se atendió y se limpia una confirmación anterior
create or replace function public.peticion_atendida() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.estado in ('lista', 'descartada') and old.estado is distinct from new.estado then
    new.atendida := now(); new.confirmacion := null; new.confirmada := null;
  end if;
  return new;
end $$;
drop trigger if exists peticion_atendida on public.peticiones;
create trigger peticion_atendida before update of estado on public.peticiones
  for each row execute function public.peticion_atendida();

-- Verificación: debe dar 6 · 1 · 1
select (select count(*) from information_schema.columns where table_name = 'peticiones' and column_name in ('respuesta', 'entrega', 'atendida', 'confirmacion', 'comentario_dueno', 'confirmada')) as columnas_nuevas,
       (select count(*) from pg_proc where proname = 'confirmar_peticion') as funcion_confirmar,
       (select count(*) from pg_trigger where tgname = 'peticion_atendida') as regla_atendida;
