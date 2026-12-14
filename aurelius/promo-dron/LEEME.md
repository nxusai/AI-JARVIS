# Promo con dron · "Conquistando el come todo" (14 dic 2026)

`aurelius-promo-dron-vertical.mp4` — 45 s, 1080×1920 (Reels / TikTok / historias).

## De dónde sale el material
Solo de la carpeta de Drive **"Contenido General crudo"** (regla de Eduardo, 14 dic 2026: para ediciones se usa solo esa carpeta, salvo que él diga otra cosa). El video de la **primera apertura** (piso de cuadros, "Aquí se entrena") **no se toca**.
- Dron `dji_fly_…0085` (toma larga: plaza → letrero → fachada → entra al local) y `…0086` (letrero "Pasaje Allende" de cerca).
- Reapertura 11 dic: `IMG_0195`, `IMG_0196`, `IMG_0197`.
- 2 escenas de Aurelius animado (Higgsfield, Kling 3.0, 5 s c/u) en `escenas/`.

## Guion (voz AURELIUS VOZ)
0.5 En el corazón de Coacalco… hay un lugar que lo tiene todo · 5.1 Pasaje Allende · 10.3 Y dentro de la plaza… Aurelius · 19.0 El come todo, donde nadie te cuenta los platos · 22.7 Y los desayunos también entran: huevos al gusto, chilaquiles, enchiladas, hotcakes, malteadas, postres… pozole, pancita, y mucho más · 34.3 De lunes a domingo, de ocho de la mañana a once de la noche · 39.0 Aurelius. Conquistando el come todo.

## Cómo se arma (`fuente/`)
1. `ramp.py <json>`: toma del dron → cuadros verticales con rampa de velocidad, desenfoque de movimiento, encuadre que sigue y otros negocios difuminados (`a/c/d/f.json`).
2. Cortes de la reapertura y escenas animadas a cuadros con ffmpeg (30 fps) en la misma carpeta `base/`.
3. `promo.html` pone títulos, destellos y color sobre cada cuadro; `grabar-v.cjs` lo captura; ffmpeg mezcla voz, música y efectos (`voz/`).

## Datos que lleva
Horario: lunes a domingo, 8 am a 11 pm. Plaza: Pasaje Allende, C. Ignacio Allende 20-A, Coacalco. No menciona precio.
