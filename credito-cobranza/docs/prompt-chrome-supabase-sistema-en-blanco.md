# Prompt para Claude in Chrome · SQL 20 (sistema en blanco)

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: el dueño pidió dejar el sistema en blanco para empezar de cero. Hay que correr UN archivo SQL: 20_sistema_en_blanco.sql. Borra TODO lo capturado (clientes, créditos, pagos, tesorería, cuentas bancarias, regiones, zonas, gerencias, rutas, personal, bitácora) y TODOS los usuarios menos el dueño y soporte. Es a propósito y ya está autorizado por el dueño. NO borra las peticiones, los permisos por cargo ni los parámetros.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/20_sistema_en_blanco.sql y da clic en "Raw".
2. Antes de correrlo, haz una consulta de sólo lectura y dime: cuántas peticiones hay, y qué usuarios quedarían (nombre y cargo de los que tienen cargo dueño o soporte). Si no hay ningún usuario con cargo dueño activo, DETENTE y dímelo.
3. Borra la consulta de revisión, pega el archivo COMPLETO en el SQL Editor sin cambiar nada (empieza con "-- Sistema de crédito y cobranza · Sistema en blanco" y termina con "as peticiones;") y da clic en "Run". Si pregunta por "destructive operation" o RLS, elige la opción que corre la consulta tal cual ("Run this query" o "Run without RLS").
4. Si sale un error, DETENTE, no lo arregles y dame el mensaje exacto.

Dame la fila de verificación completa: operacion, tesoreria, estructura, personal y otros_usuarios deben salir en 0; usuarios_activos debe ser sólo el dueño y soporte; peticiones igual que antes.
No guardes la consulta. Cierra la pestaña de GitHub al terminar.
```
