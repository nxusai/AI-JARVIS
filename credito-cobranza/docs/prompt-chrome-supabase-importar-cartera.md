# Prompt para Claude in Chrome · SQL 22 (importar la cartera del sistema anterior)

Prepara la base para que el dueño suba su Excel («Planilla recaudador») desde la pantalla **Importar datos**. El archivo no trae datos de clientes y no borra nada. Hasta que corra, el botón «Cargar» de esa pantalla no puede guardar.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto (22_importar_cartera.sql) y después UNA consulta de sólo lectura.

PARTE 1
1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/22_importar_cartera.sql
2. Da clic en "Raw" y pon el archivo COMPLETO, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · Importar la cartera del sistema anterior" y termina con "as creditos_migrados;").
3. Da clic en "Run". Si aparece "destructive operation" o "Run and enable RLS", elige la opción que corre la consulta (es esperado: agrega dos columnas, vuelve a crear una vista y crea dos funciones; no borra clientes, créditos, pagos, usuarios ni peticiones).
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.
5. El archivo termina con una fila de verificación. Anótala completa; debe decir: columnas 2 · funciones 2 · vista 2 · bitacora 1 · creditos_migrados 0 (o más, si ya se cargó alguna planilla).

PARTE 2 (sólo lectura)
6. En otra consulta nueva pega y corre exactamente esto:

select 'ruta' as que, r.id::text as id, r.nombre, coalesce(r.responsable, '') as detalle from public.rutas r
union all
select 'modalidad', c.id::text, c.frecuencia, c.num_cuotas || ' pagos · ' || c.interes_pct || ' % · ' || case when c.activo then 'activa' else 'apagada' end || coalesce(' · gerencia ' || c.gerencia_id, ' · todas las gerencias') from public.condiciones c
order by 1, 2;

Dame: la fila de verificación de la parte 1 y todas las filas de la parte 2, tal cual salen.
No guardes ninguna consulta. Cierra la pestaña de GitHub.
```

## Después: cargar las planillas (lo hace el dueño, sin Supabase)

1. Entrar al sistema con la cuenta del dueño → **Importar datos**.
2. «Seleccionar archivo» y elegir la planilla de cada ruta (se pueden elegir las dos a la vez).
3. Revisar la tarjeta de cada planilla: créditos, clientes, lo que suman por cobrar y la ruta a la que va.
4. «Cargar» y confirmar. Las cajas no se mueven.

Si después se sube una planilla más reciente de la misma ruta, sólo se actualiza lo que deben los clientes que todavía no tienen pagos registrados en el sistema nuevo; nadie se duplica. «Deshacer carga» quita lo importado de una ruta mientras nadie lo haya cobrado.
