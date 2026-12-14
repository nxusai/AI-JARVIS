# Promo con dron · "Conquistando el come todo" (14 dic 2026)

`aurelius-promo-dron-vertical.mp4` — 48.7 s, 1080×1920 (Reels / TikTok / historias).
`aurelius-promo-dron-horizontal.mp4` — 48.7 s, 1920×1080 (Facebook, YouTube, pantallas). Mismo guion; las tomas verticales van en tres paneles y Aurelius animado sobre fondo desenfocado.

Versión 3 (14 dic), a petición de Eduardo:
- "Pasaje Allende" a velocidad intermedia: 4.8 s (v1 3.7 s muy rápido, v2 6.2 s muy lento).
- Música nueva (`voz/musica2.mp3`): la anterior casi se apagaba en los segundos 3–8 y 11–14 y esa parte se sentía vacía.
- Mientras se nombran los desayunos solo salen platillos estilo gourmet hechos con Higgsfield (`platillos/`, 8 imágenes, **no son fotos de los platos reales**), en grande y con cortes rápidos.
- Las tomas de la reapertura (lleno, tarros, barra, mariachi) van solo donde no se habla de desayunos: "El come todo" y "¡Y mucho más!", y de fondo en el horario.

## De dónde sale el material
Solo de la carpeta de Drive **"Contenido General crudo"** (regla de Eduardo, 14 dic 2026: para ediciones se usa solo esa carpeta, salvo que él diga otra cosa). El video de la **primera apertura** (piso de cuadros, "Aquí se entrena") **no se toca**.
- Dron `dji_fly_…0085` (toma larga: plaza → letrero → fachada → entra al local) y `…0086` (letrero "Pasaje Allende" de cerca).
- Reapertura 11 dic: `IMG_0195`, `IMG_0196`, `IMG_0197`.
- 2 escenas de Aurelius animado (Higgsfield, Kling 3.0, 5 s c/u) en `escenas/`.

## Guion (voz AURELIUS VOZ)
0.5 En el corazón de Coacalco… hay un lugar que lo tiene todo · 5.5 Pasaje Allende · 11.4 Y dentro de la plaza… Aurelius · 20.1 El come todo, donde nadie te cuenta los platos · 23.6 Y los desayunos también entran: huevos al gusto, chilaquiles, enchiladas, hotcakes, malteadas, postres… pozole, pancita, y mucho más · 38.0 De lunes a domingo, de ocho de la mañana a once de la noche · 42.7 Aurelius. Conquistando el come todo.

## Cómo se arma (`fuente/`)
1. `ramp.py <json>`: toma del dron → cuadros verticales con rampa de velocidad, desenfoque de movimiento, encuadre que sigue y otros negocios difuminados (v3: `av3/cv3.json` vertical, `ah3/ch3.json` horizontal; los demás json son de la v2).
2. Cortes de la reapertura y escenas animadas a cuadros con ffmpeg (30 fps) en la misma carpeta `base/`.
3. `armar.py` (v3) arma los cuadros de la reapertura, los platillos con acercamiento y la versión horizontal (`horiz.py` es el de la v2).
4. `promo.html` (con `?h` para horizontal) pone títulos, destellos y color sobre cada cuadro; `grabar-v.cjs` lo captura; ffmpeg mezcla voz, música y efectos (`voz/`).

## Datos que lleva
Horario: lunes a domingo, 8 am a 11 pm. Plaza: Pasaje Allende, C. Ignacio Allende 20-A, Coacalco. No menciona precio (ojo: en la toma del dron entrando al local se alcanza a ver la pantalla del restaurante con "$269").
