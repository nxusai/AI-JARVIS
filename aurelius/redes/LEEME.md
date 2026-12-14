# Imágenes de las redes sociales de Aurelius

Anotado el 12 dic 2026 (lo dijo Eduardo en el chat).

- **Logotipo oficial:** `aurelius/menu/marca/logo-oficial.jpg` (busto blanco con laurel sobre negro). No se modifica: ni forma, ni color, ni se le agregan textos o efectos. Solo se puede cambiar el fondo.
- **Foto de perfil de las redes (Instagram, Facebook, TikTok):** `aurelius-foto-perfil.png`. Logotipo oficial en blanco sobre lambrín café (el material de las paredes del restaurante). **Aprobada por Eduardo.**
- **`aurelius-portada-facebook.png`** (horizontal, mismo diseño): aprobada como imagen de redes, pero **Eduardo quiere OTRA portada de Facebook distinta** (idea suya: Aurelius animado con otro diseño). Pendiente de definir.
- Fuente para volver a generarlas: `fuente/` (`node tomar.cjs perfil.html ../aurelius-foto-perfil.png 1080 1080`, con un servidor en el puerto 8770 desde `aurelius/`).
- Medidas de portada de Facebook: 1640 × 924; en celular se recorta a los lados, así que lo importante va al centro.

## Portada de Facebook "Conquistando el come todo" (12 dic 2026)
- Dos opciones en `portada-fb/` (1640 × 924): `aurelius-portada-fb-opcion-1.png` (Aurelius con tenedor sobre la montaña de comida) y `aurelius-portada-fb-opcion-2.png` (Aurelius plantando el estandarte). Pendiente: que Eduardo escoja.
- Escenas de Higgsfield (nano banana, 2 créditos cada una, sin texto): `portada-fb/escena-v1.jpg` y `escena-v2.jpg`. Letras y logotipo oficial puestos encima con `fuente/fb1.html`, `fb2.html`, `fb.css`.
- Zona segura usada: lo importante dentro de la franja central de 624 px de alto (recorte en computadora) y a 180 px de cada orilla lateral (recorte en celular).

## Colores de Aurelius para TODO (regla de Eduardo, 13 dic 2026)
- Fondo: **lambrín café**, como las paredes del restaurante (tiras verticales delgadas color caramelo). Ya no fondo negro.
- Secundarios: **verde pasto** (como el muro verde bajo las pantallas; usado `#5aa033` → `#2c5e18`) y **dorado** (`#CE9841`).
- Ejemplo hecho así: `aurelius/pantallas/aurelius-pantalla-come-todo.mp4` (el lambrín está en el CSS de `pantallas/fuente/come-todo.html`).
- Pendiente de pasar a estos colores si Eduardo lo pide: menús en PDF, menú web y portadas, que se hicieron en negro y dorado antes de esta regla.

## Fotos de los grupos de WhatsApp (13 dic 2026)
- Grupo de empleados: Eduardo puso una foto real del logotipo iluminado sobre el lambrín del restaurante.
- Grupo de gerentes: `aurelius-whatsapp-gerencia.png` (emblema verde con aro dorado, logotipo oficial sin modificar y cinta "Gerencia"). Fuente: `fuente/wa-gerentes.html`.

## Aclaración de Eduardo sobre el lambrín (13 dic 2026)
- "No todo debe llevar el lambrín café de fondo". El lambrín es para lo institucional (perfil, pantallas, menús). Los flyers de eventos y promociones (partidos, fechas especiales) deben ser **más llamativos**, con fondo y colores propios del evento.
- Ejemplo aprobado en estilo: `aurelius-final-chivas-cruz-azul.png` (fuente `fuente/final2.html`, letra Anton, colores de los equipos, sin escudos). La versión con lambrín fue rechazada por poco llamativa.
- Error del 13 dic 2026: se hizo el flyer como "Chivas vs América" porque así lo dijo Eduardo, sin verificar. La final era Chivas vs Cruz Azul (vuelta, dom 13 dic 2026, 20:07, Estadio Akron, transmisión por Amazon Prime Video). Regla nueva: verificar siempre los datos de un evento antes de diseñar.

## Horario y highlights de Instagram (13 dic 2026)
- Horario de Aurelius (dicho por Eduardo): **lunes a domingo de 8:00 am a 11:00 pm** (corregido por Eduardo el 14 dic 2026; antes había dicho 10 pm).
- Material para ediciones: solo de la carpeta de Drive "Contenido General crudo", salvo que Eduardo diga otra cosa. El video de la primera apertura (piso de cuadros) no se toca.
- `aurelius-historia-horario.png` (1080 × 1920): historia para el highlight "Horario". `aurelius-highlight-portada-horario.png`: portada del highlight (reloj dorado en medallón verde). Fuente: `fuente/hl-horario.html`, `hl-portada.html`, `hl.css`. El mismo medallón sirve para otras portadas de highlights cambiando el ícono.

## REGLA DE DISEÑO (Eduardo, 13 dic 2026, dicho dos veces): el lambrín NO es el fondo por defecto
- "No todo tiene que llevar lambrín… sé más original, algo más high class, diseños fuera de lo normal." Cada pieza necesita su propio concepto; no reciclar la misma plantilla (lambrín + medallón verde + letras doradas).
- El lambrín se usa solo si la pieza lo pide (por ejemplo la foto de perfil ya aprobada). La paleta de marca sigue siendo café, verde y dorado, pero se puede jugar con negro, esmeralda, texturas e ilustración.
- Ejemplo del nivel que sí quiere: `aurelius-historia-horario.png` versión "de sol a luna" (art déco negro, esmeralda y oro; fuente `fuente/hl2-horario.html`, `hl2-portada.html`, `hl2.css`; letra Pinyon Script para el título). La versión con lambrín (`fuente/hl-horario.html`) fue rechazada.
