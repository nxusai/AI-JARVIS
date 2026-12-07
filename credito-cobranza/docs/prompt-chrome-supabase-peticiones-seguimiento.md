# Prompt para Claude in Chrome · SQL 16 (seguimiento de peticiones)

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto: 16_peticiones_seguimiento.sql

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/16_peticiones_seguimiento.sql
2. Da clic en "Raw" y pon el archivo COMPLETO, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · seguimiento de peticiones" y termina con "as regla_atendida;").
3. Da clic en "Run". Si aparece "destructive operation" o "Run and enable RLS", elige la opción que corre la consulta (es esperado: agrega columnas, una función y una regla; no borra datos).
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.

Al final el mismo archivo muestra una fila de verificación. Dame el resultado completo; debe decir: columnas_nuevas 6 · funcion_confirmar 1 · regla_atendida 1.
No guardes la consulta. Cierra la pestaña de GitHub.
```
