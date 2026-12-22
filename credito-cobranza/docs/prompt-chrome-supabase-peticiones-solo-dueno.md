# Prompt para Claude in Chrome · SQL 29 (las peticiones son sólo del dueño)

Sólo el dueño manda y ve peticiones (y soporte NXUS, que las atiende). No borra ninguna petición. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/29_peticiones_solo_dueno.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Las peticiones son sólo del dueño (NXUS AI)" y termina con "as nuevas_sin_atender;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: cambia dos reglas de acceso; NO borra peticiones ni ningún dato).
4. Dame la fila de verificación completa, tal como salió: candados_solo_dueno · empleados_que_aun_ven · peticiones_guardadas · de_empleados_que_se_conservan · nuevas_sin_atender.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `candados_solo_dueno 2 · empleados_que_aun_ven 0`. `peticiones_guardadas` debe ser el mismo número de peticiones que había antes (no se borra ninguna).
