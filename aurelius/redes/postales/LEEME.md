# Postal para volantear · media carta · frente y reverso · v2 (26 dic 2026)

v1 en `descartado-v1/`. Eduardo pidió investigar cómo hacen sus volantes los restaurantes y si las cursivas venden, y rehacerla. Lo que aprendimos está en `docs/estrategia-redes-aurelius.md`, sección 6b.

## Archivos
- `Aurelius-postal-media-carta-con-sangrado.pdf` → el que se manda a imprimir. 2 páginas (1 = frente, 2 = reverso), 5.75 × 8.75 in = media carta (14 × 21.6 cm) + 3 mm de sangrado por lado.
- `Aurelius-postal-frente.jpg` y `Aurelius-postal-reverso.jpg` → las mismas caras a 300 dpi.
- Fuente: `../fuente/postal.html` (exportar con `node ../fuente/postal.cjs ../postales` y un servidor en `aurelius/` en el puerto 8770).

## Qué cambió y por qué
- Sin cursivas: los títulos y el precio van en letra gruesa (Anton), que se lee de un vistazo; la marca va en Cinzel; los textos en Cormorant normal.
- Frente en el orden en que se lee: TACOS Y POZOLE → foto grande y cálida → COME TODO LO QUE QUIERAS $269 → QR → horario y dirección.
- "Conquistando el come todo" sale en los dos lados (en Cinzel dorado, no en cursiva).
- Reverso con un gancho ("¿CUÁNTO AGUANTAS?"), las dos estrellas, la pancita destacada y la variedad en etiquetas.
- QR a Instagram por los dos lados, de 2.7 cm, con letrero. Los dos se probaron y abren @aurelius.mx.
- Sin oferta extra (tipo "presenta esta postal y…") porque Eduardo no la ha definido.

## Ajuste de letras para imprimir (26 dic 2026, pedido de Eduardo)
Eduardo temía que las letras chicas se perdieran en media carta. Regla que quedó: **nada por debajo de 10.5 pt** (la más chica es el letrero del QR); textos de información a 12 pt o más; sin degradado dorado en letras chicas (color sólido); los textos largos se recortaron; todo a más de 3 mm del corte. Se revisa con un script que mide cada texto en puntos.

## Logo y nombre más grandes (26 dic 2026, pedido de Eduardo)
"El Aurelius y el logotipo están muy pequeños." Frente: el logo va dentro de un medallón con doble aro dorado, junto a AURELIUS en dorado grande (46 px), y abajo "Conquistando el come todo". Reverso: el logo en medallón dorado dentro de la franja negra, junto al lema. Se usa `fuente/logo-alfa-recorte.png`, que es el mismo logo oficial solo sin el margen transparente (el original traía mucho aire y por eso se veía chico). El logo no se modificó.

## PDF como imagen (26 dic 2026)
En el iPhone el PDF con texto vectorial mostraba "$269", AURELIUS y el lema como bloques dorados: el visor no dibuja las letras con degradado (background-clip:text) y además salía una tercera página en blanco. Ahora el PDF se arma con las dos caras como imagen a 300 dpi (1725 × 2625 px, tamaño exacto con sangrado), que se ve igual en cualquier visor y en la imprenta. Regla: los PDF para imprimir con degradados en letras se exportan como imagen.

## Pide en la imprenta
Media carta, couché de 300 g, a color por los dos lados (4×4), con laminado o barniz mate si se puede. Corte a 14 × 21.6 cm. Pedir una prueba antes del tiraje.
