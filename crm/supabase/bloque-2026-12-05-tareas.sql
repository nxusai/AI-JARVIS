-- Tareas (5 dic 2026): que una tarea nunca se registre dos veces.
-- · Cada formulario manda una "clave de envío": si el mismo envío llega dos
--   veces (doble toque, mala señal, reintento), la base de datos solo guarda uno.
-- · Y si la misma persona pide la misma tarea (mismo título y empresa) dentro de
--   3 minutos, se rechaza con un aviso que dice cuál ya existe.
-- Se puede correr varias veces.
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

-- Para revisar si ya hay tareas repetidas de antes (mismo título, empresa y persona, el mismo día).
select a.folio as folio, b.folio as repetida, a.titulo, a.pedida::date as dia
from public.tareas a join public.tareas b
  on b.cliente_id = a.cliente_id and b.empresa_id = a.empresa_id and lower(btrim(b.titulo)) = lower(btrim(a.titulo))
 and b.folio > a.folio and b.pedida::date = a.pedida::date
order by a.folio;
