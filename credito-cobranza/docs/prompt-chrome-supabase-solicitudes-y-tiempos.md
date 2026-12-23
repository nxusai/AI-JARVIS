# Prompt para Claude in Chrome · SQL 32 (solicitudes con la caja cerrada, reenvío a mesa y 48 horas)

- Con la caja cerrada tampoco se capturan solicitudes ni se envían a mesa (P-86). Mesa sí puede seguir resolviendo.
- Volver a tocar «Enviar a mesa» ya no regresa la solicitud a borrador.
- Tiempos de mesa y de entrega: 48 horas (P-81), como parámetros del dueño.
- Marca como listas P-81, P-84, P-85 y P-86 con su respuesta. No borra nada. Se puede volver a correr.

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UN archivo SQL en el SQL Editor del proyecto. Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/32_solicitudes_y_tiempos.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Sistema de crédito y cobranza · Solicitudes con la caja cerrada, reenvío a mesa y tiempos de 48 horas (NXUS AI)" y termina con "as solicitudes_por_estado;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run". Si aparece un aviso de operación destructiva, elige la opción que corre la consulta (es esperado: cambia reglas y marca cuatro peticiones como listas; NO borra ningún dato).
4. Dame la fila de verificación completa, tal como salió: candado_solicitudes · reenvio_no_regresa · horas_mesa · horas_para_entregar · peticiones_marcadas · peticiones_pendientes · solicitudes_por_estado.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Lo que debe salir: `candado_solicitudes 1 · reenvio_no_regresa 1 · horas_mesa 48 · horas_para_entregar 48 · peticiones_marcadas 4 · peticiones_pendientes 13`.
