# Prompt para Claude in Chrome · SQL 35 (Lote 12: exigible del día y movimientos para el contador)

- Los dos reportes nuevos ya están en el sistema; no cambian la base de datos.
- Este archivo sólo marca como listas P-96 y P-97 con su respuesta. No borra nada. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/35_lote12.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Lote 12: exigible del día y movimientos para el contador (NXUS AI)" y termina con "as peticiones_en_total;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: marca dos peticiones como listas; NO borra ningún dato).
4. Dame la fila de verificación completa, tal como salió: peticiones_marcadas · peticiones_pendientes · peticiones_en_total.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `peticiones_marcadas 2 · peticiones_pendientes 0` (pendientes puede ser mayor si Emmanuel mandó peticiones nuevas). `peticiones_en_total` debe ser el mismo número de antes: no se borra ninguna.
