# Video "Feliz 2027 · NXUS evoluciona" (31 dic 2026)

31.8 s, 9:16. Tráiler de Año Nuevo: agradecimiento rápido y cálido, y luego suspenso tipo película para anunciar la plataforma digital de 2027.

Eduardo pidió nombrar **Nueva Jersey, Nueva York y México** en este video. Es una excepción a la regla de no mencionar lugares en el contenido (esa regla es para anuncios).

## Estructura
- **Acto 1 (dorado, rápido):** "2026" con fuegos artificiales → mapa con GRACIAS y los pines de Nueva Jersey y Nueva York → la cámara sigue un rayo de luz hasta México, BIENVENIDOS, "Abrimos en 2026" → el 2026 gira a 2027, "con tu familia".
- **Corte a negro** (`CORTE`): la música se apaga, se cierran barras de cine y queda un latido.
- **Acto 2 (azul frío):** silueta caminando hacia una puerta de luz ("Pero… esto apenas comienza") → anillos que se cierran y el logo que cae con onda y separación de colores, "EVOLUCIONA por completo" → la plataforma en una tableta en perspectiva que gira (marcada **CONCEPTO**: todavía no existe) → cortes rápidos, "TODO VA A CAMBIAR" → "MANTENTE AL PENDIENTE" → logo, 2027, PRÓXIMAMENTE.
- En el acto 2 no hay subtítulos donde las letras grandes ya dicen lo mismo.

## Cómo se rehace
Igual que los otros (`ads/pos-come-todo/LEEME.md`, versión 2). Diferencias:
- `voz2.py` mete **pausas de suspenso** antes de ciertas frases (`PAUSAS`) después de quitar los huecos.
- **El nombre:** se escribe "Nexus ey ay**,**" con coma después. Sin la coma salió "Nexus A" o dudoso; con coma la comprobación oye "Nexus AI" en español y en inglés. La línea se regrabó y se pegó.
- `musica.py` es la banda sonora de tráiler: fiesta breve, corte seco, latido, golpes graves (`braam`), tic-tac que se acelera, pulso de cuerdas que crece, tres golpes y remate, con reverberación de sala grande. Va más fuerte que en los otros videos (volumen 0.36).
- Al exportar se le pone grano de cine: `-vf "noise=alls=5:allf=t,eq=contrast=1.05:saturation=1.06" -crf 22 -maxrate 9M -bufsize 18M`. Con más grano y CRF 17 el archivo pesó 494 MB.
