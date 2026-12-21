# Prompt para Claude in Chrome · SQL 23 y SQL 24 (atraso al cierre + sin fondos no se presta)

Corre dos archivos, uno después del otro. Ninguno borra ni cambia clientes, créditos ni pagos.

- **23_atraso_al_cierre.sql**: el pago de hoy no cuenta como atraso hasta que cierra el día (18:00). Si ya se había corrido, no pasa nada por correrlo otra vez.
- **24_sin_fondos_no_se_presta.sql**: pone el candado para que ninguna caja quede en negativo. Un crédito sólo se entrega si la caja del gerente trae ese dinero; un gasto, traslado o retiro sólo sale si su caja lo trae.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr DOS archivos SQL en el SQL Editor del proyecto, uno después del otro y en este orden.

PRIMER ARCHIVO: 23_atraso_al_cierre.sql
1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/23_atraso_al_cierre.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · El pago de hoy no es atraso hasta que cierra el día" y termina con "from public.v_cartera;").
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: sólo vuelve a definir una vista).
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles, no sigas con el segundo archivo y dame el mensaje exacto.
5. Anota la fila de verificación: vista_nueva · dia_operativo · creditos_activos · al_dia · atrasado · alto_riesgo · vencido.

SEGUNDO ARCHIVO: 24_sin_fondos_no_se_presta.sql
6. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/24_sin_fondos_no_se_presta.sql
7. Copia el archivo COMPLETO con el botón "Copy raw file" y pégalo, sin cambiar nada, en OTRA consulta nueva ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · Ninguna caja puede quedar en negativo" y termina con "'todas en $0.00') as cajas;").
8. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: crea funciones y un candado; no borra ni cambia datos).
9. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.
10. Anota la fila de verificación: funciones · candado_credito · candado_movimientos · cajas_en_negativo · cajas.

Al final dame las DOS filas de verificación completas, tal como salieron (la columna "cajas" es un texto largo: cópialo entero).
No guardes ninguna consulta. Cierra las pestañas de GitHub.
```

Lo que debe salir:

- SQL 23: `vista_nueva 1 · creditos_activos 50`.
- SQL 24: `funciones 5 · candado_credito 1 · candado_movimientos 1`. La columna `cajas` dice cuánto trae cada caja en ese momento; `cajas_en_negativo` dice cuántas están por debajo de cero (lo normal es 0).
