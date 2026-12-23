# Prompt para Claude in Chrome · Consulta de entregas y mesa de control (sólo lectura)

- No cambia nada: sólo muestra qué pasó en los últimos 2 días con las entregas (videos y contratos guardados) y con las solicitudes que esperan a mesa.
- Sirve para revisar reportes como «no se guardó el video» o «mesa no agarra mi solicitud».

```
Trabaja SOLO en Supabase, organización "Credito y Cobranza", proyecto "credito-cobranza". No abras ni toques ningún otro proyecto u organización. No copies, muestres ni escribas contraseñas ni claves secretas en ningún lado. No cambies ninguna otra configuración.

Objetivo: correr UNA consulta de SÓLO LECTURA en el SQL Editor del proyecto (no modifica ningún dato). Si da error, DETENTE, no lo arregles y dame el mensaje exacto.

1. Abre en otra pestaña: https://github.com/nxusai/AI-JARVIS/blob/claude/sleepy-feynman-w5hcqi/credito-cobranza/supabase/consulta_entregas_y_mesa.sql
2. Copia el archivo COMPLETO con el botón "Copy raw file" de esa página y pégalo, sin cambiar nada, en una consulta nueva del SQL Editor ("New query"). Comprueba que el texto del editor sea igual al archivo: empieza con "-- Consulta de SÓLO LECTURA (no cambia nada): qué pasó con las entregas" y termina con "order by orden, t desc nulls last;". Si se pegó otra cosa, borra el editor y vuelve a copiar.
3. Da clic en "Run".
4. Dame TODAS las filas del resultado, completas y en el mismo orden, con sus columnas: seccion · solicitud · asesor · ruta · estado · cuando · detalle. Si son muchas, no las resumas.

No guardes la consulta. Cierra la pestaña de GitHub.
```

Cómo leerlo:
- **1 · Entregas** con «OJO: tiene video pero NO se desembolsó»: el video sí llegó; la asesora ya puede desembolsar con «Desembolsar con el video guardado», sin volver a grabar.
- **2 · Videos sueltos**: el video llegó al almacén pero no quedó anotado; se puede rescatar.
- **3 · En mesa** con «NADIE la ha tomado»: la solicitud está bien enviada y esperando a que alguien de mesa la abra.
- **4 · Personal de mesa**: cuándo entró cada quien por última vez y cuántas resolvió hoy.
