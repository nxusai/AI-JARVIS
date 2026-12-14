# Promo con dron · "Conquistando el come todo" (14 dic 2026)

`aurelius-promo-dron-vertical.mp4` — 47.5 s, 1080×1920 (Reels / TikTok / historias).
`aurelius-promo-dron-horizontal.mp4` — 47.5 s, 1920×1080 (Facebook, YouTube, pantallas). Mismo guion; las tomas verticales van en tres paneles y Aurelius animado sobre fondo desenfocado.

Versión 2 (14 dic): la parte de "Pasaje Allende" va más lenta (de 3.7 s a 6.2 s) a petición de Eduardo.

## De dónde sale el material
Solo de la carpeta de Drive **"Contenido General crudo"** (regla de Eduardo, 14 dic 2026: para ediciones se usa solo esa carpeta, salvo que él diga otra cosa). El video de la **primera apertura** (piso de cuadros, "Aquí se entrena") **no se toca**.
- Dron `dji_fly_…0085` (toma larga: plaza → letrero → fachada → entra al local) y `…0086` (letrero "Pasaje Allende" de cerca).
- Reapertura 11 dic: `IMG_0195`, `IMG_0196`, `IMG_0197`.
- 2 escenas de Aurelius animado (Higgsfield, Kling 3.0, 5 s c/u) en `escenas/`.

## Guion (voz AURELIUS VOZ)
0.5 En el corazón de Coacalco… hay un lugar que lo tiene todo · 5.7 Pasaje Allende · 12.8 Y dentro de la plaza… Aurelius · 21.5 El come todo, donde nadie te cuenta los platos · 25.2 Y los desayunos también entran: huevos al gusto, chilaquiles, enchiladas, hotcakes, malteadas, postres… pozole, pancita, y mucho más · 36.8 De lunes a domingo, de ocho de la mañana a once de la noche · 41.5 Aurelius. Conquistando el come todo.

## Cómo se arma (`fuente/`)
1. `ramp.py <json>`: toma del dron → cuadros verticales con rampa de velocidad, desenfoque de movimiento, encuadre que sigue y otros negocios difuminados (`av/cv.json` vertical; `ah/ch/dh/fh.json` horizontal; los tramos d y f verticales usan los mismos tiempos).
2. Cortes de la reapertura y escenas animadas a cuadros con ffmpeg (30 fps) en la misma carpeta `base/`.
3. `horiz.py` arma los cuadros horizontales de los tramos que vienen de video vertical.
4. `promo.html` (con `?h` para horizontal) pone títulos, destellos y color sobre cada cuadro; `grabar-v.cjs` lo captura; ffmpeg mezcla voz, música y efectos (`voz/`).

## Datos que lleva
Horario: lunes a domingo, 8 am a 11 pm. Plaza: Pasaje Allende, C. Ignacio Allende 20-A, Coacalco. No menciona precio.
