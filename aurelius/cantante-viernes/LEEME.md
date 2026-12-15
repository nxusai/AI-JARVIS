# Cantante en vivo · viernes 18 dic 2026, 8 pm (hecho el 15 dic 2026)

`aurelius-cantante-viernes-18dic.mp4` — 37.6 s, 1080×1920. Pensado para anuncio en Meta.

## Material (solo carpeta de Drive "Contenido General crudo")
- `IMG_3548.MOV`: el cantante sentado invitando (72 s con repeticiones; se usan 8 cortes, 21 s). Fondo desenfocado y oscurecido con máscara de persona.
- `IMG_0197.MOV`: él cantando "Ella" en la reapertura (pista continua del video, de 6.6 s a 44 s) y tomas de la barra.
- `IMG_0196.MOV`: una toma del salón.

## Estructura
0–3.1 gancho cantando ("Este viernes · Música en vivo") · 3.1–24 él hablando con subtítulos (el canto sigue bajito) · 24–32.3 remate cantado con "18 de diciembre · 8 PM" · 32.3–37.6 tarjeta final con locución (AURELIUS VOZ).

## Audio
Voz hablada y voz cantada aisladas con ElevenLabs (`/v1/audio-isolation`); el canto = original + voz aislada subida. Cortes por palabra con la transcripción de ElevenLabs (`/v1/speech-to-text`).

## Pendientes / riesgos
- La canción es "Ella" (José Alfredo Jiménez): Meta puede silenciar o rechazar anuncios con música con derechos.
- Se ven tarros de cerveza: público 18+.
- No lleva el nombre del cantante (Eduardo no lo ha dado).

## Rehacer
`python fuente/build.py go` (cuadros base) → `cantante.html` capturado con `grabar-v.cjs` de `promo-dron/fuente` → `python fuente/audio.py` → ffmpeg une.
