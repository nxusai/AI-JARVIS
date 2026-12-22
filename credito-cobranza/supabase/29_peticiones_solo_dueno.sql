-- Sistema de crédito y cobranza · Las peticiones son sólo del dueño (NXUS AI)
-- A partir de ahora sólo el dueño manda y ve peticiones (y soporte NXUS, que las atiende). Los empleados ya no las ven ni las mandan.
-- NO borra ninguna petición: las que ya existen, también las que mandaron empleados, se quedan guardadas y el dueño las sigue viendo.
-- Se puede volver a correr sin problema.

drop policy if exists mandar on public.peticiones;
create policy mandar on public.peticiones for insert to authenticated
  with check (public.usuario_activo() and creado_por = auth.uid() and public.mi_rol() in ('dueno', 'soporte'));

drop policy if exists leer on public.peticiones;
create policy leer on public.peticiones for select to authenticated
  using (public.usuario_activo() and public.mi_rol() in ('dueno', 'soporte'));

-- Verificación (sólo lee)
select (select count(*) from pg_policies where schemaname = 'public' and tablename = 'peticiones' and policyname in ('mandar', 'leer')
          and coalesce(qual, '') || coalesce(with_check, '') like '%dueno%') as candados_solo_dueno,
       (select count(*) from pg_policies where schemaname = 'public' and tablename = 'peticiones' and policyname = 'leer' and qual like '%creado_por%') as empleados_que_aun_ven,
       (select count(*) from public.peticiones) as peticiones_guardadas,
       (select count(*) from public.peticiones p join public.perfiles u on u.id = p.creado_por where u.rol not in ('dueno', 'soporte')) as de_empleados_que_se_conservan,
       (select count(*) from public.peticiones where estado = 'nueva') as nuevas_sin_atender;
