# Prompt para Claude in Chrome · SQL 29 + SQL 31 + consulta de revisión

- **29**: las peticiones son sólo del dueño (no borra ninguna).
- **31**: la caja cierra a las 18:00 (ya no se registran pagos ni se entregan créditos), el atraso se cuenta hasta la medianoche, el mismo pago no entra dos veces seguidas y los pagos capturados de noche regresan a su día. No borra nada.
- **Consulta**: sólo lee. Pagos repetidos o capturados después de las 18:00, cobranza por ruta, movimientos de solicitudes y peticiones sin atender.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr TRES archivos SQL, uno por uno y en este orden, en el SQL Editor del proyecto. Si alguno da error, DETENTE ahí, no lo arregles, no corras los siguientes y dame el mensaje exacto.

Para cada archivo: ábrelo en otra pestaña, cópialo COMPLETO con el botón "Copy raw file", pégalo sin cambiar nada en una consulta nueva ("New query"), comprueba la primera y la última línea que te indico (si se pegó otra cosa, borra el editor y vuelve a copiar) y da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado en los dos primeros: cambian reglas y funciones; no borran datos).

ARCHIVO 1
https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/29_peticiones_solo_dueno.sql
Empieza con "-- Sistema de crédito y cobranza · Las peticiones son sólo del dueño (NXUS AI)" y termina con "as nuevas_sin_atender;".
Dame la fila de verificación completa: candados_solo_dueno · empleados_que_aun_ven · peticiones_guardadas · de_empleados_que_se_conservan · nuevas_sin_atender.

ARCHIVO 2
https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/31_cierre_de_caja.sql
Empieza con "-- Sistema de crédito y cobranza · Cierre de caja a las 18:00 y atraso hasta la medianoche (NXUS AI)" y termina con "as con_atraso;".
Dame la fila de verificación completa: hora_de_cierre · dia_de_trabajo · caja_cerrada_ahora · candados · cajas_con_cierre · pagos_con_fecha_adelantada · pagos_de_la_noche · creditos_activos · al_dia · con_atraso.

ARCHIVO 3 (sólo lee, no cambia nada)
https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/consultas/revision_pagos_y_peticiones.sql
Empieza con "-- Sistema de crédito y cobranza · Revisión: pagos repetidos o capturados de noche" y termina con "order by 1, 2;".
Dame TODAS las filas del resultado completas (seccion · n · dato), sin resumir ni recortar el texto. Si son muchas, usa el botón de exportar o copiar resultados para no perder ninguna.

No guardes ninguna consulta. Cierra las pestañas de GitHub.
```

Lo que debe salir:
- Archivo 1: `candados_solo_dueno 2 · empleados_que_aun_ven 0`.
- Archivo 2: `hora_de_cierre 18 · candados 2 · cajas_con_cierre 2 · pagos_con_fecha_adelantada 0`.
