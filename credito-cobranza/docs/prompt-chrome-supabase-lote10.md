# Prompt para Claude in Chrome · SQL 33 (Lote 10: contador, utilidad, documentos y mensajes)

- Cargo nuevo «Contador» (sólo consulta y descarga sus reportes).
- Permisos nuevos «Reporte de utilidad» (apagado para todos) y «Reportes para el contador».
- Los mensajes del expediente se cierran cuando mesa autoriza (P-83).
- Documentos de la empresa: sólo el administrador sube y quita; todos ven (P-80).
- Marca como listas las 17 peticiones del Lote 10 con su respuesta. No borra nada. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/33_lote10.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Lote 10: contador, utilidad, documentos de la empresa y mensajes (NXUS AI)" y termina con "as peticiones_pendientes;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: cambia reglas de permisos y marca peticiones como listas; NO borra ningún dato).
4. Dame la fila de verificación completa, tal como salió: cargo_contador · permisos_del_contador · encendidos_al_contador · utilidad_encendida_a · mensajes_se_cierran · documentos_empresa · quitar_documento · quitados_no_se_ven · peticiones_marcadas · peticiones_pendientes.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `cargo_contador 1 · permisos_del_contador 28 · encendidos_al_contador 3 · utilidad_encendida_a 0 · mensajes_se_cierran 1 · documentos_empresa 1 · quitar_documento 1 · quitados_no_se_ven 1 · peticiones_marcadas 17 · peticiones_pendientes 0` (pendientes puede ser mayor si Emmanuel mandó peticiones nuevas).
