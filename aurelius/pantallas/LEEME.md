# Videos para las pantallas del restaurante (75 pulgadas, horizontales)

Para la gente sentada dentro. Cortos (unos 30 s), 1920 × 1080, se repiten solos.

- `aurelius-pantalla-come-todo.mp4` (13 dic 2026): come todo $269 por persona. 0 créditos de Higgsfield (usa las fotos de `menu/fotos-cine` y la escena de Aurelius de `redes/portada-fb`). Voz "AURELIUS VOZ" de ElevenLabs en `voz-come-todo/`.
- Cómo se rehace: servidor `python3 -m http.server 8771` desde `aurelius/`, luego `node fuente/grabar.cjs come-todo.html <carpeta> 30` (saca los cuadros de `fuente/come-todo.html`) y se unen con ffmpeg junto con las voces.
- Si cambia el precio: está en `fuente/come-todo.html` (269 aparece en el sello, el contador y la pantalla final) y hay que regrabar las voces `b` y `e`.
- Colores (regla de Eduardo, 13 dic 2026): fondo de lambrín café como las paredes; secundarios verde pasto y dorado. Las fotos de comida van en un marco dorado sobre el lambrín.
- Reglas de Eduardo para estos videos (13 dic 2026): las fotos de comida van **sin marco**, recortadas (sin fondo) y fusionadas sobre el lambrín (`recortes/`, hechas con rembg); llevan **música movida de fondo** (`voz-come-todo/musica.mp3`, de ElevenLabs Music, a volumen bajo bajo la voz) y **terminan diciendo el eslogan "Conquistando el come todo"**, escrito y con voz.
- `aurelius-pantalla-cerveza.mp4` (13 dic 2026, 37 s): cerveza sin límite $349 por persona en tarro + las 6 cervezas preparadas con su precio de carta. Se arma con `fuente/hacer-cerveza.py` (crea `fuente/cerveza.html` a partir del estilo de `come-todo.html`); voces y música en `voz-cerveza/`. Lleva fijo el aviso "Evita el exceso · Solo mayores de 18 años" y las reglas del brindis al final. Pendiente de confirmar con Eduardo: si las preparadas entran en los $349 (en el video se muestran aparte, con precio).
