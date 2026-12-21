# Prompt para Claude in Chrome · SQL 23 (el pago de hoy no es atraso hasta que cierra el día)

Cambia sólo la forma de contar el atraso: un pago cuenta como atrasado cuando su día ya cerró (18:00). No cambia ni borra ningún dato.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto: 23_atraso_al_cierre.sql

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/23_atraso_al_cierre.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo (empieza con "-- Sistema de crédito y cobranza · El pago de hoy no es atraso hasta que cierra el día" y termina con "from public.v_cartera;").
3. Da clic en "Run". Si aparece un aviso, elige la opción que corre la consulta (es esperado: sólo vuelve a definir una vista; no borra ni cambia clientes, créditos ni pagos).
4. Espera el resultado. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.

Al final el archivo muestra una fila de verificación con estas columnas: vista_nueva · dia_operativo · creditos_activos · al_dia · atrasado · alto_riesgo · vencido. Dámela completa (vista_nueva debe ser 1 y creditos_activos 50).
No guardes la consulta. Cierra la pestaña de GitHub.
```

Con los saldos de la madrugada del 21 de diciembre y antes de las 18:00 debe salir: al_dia 39 · atrasado 6 · alto_riesgo 2 · vencido 3.
