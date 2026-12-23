# Prompt para Claude in Chrome · SQL 34 (Lote 11: permiso del reporte de comisiones)

- Permiso nuevo «Reporte de comisiones»: encendido sólo para Tesorería (P-92).
- Marca como listas P-92, P-93, P-94 y P-95 con su respuesta. No borra nada. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/34_lote11.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Lote 11: permiso para el reporte de comisiones (NXUS AI)" y termina con "as peticiones_pendientes;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: agrega un permiso y marca cuatro peticiones como listas; NO borra ningún dato).
4. Dame la fila de verificación completa, tal como salió: cargos_con_el_permiso · comisiones_encendidas_a · peticiones_marcadas · peticiones_pendientes.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `cargos_con_el_permiso 9 · comisiones_encendidas_a tesoreria · peticiones_marcadas 4 · peticiones_pendientes 0` (pendientes puede ser mayor si Emmanuel mandó peticiones nuevas).
