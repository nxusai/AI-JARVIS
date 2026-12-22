# Prompt para Claude in Chrome · SQL 30 (dos pagos del lunes 21 de diciembre)

Corrige dos capturas del lunes 21 dic: cancela el pago duplicado del crédito #92 (queda en 21 de 30, saldo $2,340) y registra el pago que faltaba del crédito #98 (queda en 7 de 30, saldo $11,500). No toca ningún otro crédito. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/30_corregir_pagos_21dic.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Corrección de dos pagos del lunes 21 de diciembre (NXUS AI)" y termina con "order by cr.cuota;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: cancela UN pago duplicado, que queda guardado en el historial).
4. Dame las dos filas de verificación completas, tal como salieron: credito_anterior · credito · cliente · pagos_hechos · de · saldo · pagos_capturados · pagos_cancelados.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir:
- Crédito #92: `pagos_hechos 21 · de 30 · saldo 2340 · pagos_cancelados 1`
- Crédito #98: `pagos_hechos 7 · de 30 · saldo 11500 · pagos_cancelados 0`
