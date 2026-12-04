-- Mesas según la foto del Excel de Marisol y su audio (5 dic 2026).
-- Busca a cada persona en la lista de la fiesta (sin acentos; nombre completo, o
-- todas sus palabras, o el nombre más parecido si hay un error de dedo) y la fija
-- en su mesa. Si hay varias que coinciden, NO adivina: la marca "revisar".
-- Si no está en la lista, la agrega con empresa POR CONFIRMAR (luego se corrige
-- con ✏️ Editar). Quien estaba fijo en las mesas 1 a 9 y no sale aquí, se suelta
-- para que el sistema lo acomode en otra mesa. Se puede correr varias veces.

create temporary table if not exists foto (mesa int, nombre text, orden serial);
truncate foto;
insert into foto (mesa, nombre) values
  (1,'Yuliana'),(1,'Maria'),(1,'Maritza'),(1,'Gerardo'),(1,'Alyne'),(1,'Madelin'),
  (2,'Merlyn Elizabeth Corea'),(2,'Dania Orellana'),(2,'Maria Gloria Garcia'),(2,'Renina Ramirez'),
  (3,'Senen Torres'),(3,'Marisol Torres'),(3,'Gonzalo Torres'),(3,'Gaby Torres'),(3,'Mikey Torres'),(3,'Miguel Torres'),(3,'Krystal Garcia'),(3,'Cross Garcia'),
  (4,'Jaime O'),(4,'Deanna O'),(4,'Gerardo Munos'),(4,'Dieguito Munoz'),(4,'Nicloe Tavarez'),(4,'Mariana Gonzalez'),(4,'Jessica Altamar'),(4,'Fernanda Triana'),
  (5,'Antonio Moreno'),(5,'Yvette Zuniga'),(5,'Maria Guerra'),(5,'Carol Paiz'),(5,'Citlali Alvarez'),(5,'Juanita Aguilar'),(5,'Victoria Herii'),(5,'Maria Elena'),
  (6,'Juan Ruta 10'),(6,'Juan Estrada'),(6,'Juan Anaya'),(6,'Marcelo Ramirez'),(6,'Martin Sanchez-Flores'),(6,'Ruben Javier'),(6,'Javier Ramos'),(6,'Alberto Jimenez Palma'),
  (7,'Josue Delgado'),(7,'Marco Neyra'),(7,'Edison Huillca'),(7,'Alexis Estrada'),(7,'Miguel Angel'),(7,'Alfonso Cardoso'),(7,'Daniel Romero'),(7,'Jorge Armando'),
  (8,'Robert'),(8,'Norma T'),(8,'Daisy'),(8,'Nadro'),
  -- Audio de Marisol: la mesa de Héctor (Alfred). Jeffrey va aquí (en la foto salía "jeff" en la 8).
  (9,'Alfred'),(9,'Don José'),(9,'Hijo de Don José'),(9,'Jeffrey'),(9,'Katherine'),(9,'Marielis'),(9,'David'),(9,'Neno');

create temporary table if not exists resultado (mesa int, nombre text, quedo text, estado text);
truncate resultado;

do $$
declare
  f record;
  v_id uuid;
  n int;
  tiene_trgm boolean := false;
  norm_f text;
begin
  begin
    create extension if not exists pg_trgm;
    tiene_trgm := true;
  exception when others then tiene_trgm := false;
  end;
  insert into public.fiesta_empresas (nombre, orden) values ('POR CONFIRMAR', 99) on conflict (nombre) do nothing;
  create temporary table if not exists usados (id uuid primary key);
  truncate usados;
  -- Primero los nombres largos (más seguros), luego los de una sola palabra.
  for f in select * from foto order by array_length(string_to_array(btrim(nombre), ' '), 1) desc, orden loop
    norm_f := regexp_replace(translate(lower(btrim(f.nombre)), 'áéíóúüñ-', 'aeiouun '), '\s+', ' ', 'g');
    v_id := null;
    -- 1) el nombre igualito
    select count(*), min(a.id::text)::uuid into n, v_id from public.fiesta_asistentes a
      where regexp_replace(translate(lower(btrim(a.nombre)), 'áéíóúüñ-', 'aeiouun '), '\s+', ' ', 'g') = norm_f
        and a.id not in (select id from usados);
    if n > 1 then
      insert into resultado values (f.mesa, f.nombre, null, 'revisar: hay ' || n || ' con ese nombre'); continue;
    end if;
    -- 2) que tenga todas sus palabras (solo si es más de una palabra)
    if n = 0 and position(' ' in norm_f) > 0 then
      select count(*), min(a.id::text)::uuid into n, v_id from public.fiesta_asistentes a
        where a.id not in (select id from usados)
          and not exists (select 1 from unnest(string_to_array(norm_f, ' ')) w
                          where position(w in regexp_replace(translate(lower(a.nombre), 'áéíóúüñ-', 'aeiouun '), '\s+', ' ', 'g')) = 0);
      if n > 1 then
        insert into resultado values (f.mesa, f.nombre, null, 'revisar: coinciden ' || n); continue;
      end if;
    end if;
    -- 3) una sola palabra: alguien cuyo primer nombre sea ese (solo si hay uno)
    if n = 0 and position(' ' in norm_f) = 0 then
      select count(*), min(a.id::text)::uuid into n, v_id from public.fiesta_asistentes a
        where a.id not in (select id from usados)
          and split_part(regexp_replace(translate(lower(btrim(a.nombre)), 'áéíóúüñ-', 'aeiouun '), '\s+', ' ', 'g'), ' ', 1) = norm_f;
      if n > 1 then
        insert into resultado values (f.mesa, f.nombre, null, 'revisar: hay ' || n || ' que se llaman así'); continue;
      end if;
    end if;
    -- 4) error de dedo: el más parecido, si se parece mucho
    if n = 0 and tiene_trgm and position(' ' in norm_f) > 0 then
      execute 'select a.id from public.fiesta_asistentes a where a.id not in (select id from usados)
               and similarity(translate(lower(a.nombre), ''áéíóúüñ-'', ''aeiouun ''), $1) >= 0.55
               order by similarity(translate(lower(a.nombre), ''áéíóúüñ-'', ''aeiouun ''), $1) desc limit 1'
        into v_id using norm_f;
      if v_id is not null then n := 1; end if;
    end if;
    if n = 0 or v_id is null then
      insert into public.fiesta_asistentes (nombre, empresa, origen) values (btrim(f.nombre), 'POR CONFIRMAR', 'crm') returning id into v_id;
      insert into resultado values (f.mesa, f.nombre, f.nombre, 'agregado (empresa POR CONFIRMAR)');
    else
      insert into resultado select f.mesa, f.nombre, a.nombre || ' · ' || a.empresa, 'ok' from public.fiesta_asistentes a where a.id = v_id;
    end if;
    insert into usados values (v_id) on conflict do nothing;
    insert into public.fiesta_asientos (asistente_id, mesa) values (v_id, f.mesa)
      on conflict (asistente_id) do update set mesa = excluded.mesa;
  end loop;
  -- Quien estaba fijo en las mesas 1 a 9 y no sale en la foto, que lo acomode el sistema.
  delete from public.fiesta_asientos s where s.mesa between 1 and 9 and s.asistente_id not in (select id from usados);
  -- Nombres de mesa: los Dueños ahora son la 3; la 9 es la de Alfred.
  insert into public.fiesta_mesas (numero, nombre) values (1, ''), (3, 'Dueños'), (9, 'Alfred')
    on conflict (numero) do update set nombre = excluded.nombre;
end $$;

-- Para revisar: cómo quedó cada persona de la foto.
select mesa, nombre as en_la_foto, quedo as en_la_lista, estado from resultado order by mesa, estado desc, nombre;
