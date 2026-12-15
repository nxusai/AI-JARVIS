# Prompt para Claude in Chrome · SQL 21 (Lote 5)

Se corre justo después de publicar el Lote 5: hasta que corra, los movimientos nuevos de Tesorería y las proyecciones por ruta no se pueden guardar.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto: 21_lote5.sql

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/21_lote5.sql
2. Da clic en "Raw" y pon el archivo COMPLETO, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · Lote 5" y termina con "as columnas;").
3. Da clic en "Run". Si aparece "destructive operation" o "Run and enable RLS", elige la opción que corre la consulta (es esperado: agrega columnas, una tabla, reglas y funciones, y marca peticiones como atendidas; no borra clientes, créditos, pagos, usuarios ni peticiones).
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.

Al final el mismo archivo muestra una fila de verificación. Dame el resultado completo; debe decir: peticiones_lote5 27 · peticiones_abiertas 0 · cajas_viejas 0 · reglas 4 · proyecciones 3 · columnas 2 (peticiones_total puede ser 70 o más).
No guardes la consulta. Cierra la pestaña de GitHub.
```

Si `peticiones_abiertas` sale mayor que 0, el dueño mandó peticiones nuevas después del 15 de diciembre: no es error, se atienden en el siguiente lote.
