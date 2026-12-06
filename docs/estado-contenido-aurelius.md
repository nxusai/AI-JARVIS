# Estado: contenido de Aurelius (redes, imágenes y videos)

Última actualización: 6 dic 2026. Lee también `CLAUDE.md` (cómo trabajar con Eduardo). Los archivos están en `aurelius-contenido/`.

## Qué es Aurelius
- Restaurante de Eduardo en Coacalco, Estado de México. Come todo de $259 por persona (tacos, quesadillas, flautas, pozole, alitas, boneless, burgers y snacks); bebidas aparte, con paquete "All you can beer". Datos y textos: `aurelius-web/src/data.js`.
- **Dirección oficial** (dada por Eduardo el 6 dic 2026): Plaza Allende, C. Ignacio Allende 20-A-N. 2, Zacuauhtitla, 55700 San Francisco Coacalco, Méx.
- WhatsApp y teléfono: 55 7357 3060. Página: https://aureliusmx.com (las fotos de platillos de la página son de relleno: no usarlas).
- **Cerró por remodelación y reinaugura el viernes 11 de diciembre de 2026 a las 5:00 pm.** Ese día es solo con invitación: entran los invitados con sus familiares, amigos o conocidos. No se cobra ese día, pero **Eduardo pidió no mencionarlo** en ningún contenido.

## Marca nueva (desde la remodelación)
- **Logo oficial:** el busto con barba y corona de laurel (`aurelius-contenido/marca/logo-busto.jpg`). El emperador amarillo con llamas ya no se usa. **El logo completo se revela hasta el día de la apertura.**
- **Paleta:** negro `#000000`, café `#3E2A14`, dorado oscuro `#A36F1C`, dorado `#CE9841`, verde olivo `#4C511E`. El negro acompaña; ya no domina. Ver `marca/paleta-y-variaciones.jpg`.
- **Letra:** Cinzel (`marca/fuentes/`), parecida a la del nombre "AURELIUS".
- **Look del local:** madera en tiras verticales, luz cálida por detrás, mármol blanco con dorado, muro verde. Se queda el letrero "Aurelius aprueba este desmadre". Zonas nuevas: "STOIC" y la Galería Champagne con "ATRIUM" (falta que Eduardo diga qué es cada una).
- **Capas del logo para diseñar:** `marca/lines.png` (trazos), `lines-2x.png` (para acercamientos), `sil.png` (silueta) y `rim.png` (contorno).
- Voz y frases: "La conquista continúa…", "No vienes a comer. Vienes a conquistar.", "Sabor · Poder · Gloria".

## Reglas que pidió Eduardo
- **No enseñar fotos de cómo está quedando el restaurante.** Las de `marca/local-NO-PUBLICAR/` son solo referencia de estilo (varias son bocetos); no van en ningún video ni imagen.
- No enseñar la cara completa del logo antes de la apertura: solo la mirada, la silueta o detalles.
- Videos con narración en español. Voz de ElevenLabs "AURELIUS VOZ" (`KXlmtU1aXoQONRn0P1X9`).
- Enseñar vista previa antes de que suba o publique algo. No inventar datos.
- **Sin "Hecho por NXUS AI"** en los videos de Aurelius: Eduardo pidió quitarlo del teaser (6 dic 2026). No ponerlo salvo que lo pida.

## Redes
| Red | Cuenta | Estado al 6 dic 2026 |
|---|---|---|
| Instagram | https://www.instagram.com/aurelius.mx/ | Posts viejos archivados. Bio "LA CONQUISTA CONTINÚA… / Próximamente". Foto "La mirada". Post "XI · XII" publicado |
| Facebook | https://www.facebook.com/profile.php?id=61576260883724 | 118 posts archivados y fotos viejas borradas. Misma bio y foto, portada nueva, post "XI · XII". La dirección de la información de la página no coincide con la oficial |
| TikTok | https://www.tiktok.com/@aureliusmx | Los 18 videos en "Solo yo". Misma bio y foto. Sin publicaciones nuevas |

- Eduardo sube y publica con la extensión de Claude en Chrome: se le da el prompt completo. La extensión no puede escoger archivos del Mac; él los elige en Descargas.
- Desde el contenedor no se puede ver Instagram (pide sesión); Facebook y TikTok solo muestran la bio.
- Instagram web no ofrece "Share to Facebook": en Facebook se publica aparte.
- La etiqueta de lugar "Aurelius - Coacalco" de Instagram tiene la calle equivocada (Ignacio Zaragoza 20); se usa "Coacalco de Berriozábal". Corregirla después de abrir.
- Hashtags usados: #Aurelius #Coacalco #CoacalcoDeBerriozábal #LaConquistaContinúa #Próximamente

## Lo que ya se hizo
- `aurelius-contenido/redes/`: foto de perfil (`perfil-B-mirada.png`), portada de Facebook, post de la fecha y una alterna a contraluz. El código para rehacerlas está en `redes/fuente/` (HTML + Playwright; `prep.py` saca las capas del logo).
- `aurelius-contenido/video-teaser/`: teaser de 16.5 s para TikTok (ver su `LEEME.md`). Entregado a Eduardo el 6 dic; falta su aprobación y publicarlo.

- `aurelius-contenido/invitacion/`: la invitación oficial "grabada en mármol" (lo oscuro del teaser era la espera; el mármol blanco y dorado es la llegada). Foto 4:5 (`Aurelius-Invitacion.jpg`) y video 9:16 de 13.5 s (`Aurelius-Invitacion.mp4`) con la voz "Conquistador... se te convoca. Viernes once de diciembre... Cinco de la tarde. Reúne a tu legión." Se rehace con `marmol.py` (textura), `invitacion.html`, `tomar.cjs`, `sonido.py` y `armar.sh`. Entregada el 6 dic; falta su aprobación. Es para mandarla a los invitados, no para publicarla abierta.

## Lo que sigue
- Cuenta regresiva en historias hasta el viernes.
- El viernes 11: revelar el logo oficial (foto de perfil y portada nuevas en las tres redes) y el post o video de apertura.
- Fotos y videos reales de platillos y del local terminado, que Eduardo mandará.
