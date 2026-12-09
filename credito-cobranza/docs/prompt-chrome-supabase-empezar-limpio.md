# Prompt para Claude in Chrome · SQL 19 (empezar en limpio)

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto: 19_empezar_en_limpio.sql. Borra los datos de ejemplo y de prueba para que el dueño empiece con clientes reales; no toca usuarios, permisos, parámetros ni peticiones.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/19_empezar_en_limpio.sql
2. Da clic en "Raw" y pon el archivo COMPLETO, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · Empezar en limpio" y termina con "as usuarios_por_reasignar;").
3. Da clic en "Run". Si aparece "destructive operation" o "Run and enable RLS", elige la opción que corre la consulta tal cual ("Run this query" o "Run without RLS"). Es esperado: el archivo borra a propósito los datos de ejemplo.
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.

Al final el mismo archivo muestra una fila de verificación. Dame la fila completa; clientes, creditos, solicitudes, pagos, tesoreria y ejemplo deben salir en 0, y peticiones debe seguir igual que antes.
No guardes la consulta. Cierra la pestaña de GitHub.
```
