# Prompt para Claude in Chrome · SQL 23, 24 y 25 (lo pendiente + cambiar fotos equivocadas)

Corre tres archivos, uno después del otro. Ninguno borra ni cambia clientes, créditos ni pagos. Los dos primeros se pueden volver a correr sin problema si ya se habían corrido.

- **23_atraso_al_cierre.sql**: el pago de hoy no cuenta como atraso hasta que cierra el día (18:00).
- **24_sin_fondos_no_se_presta.sql**: ninguna caja puede quedar en negativo; un crédito sólo se entrega si la caja del gerente trae ese dinero.
- **25_cambiar_documentos.sql**: deja cambiar una foto equivocada o corregir datos mientras mesa de control no apruebe el crédito. La foto anterior no se borra: queda en el historial.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr TRES archivos SQL en el SQL Editor del proyecto, uno después del otro y en este orden. Si alguno da error, DETENTE ahí, no lo arregles, no sigas con el siguiente y dame el mensaje exacto.

PRIMER ARCHIVO: 23_atraso_al_cierre.sql
1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/23_atraso_al_cierre.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · El pago de hoy no es atraso hasta que cierra el día" y termina con "from public.v_cartera;").
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: sólo vuelve a definir una vista).
4. Anota la fila de verificación: vista_nueva · dia_operativo · creditos_activos · al_dia · atrasado · alto_riesgo · vencido.

SEGUNDO ARCHIVO: 24_sin_fondos_no_se_presta.sql
5. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/24_sin_fondos_no_se_presta.sql
6. Copia el archivo COMPLETO con "Copy raw file" y pégalo, sin cambiar nada, en OTRA consulta nueva. Comprueba que empieza con "-- Sistema de crédito y cobranza · Ninguna caja puede quedar en negativo" y termina con "'todas en $0.00') as cajas;".
7. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: crea funciones y un candado; no borra ni cambia datos).
8. Anota la fila de verificación: funciones · candado_credito · candado_movimientos · cajas_en_negativo · cajas.

TERCER ARCHIVO: 25_cambiar_documentos.sql
9. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/25_cambiar_documentos.sql
10. Copia el archivo COMPLETO con "Copy raw file" y pégalo, sin cambiar nada, en OTRA consulta nueva. Comprueba que empieza con "-- Sistema de crédito y cobranza · Cambiar una foto o un dato equivocado mientras el crédito no esté aprobado" y termina con "as documentos_cambiados;".
11. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: agrega dos columnas, una función y un permiso; no borra ni cambia datos).
12. Anota la fila de verificación: columnas · funcion_cambiar · renovacion_sin_cambiadas · corregir_en_mesa · regresa_a_borrador · documentos · documentos_cambiados.

Al final dame las TRES filas de verificación completas, tal como salieron (la columna "cajas" del segundo archivo es un texto largo: cópialo entero).
No guardes ninguna consulta. Cierra las pestañas de GitHub.
```

Lo que debe salir:

- SQL 23: `vista_nueva 1 · creditos_activos 50`.
- SQL 24: `funciones 5 · candado_credito 1 · candado_movimientos 1`. La columna `cajas` dice cuánto trae cada caja en ese momento; `cajas_en_negativo` dice cuántas están por debajo de cero (lo normal es 0).
- SQL 25: `columnas 2 · funcion_cambiar 1 · renovacion_sin_cambiadas 1 · corregir_en_mesa 1 · regresa_a_borrador 1 · documentos_cambiados 0`. `documentos` es cuántas fotos y archivos hay hoy en el sistema.
