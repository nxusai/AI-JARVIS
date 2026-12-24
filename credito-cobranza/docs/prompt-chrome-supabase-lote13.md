# Prompt para Claude in Chrome · SQL 36 (Lote 13: Inicio por día, avance, promedio y efectividad)

- Los cambios ya están en el sistema; no cambian la base de datos.
- Este archivo sólo marca como listas P-98 a P-102 con su respuesta. No borra nada. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/36_lote13.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Lote 13: Inicio por día, avance, promedio y efectividad (NXUS AI)" y termina con "as peticiones_en_total;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: marca cinco peticiones como listas; NO borra ningún dato).
4. Dame la fila de verificación completa, tal como salió: peticiones_marcadas · peticiones_pendientes · peticiones_en_total.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `peticiones_marcadas 5 · peticiones_pendientes 0 · peticiones_en_total 102` (pendientes y total pueden ser mayores si Emmanuel mandó peticiones nuevas).
